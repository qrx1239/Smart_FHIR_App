const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');
const lookup = require('../assets/medication-entry.js');
const root = path.join(__dirname, '..');
const reply = [2, ['METFORMIN (Oral Pill)', 'METFORMIN ER (Oral Pill)'], {
  STRENGTHS_AND_FORMS: [[' 500 mg Tab', '850 mg Tab'], ['500 mg Extended Release Tab']],
  RXCUIS: [['860975', '860980'], ['860977']]
}, [['METFORMIN (Oral Pill)'], ['METFORMIN ER (Oral Pill)']]];
const settle = () => new Promise(resolve => setTimeout(resolve, 20));
async function waitFor(check) {
  const until = Date.now() + 1800;
  while (!check()) { if (Date.now() > until) throw Error('Timed out waiting for the interface'); await settle(); }
}

test('medicine results preserve the strength-to-RxCUI associations and empty results', () => {
  const before = JSON.stringify(reply), medicines = lookup.parseResults(reply);
  assert.deepEqual(medicines[0].variants, [{label:'500 mg Tab',code:'860975'}, {label:'850 mg Tab',code:'860980'}]);
  assert.equal(medicines[1].variants[0].code, '860977');
  assert.deepEqual(lookup.parseResults([0, [], null, []]), []);
  assert.throws(() => lookup.parseResults({}), /Invalid/);
  assert.equal(JSON.stringify(reply), before);
});

test('search sends only the medication text and omits cookies and referrers', async () => {
  const requests = [];
  const result = await lookup.search(' met ', {fetchImpl:async (url, options) => {
    requests.push({url,options}); return {ok:true,json:async()=>reply};
  }});
  assert.equal(result.length, 2);
  const url = new URL(requests[0].url);
  assert.equal(url.hostname, 'clinicaltables.nlm.nih.gov');
  assert.equal(url.searchParams.get('terms'), 'met');
  assert.equal(url.searchParams.get('ef'), 'STRENGTHS_AND_FORMS,RXCUIS');
  assert.equal(requests[0].options.credentials, 'omit');
  assert.equal(requests[0].options.referrerPolicy, 'no-referrer');
  assert.equal(requests[0].options.headers, undefined);
  assert.deepEqual(await lookup.search('m', {fetchImpl:()=>{throw Error('Should not fetch')}}), []);
});

test('a product choice never supplies the quantity or frequency; manual strength clears coding', () => {
  const product = lookup.parseResults(reply)[0], patch = lookup.selectionPatch(product);
  assert.equal(patch.strength, '');
  assert(!Object.hasOwn(patch, 'qty')); assert(!Object.hasOwn(patch, 'frequency'));
  const strength = lookup.strengthPatch(product, '850 mg Tab');
  assert.equal(strength.medicationCoding.code, '860980');
  assert.equal(strength.medicationCoding.system, 'http://www.nlm.nih.gov/research/umls/rxnorm');
  assert.equal(lookup.strengthPatch(product, '__manual__').medicationCoding, null);
  assert.equal(lookup.strengthPatch(product, 'unlisted').medicationCoding, null);
});

function picker(fetchImpl) {
  const dom = new JSDOM('<main id="test-root"></main>', {url:'https://example.org/',runScripts:'outside-only',pretendToBeVisual:true});
  const w = dom.window, errors = [], changes = [];
  w.addEventListener('error', e => errors.push(e.error || e.message));
  w.HTMLElement.prototype.scrollIntoView = function() {};
  w.fetch = fetchImpl;
  w.eval(fs.readFileSync(path.join(root,'assets/preact.js'),'utf8'));
  w.eval(fs.readFileSync(path.join(root,'assets/medication-entry.js'),'utf8'));
  let value = {name:'',strength:'',qty:'',unit:'',frequency:'',customUnit:'',customFrequency:''};
  const render = () => w.preact.render(w.preact.h(w.HTT_MedicationEntry, {id:'test-med',value,required:{},onUpdate:patch=>{
    changes.push(patch);value={...value,...patch};render();
  }}), w.document.getElementById('test-root'));
  render();
  const field = name => w.document.getElementById('test-med-'+name);
  const input = async (name, text, event='input') => {const el=field(name);el.value=text;el.dispatchEvent(new w.Event(event,{bubbles:true}));await settle();};
  const close = () => {w.preact.render(null,w.document.getElementById('test-root'));w.close();};
  return {dom,w,errors,changes,field,input,close,value:()=>value};
}

test('keyboard selection loads only that medicine’s strengths and keeps use fields blank', async () => {
  const p = picker(async()=>({ok:true,json:async()=>reply}));
  try {
    p.field('name').focus();await p.input('name','met');
    await waitFor(()=>p.w.document.querySelectorAll('[role="option"]').length===2);
    assert.equal(p.field('name').getAttribute('aria-expanded'),'true');
    p.field('name').dispatchEvent(new p.w.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));await settle();
    assert.equal(p.field('name').getAttribute('aria-activedescendant'),'test-med-option-0');
    p.field('name').dispatchEvent(new p.w.KeyboardEvent('keydown',{key:'Enter',bubbles:true}));await settle();
    assert.equal(p.value().name,'METFORMIN (Oral Pill)');
    assert.equal(p.value().qty,'');assert.equal(p.value().frequency,'');assert.equal(p.value().strength,'');
    const select=p.field('strength-choice');
    assert.equal(select.labels[0].textContent,'Strength and form');
    assert.deepEqual([...select.options].map(x=>x.textContent),['Select strength and form','500 mg Tab','850 mg Tab','Other / enter manually']);
    await p.input('strength-choice','850 mg Tab','change');
    assert.equal(p.value().medicationCoding.code,'860980');
    assert.equal(p.value().qty,'');assert.equal(p.value().frequency,'');
    await p.input('qty','1/2');await p.input('unit','Tablet(s)','change');await p.input('frequency','Other','change');await p.input('customFrequency','Mondays and Thursdays');
    assert.equal(p.value().qty,'1/2');assert.equal(p.value().customFrequency,'Mondays and Thursdays');
    await p.input('name','different medicine');
    assert.equal(p.value().strength,'');assert.equal(p.value().medicationCoding,null);
    assert.equal(p.value().qty,'1/2');assert.equal(p.value().frequency,'Other');
    assert.deepEqual(p.errors,[]);
  } finally {p.close();}
});

test('no matches or lookup failure leave manual entry and unsure instructions available', async () => {
  for(const fetchImpl of [async()=>({ok:true,json:async()=>[0,[],null,[]]}),async()=>{throw Error('offline')}]) {
    const p=picker(fetchImpl);
    try {
      p.field('name').focus();await p.input('name','Unlisted supplement');
      await waitFor(()=>/No matches|unavailable/.test(p.w.document.querySelector('[role="status"]').textContent));
      await p.input('strength','Patient-entered strength');
      assert.equal(p.value().name,'Unlisted supplement');assert.equal(p.value().strength,'Patient-entered strength');
      const unsure=[...p.w.document.querySelectorAll('label')].find(x=>x.textContent.includes('not sure')).querySelector('input');
      unsure.click();await settle();assert.equal(p.value().unknownInstructions,true);
      assert.deepEqual(p.errors,[]);
    } finally {p.close();}
  }
});

test('slow earlier responses never replace the results for the current medicine name', async () => {
  const pending={};
  const p=picker(url=>new Promise(resolve=>{pending[new URL(url).searchParams.get('terms')]=resolve}));
  try {
    p.field('name').focus();await p.input('name','old');await waitFor(()=>pending.old);
    await p.input('name','new');await waitFor(()=>pending.new);
    pending.new({ok:true,json:async()=>[1,['New medicine'],{STRENGTHS_AND_FORMS:[['1 mg Tab']],RXCUIS:[['1']]},[['New medicine']]]});
    await waitFor(()=>p.w.document.querySelector('[role="option"]')?.textContent==='New medicine');
    pending.old({ok:true,json:async()=>reply});await settle();await settle();
    assert.equal(p.w.document.querySelector('[role="option"]').textContent,'New medicine');
    assert.equal(p.field('name').value,'new');assert.deepEqual(p.errors,[]);
  } finally {p.close();}
});

test('explicit manual strength remains editable after choosing a catalog medicine', async () => {
  const p=picker(async()=>({ok:true,json:async()=>reply}));
  try {
    p.field('name').focus();await p.input('name','met');await waitFor(()=>p.w.document.querySelector('[role="option"]'));
    p.w.document.querySelector('[role="option"]').click();await settle();
    await p.input('strength-choice','__manual__','change');await p.input('strength','Custom strength');
    assert.equal(p.value().strength,'Custom strength');assert.equal(p.value().medicationCoding,null);
    assert.deepEqual(p.errors,[]);
  } finally {p.close();}
});
