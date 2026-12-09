const test=require('node:test'),assert=require('node:assert/strict');
const {model,category}=require('../assets/test-picker.js');
const labs=Array.from({length:35},(_,i)=>({key:'test-'+i,name:'Test '+String(i).padStart(2,'0'),code:'code-'+i,unit:i%2?'mg/dL':'mmHg',category:i%2?'laboratory':'vital-signs',ref:'Not supplied',vals:[[2025,1,i]]}));
test('all available tests are included in the scrollable list without changing source results',()=>{
  const before=JSON.stringify(labs),full=model(labs);
  assert.equal(full.shown,35);assert.equal(full.count,35);
  assert.deepEqual(full.sections.flatMap(g=>g.items).map(x=>x.key).sort(),labs.map(x=>x.key).sort());
  assert.equal(model(labs,[],{limit:10}).shown,35);assert.equal(JSON.stringify(labs),before);
});
test('search reaches every test and supports source codes and units',()=>{
  assert.equal(model(labs,[],{query:'test 34'}).sections[0].items[0].key,'test-34');
  assert.equal(model(labs,[],{query:'CODE-33'}).count,1);assert.equal(model(labs,[],{query:'mg/dl'}).count,17);
});
test('selected items follow category but stay separate from search',()=>{
  const m=model(labs,['test-34'],{query:'Test 01',group:'laboratory'});
  assert.equal(m.selected.length,0);assert.equal(m.count,1);assert.equal(m.sections[0].items[0].key,'test-1');
  assert.equal(model(labs,['test-34']).count,34);
});
test('same labels with different units remain distinct selectable series',()=>{
  const variants=[labs[0],{...labs[0],key:'variant',unit:'other unit'}],m=model(variants,['test-0']);
  assert.equal(m.selected.length,1);assert.equal(m.sections[0].items[0].key,'variant');
});
test('categories come from the source category and unknown namespaces stay in Other',()=>{
  assert.equal(category({category:[{coding:[{system:'http://terminology.hl7.org/CodeSystem/observation-category',code:'laboratory'}]}]}),'laboratory');
  assert.equal(category({category:[{coding:[{system:'http://example.org/categories',code:'vital-signs'}]}]}),'other');
  assert.equal(category({}),'other');
});
test('procedures remain discoverable when selected and sort first for their category',()=>{
  const procedure={key:'study:echo',name:'Echocardiogram',category:'procedures',sourceName:'Transthoracic echocardiography',code:'433236007'};
  const items=labs.concat(procedure),selected=['test-0','study:echo'];
  const m=model(items,selected,{group:'procedures'});
  assert(m.categories.some(c=>c.id==='procedures' && c.name==='Procedures & studies (1)'));
  assert.equal(m.selected[0].key,'study:echo');assert.equal(m.selected.length,1);assert.equal(m.count,0);
  assert.equal(model(items,[],{group:'procedures',query:'433236007'}).sections[0].items[0].key,'study:echo');
  assert.equal(model(items,[],{group:'laboratory'}).sections.some(g=>g.name==='Procedures & studies'),false);
});

test('selected heading identifies each type across filters without counting available results',()=>{
 const items=[{key:'a',name:'A',category:'laboratory'},{key:'b',name:'B',category:'laboratory'},{key:'c',name:'C',category:'procedures'},{key:'d',name:'D',category:'vital-signs'}];
 assert.equal(model(items,['a','b']).selectedTitle,'2 lab results selected');
 assert.equal(model(items,['c']).selectedTitle,'1 procedure or study selected');
 assert.equal(model(items,['a','b','c'],{group:'procedures',query:'missing'}).selectedTitle,'1 procedure or study selected');
 assert.equal(model(items,['a','b','c','d']).selectedTitle,'2 lab results · 1 vital or measurement · 1 procedure or study selected');
 assert.equal(model(items,[]).selectedTitle,'No items selected');
});
test('filtered selections do not disappear from the underlying selection state',()=>{const chosen=['test-0','test-1'];assert.equal(model(labs,chosen,{group:'laboratory'}).selectedTitle,'1 lab result selected');assert.equal(model(labs,chosen,{group:'vital-signs'}).selected[0].key,'test-0');assert.equal(model(labs,chosen).selected.length,2);assert.equal(model(labs,chosen,{group:'procedures'}).selectedTitle,'0 procedures and studies selected');});
