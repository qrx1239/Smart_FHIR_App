const test=require('node:test');
const assert=require('node:assert/strict');
const {referenceLimits,compactReference}=require('../assets/test-picker.js');
const lab=(code,lo,hi)=>({concept:{coding:[{system:'http://loinc.org',code}]},lo,hi,unit:'units'});
test('directional labels use only supplied limits and retain opposite abnormalities',()=>{
  assert.equal(compactReference(lab('2160-0',0.7,1.3),[0.93]),'ULN 1.3');
  assert.equal(compactReference(lab('2160-0',0.7,1.3),[0.6,1.1]),'LLN 0.7 · ULN 1.3');
  assert.equal(compactReference(lab('33762-6',0,125),[100]),'ULN 125');
  assert.equal(compactReference(lab('33914-3',60,120),[51]),'LLN 60');
  assert.equal(compactReference(lab('8807-0',55,70),[25.4]),'LLN 55');
  assert.equal(compactReference(lab('6298-4',3.5,5),[3.93]),'LLN 3.5 · ULN 5');
  assert.equal(compactReference(lab('unknown',1,2),[1.5]),'LLN 1 · ULN 2');
  assert.deepEqual(referenceLimits(lab('2160-0',undefined,undefined),[0.93]),[]);
  assert.equal(compactReference(lab('2160-0',0.7,undefined),[0.93]),'LLN 0.7');
  assert.equal(compactReference({hi:0},[0]),'ULN 0');
});
