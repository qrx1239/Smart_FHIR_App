const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');
const {patient, input} = require('./fixtures.js');
const root = path.join(__dirname, '..');
const settle = () => new Promise(resolve => setTimeout(resolve, 30));
async function open({demo=false, data=input, fail=[], missingPatient=false, signedIn=true}={}) {
  const dom = new JSDOM(fs.readFileSync(path.join(root,'index.html'),'utf8'), {url:'https://example.org/Smart_FHIR_App/' + (demo?'?demo=1':''),runScripts:'outside-only',pretendToBeVisual:true});
  const w=dom.window, errors=[], requests=[];
  w.addEventListener('error',e => errors.push(e.error || e.message));
  w.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
  w.HTMLElement.prototype.scrollIntoView=function(){};
  w.fetch=async url=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(path.join(root,'assets/app-template.json'),'utf8'))});
  w.FHIR={oauth2:{ready:async()=>{
    if (!signedIn) throw Error('No session');
    return {patient:{id:missingPatient?null:patient.id,read:async()=>patient},state:{serverUrl:'https://example.org/fhir'},request:async(url,opts)=>{
      requests.push({url,opts});const type=url.split('?')[0];if(fail.includes(type)) throw Error('Access denied');return data[type]||[];
    }};
  }}};
  for (const f of ['preact.js','template-runtime.js','fhir-data.js','app.js','start.js']) w.eval(fs.readFileSync(path.join(root,'assets',f),'utf8'));
  await settle();
  return {dom,w,errors,requests};
}
test('signed-out landing keeps the supplied title, statement, logo and sign-in link', async()=>{
  const {dom,w,errors}=await open({signedIn:false});
  assert.equal(w.document.querySelector('h1').textContent,'Health Through Time');
  assert.match(w.document.querySelector('.welcome-statement').textContent,/Your health history, told as a story\./);
  assert.equal(w.document.querySelector('.welcome-brand img').getAttribute('src'),'./assets/logo.png');
  assert.equal(w.document.querySelector('.welcome-links a').getAttribute('href'),'./launch.html');
  assert.equal(w.document.getElementById('app').hidden,true);assert.deepEqual(errors,[]);dom.window.close();
});
test('sample preview mounts the supplied app without requesting patient data',async()=>{
  const {dom,w,errors,requests}=await open({demo:true});
  assert.equal(w.document.getElementById('app').hidden,false);
  assert.match(w.document.getElementById('app').textContent,/Dolores M\./);
  assert.equal(requests.length,0);assert.deepEqual(errors,[]);dom.window.close();
});
test('connected timeline uses the sandbox patient and never the sample identity',async()=>{
  const {dom,w,errors,requests}=await open();
  assert.equal(w.document.getElementById('app').hidden,false);
  const text=w.document.getElementById('app').textContent;
  assert.match(text,/Class Demo/);assert.match(text,/Example medicine A/);
  assert.doesNotMatch(text,/Dolores M\.|Anita Patel|Sun City Medical Center/);
  assert(requests.every(r=>r.url.includes('patient=class-demo')&&r.opts.pageLimit===0));
  assert.deepEqual(errors,[]);dom.window.close();
});
test('empty or partly unavailable records render without falling back to demo data',async()=>{
  for (const options of [{data:{}},{fail:['MedicationRequest','Observation','DiagnosticReport']}]) {
    const {dom,w,errors}=await open(options);
    assert.equal(w.document.getElementById('app').hidden,false);
    assert.doesNotMatch(w.document.getElementById('app').textContent,/Dolores M\./);
    if(options.fail) assert.match(w.document.getElementById('load-status').textContent,/Observation: unavailable/);
    assert.deepEqual(errors,[]);dom.window.close();
  }
});
test('missing patient context keeps sign-in visible and explains recovery',async()=>{
  const {dom,w,errors,requests}=await open({missingPatient:true});
  assert.equal(w.document.getElementById('welcome').hidden,false);
  assert.match(w.document.getElementById('session-error').textContent,/No patient was selected/);
  assert.equal(requests.length,0);assert.deepEqual(errors,[]);dom.window.close();
});
test('information menus show imported vaccines, procedures, allergies, results and office visits',async()=>{
  const {dom,w,errors}=await open();
  for (const [topic, expected] of [['vax','Example vaccine'],['procs','Example procedure'],['allergies','Example allergy'],['tests','Example qualitative test'],['visits','Example office visit'],['sources','SMART FHIR sandbox']]) {
    const select=w.document.querySelector('#sidecard select');
    assert(select, 'Information menu is present');
    select.value=topic;select.dispatchEvent(new w.Event('change',{bubbles:true}));await settle();
    assert.match(w.document.getElementById('sidecard').textContent,new RegExp(expected));
  }
  assert.deepEqual(errors,[]);dom.window.close();
});
test('every patient condition table keeps its legend and add actions when collapsed',async()=>{
  const {dom,w,errors}=await open();
  const cards=()=>[...w.document.querySelectorAll('[id^="card-"]')];
  const namedButton=(card,text)=>[...card.querySelectorAll('button')].find(b=>b.textContent.trim()===text);
  for (const card of cards()) {
    const heading=card.querySelector('.sechead');
    if (heading.getAttribute('aria-expanded')==='true') {heading.click();await settle();}
    assert.equal(card.querySelector('.sechead').getAttribute('aria-expanded'),'false');
    assert.match(card.textContent,/Recorded condition/);assert.match(card.textContent,/Test result/);
    assert(namedButton(card,'+ Add medication to table'));
    assert(namedButton(card,'+ Add something we’re missing'));
  }
  const card=cards()[0];
  namedButton(card,'+ Add medication to table').click();await settle();
  const choice=[...card.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')?.includes('Example medicine A'));
  assert(choice,'Medication history opens below a collapsed table');
  choice.click();await settle();
  assert.equal(card.querySelector('.sechead').getAttribute('aria-expanded'),'true');
  assert.match(card.textContent,/Example medicine A/);
  assert.deepEqual(errors,[]);dom.window.close();
});
test('clinician condition tables retain their footer after Collapse all',async()=>{
  const {dom,w,errors}=await open({demo:true});
  const collapse=[...w.document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Collapse all');
  collapse.click();await settle();
  for(const card of w.document.querySelectorAll('[id^="card-"]')) {
    assert.equal(card.querySelector('.sechead').getAttribute('aria-expanded'),'false');
    assert.match(card.textContent,/Lab result/);
    assert([...card.querySelectorAll('button')].some(b=>b.textContent.trim()==='+ Add medication to table'));
    assert([...card.querySelectorAll('button')].some(b=>b.textContent.trim().startsWith('+ Add a med to ')));
  }
  assert.deepEqual(errors,[]);dom.window.close();
});
