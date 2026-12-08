const test=require('node:test');
const assert=require('node:assert/strict');
const {classify}=require('../assets/condition-display.js');
const {mapRecord}=require('../assets/fhir-data.js');
const {patient,input,subject}=require('./fixtures.js');
const snomed=(id,code,name,clinical='active',extra={})=>({resourceType:'Condition',id,subject,
  code:{text:name,coding:[{system:'http://snomed.info/sct',code,display:name}]},
  clinicalStatus:{coding:[{code:clinical}]},verificationStatus:{coding:[{code:'confirmed'}]},
  recordedDate:'2024-01-01',category:[{coding:[{code:'encounter-diagnosis'}]}],...extra});
const employment=snomed('employment-1','160903007','Full-time employment (finding)');
const dental=snomed('dental','278588009','Fractured dental filling (finding)','resolved');
const hypertension=snomed('hypertension','59621000','Essential hypertension (disorder)');
const fixture={...input,Condition:[...input.Condition,employment,{...employment,id:'employment-2',recordedDate:'2025-01-01'},dental,hypertension]};
const convert=data=>mapRecord(patient,data,'https://example.org/fhir');
test('employment and dental codes stay outside the default condition cards',()=>{
  assert.equal(classify(employment).main,false);assert.equal(classify(dental).main,false);
  assert.equal(classify(hypertension).main,true);
});
test('keeps a supported clinical finding and an uncommon active problem-list condition',()=>{
  assert.equal(classify(snomed('bmi','162864005','Body mass index 30+ - obesity (finding)')).main,true);
  const rare={...snomed('rare','test-unmapped-code','Uncommon condition'),category:[{coding:[{code:'problem-list-item'}]}]};
  assert.equal(classify(rare).main,true);
});
test('source codes rather than labels drive the selection',()=>{
  assert.equal(classify({...employment,code:{...employment.code,text:'Diabetes'}}).main,false);
  assert.equal(classify({...hypertension,code:{...hypertension.code,text:'Different language label'}}).main,true);
  const wrongNamespace={...hypertension,code:{coding:[{system:'http://example.org/other',code:'59621000',display:'Unmapped'}]}};
  assert.equal(classify(wrongNamespace).main,false);
});
test('resolved conditions remain available as history',()=>{
  assert.deepEqual(classify({...hypertension,clinicalStatus:{coding:[{code:'resolved'}]}}),{group:'history',label:'Past or inactive condition',main:false});
});
test('combines repeated coded entries without losing source dates, original records or links',()=>{
  const duplicate={...input.Condition[0],id:'diabetes-2',recordedDate:'2025-06-12',note:[{text:'Source note kept.'}]};
  const original={Condition:[...input.Condition,duplicate],MedicationRequest:[{...input.MedicationRequest[0],reasonReference:[{reference:'Condition/diabetes-2'}]}],
    Encounter:[{...input.Encounter[0],diagnosis:[{condition:{reference:'Condition/diabetes-2'}}]}]};
  const before=JSON.stringify(original),d=convert(original).patientData;
  const condition=d.conds.find(c=>!c.unassigned);
  assert.equal(d.conds.filter(c=>!c.unassigned).length,1);
  assert.equal(condition.sourceRecords.length,2);assert.equal(condition.dx.length,2);
  assert.deepEqual(condition.sourceRecords[1].resource,duplicate);
  assert.match(condition.dx[1][2],/diabetes-2/);
  assert.equal(condition.meds[0].name,'Example medicine A');
  assert.equal(d.acute[0].rel[condition.key][0],'doc');
  assert.equal(JSON.stringify(original),before);
});
test('does not merge separate body sites, different code systems or uncoded labels',()=>{
  const c=input.Condition[0],d=convert({Condition:[c,{...c,id:'site',bodySite:[{text:'Different documented body site'}]},
    {...c,id:'namespace',code:{coding:[{system:'http://example.org/codes',code:'44054006'}]}},
    {...c,id:'uncoded-1',code:{text:'Same label'}},{...c,id:'uncoded-2',code:{text:'Same label'}}]}).patientData;
  assert.equal(d.conds.filter(c=>!c.unassigned).length,5);
});
test('conflicting source verification statuses are not flattened to confirmed',()=>{
  const c=input.Condition[0];
  const d=convert({Condition:[c,{...c,id:'second',verificationStatus:{coding:[{code:'provisional'}]}}]}).patientData.conds[0];
  assert.equal(d.status.v,'mixed');assert.equal(d.sourceRecords.length,2);
});
test('different additional coded details are not merged under a shared broad code',()=>{
  const c=input.Condition[0];
  const specific={...c,id:'specific',code:{...c.code,coding:[...c.code.coding,{system:'http://hl7.org/fhir/sid/icd-10-cm',code:'E11.65'}]}};
  const d=convert({Condition:[c,specific]}).patientData;
  assert.equal(d.conds.filter(c=>!c.unassigned).length,2);
});
test('uncoded conditions and unmapped diagnoses are retained for selection',()=>{
  const d=convert({Condition:[snomed('unmapped','test-unmapped','Unmapped record'),{...employment,id:'uncoded',code:{text:'No code supplied'}}]}).patientData;
  assert.equal(d.conds.filter(c=>!c.unassigned).length,2);
  assert(d.conds.filter(c=>!c.unassigned).every(c=>c.displayPolicy.main===false));
});
module.exports={fixture,employment,dental,hypertension};
