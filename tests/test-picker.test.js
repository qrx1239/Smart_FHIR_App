const test=require('node:test'),assert=require('node:assert/strict');
const {model,category}=require('../assets/test-picker.js');
const labs=Array.from({length:35},(_,i)=>({key:'test-'+i,name:'Test '+String(i).padStart(2,'0'),code:'code-'+i,unit:i%2?'mg/dL':'mmHg',category:i%2?'laboratory':'vital-signs',ref:'Not supplied',vals:[[2025,1,i]]}));
test('large result lists are paged without changing or dropping source results',()=>{
  const before=JSON.stringify(labs),first=model(labs),more=model(labs,[],{limit:20});
  assert.equal(first.shown,10);assert.equal(first.count,35);assert.equal(first.more,true);assert.equal(more.shown,20);
  assert.equal(model(labs,[],{limit:50}).shown,35);assert.equal(JSON.stringify(labs),before);
});
test('search reaches tests beyond the first page and supports source codes and units',()=>{
  assert.equal(model(labs,[],{query:'test 34'}).sections[0].items[0].key,'test-34');
  assert.equal(model(labs,[],{query:'CODE-33'}).count,1);assert.equal(model(labs,[],{query:'mg/dl'}).count,17);
});
test('selected tests stay separate and visible across search and category filters',()=>{
  const m=model(labs,['test-34'],{query:'Test 01',group:'laboratory'});
  assert.equal(m.selected[0].key,'test-34');assert.equal(m.count,1);assert.equal(m.sections[0].items[0].key,'test-1');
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
