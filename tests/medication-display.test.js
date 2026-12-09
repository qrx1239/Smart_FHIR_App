const test=require('node:test');
const assert=require('node:assert/strict');
const {classify}=require('../assets/medication-display.js');
const {mapRecord}=require('../assets/fhir-data.js');
const {patient,input,subject}=require('./fixtures.js');
const now=new Date('2026-12-08T12:00:00Z');
const category=code=>[{coding:[{system:'http://terminology.hl7.org/CodeSystem/medicationrequest-category',code}]}];
const rx=name=>({text:name,coding:[{system:'http://www.nlm.nih.gov/research/umls/rxnorm',code:'fixture',display:name}]});
const request=(id,name,extra={})=>({...input.MedicationRequest[0],id,medicationCodeableConcept:rx(name),...extra});
const classifyOrder=r=>classify(r,r.medicationCodeableConcept,[],now);
test('inpatient and acute procedural products are history even with active source status',()=>{
  for(const r of [request('bival','Bivalirudin 250 MG Injection',{category:category('community')}),request('tpa','Alteplase 100 MG Injection'),request('ward','Example ward medicine',{category:category('inpatient')})]) {
    const before=JSON.stringify(r),p=classifyOrder(r);
    assert.equal(p.routine,false);assert.equal(p.currentEligible,false);assert(p.reason);
    assert.equal(JSON.stringify(r),before);assert.equal(r.status,'active');
  }
});
test('ongoing outpatient infusions and injectable home medicines remain eligible',()=>{
  for(const name of ['Immune globulin intravenous infusion','Insulin glargine Injection','Example clinic infusion']) {
    const r=request('ongoing',name,{category:category('outpatient'),dosageInstruction:[{timing:{repeat:{frequency:1,period:4,periodUnit:'wk'}}}]});
    assert.equal(classifyOrder(r).currentEligible,true,name);
  }
  // One administration per clinic order alone cannot establish a one-time treatment course.
  assert.equal(classifyOrder(request('clinic-dose','Example recurring infusion',{category:category('outpatient'),dosageInstruction:[{timing:{repeat:{count:1}}}]})).routine,true);
  assert.equal(classifyOrder(request('unknown','Example medicine',{category:[{coding:[{system:'http://example.org/category',code:'inpatient'}]}]})).routine,true);
});
test('acute encounter orders differ from discharge prescriptions written during admission',()=>{
  const e={resourceType:'Encounter',id:'admission',class:{system:'http://terminology.hl7.org/CodeSystem/v3-ActCode',code:'IMP'}};
  const r=request('hospital','Example medicine',{encounter:{reference:'Encounter/admission'}});
  assert.equal(classify(r,r.medicationCodeableConcept,[e],now).routine,false);
  for(const code of ['community','discharge']) assert.equal(classify({...r,category:category(code)},r.medicationCodeableConcept,[e],now).routine,true);
});
test('explicit single acute doses and ended schedules do not enter the current list',()=>{
  const one=request('once','Example treatment',{courseOfTherapyType:{coding:[{system:'http://terminology.hl7.org/CodeSystem/medicationrequest-course-of-therapy',code:'acute'}]},dosageInstruction:[{timing:{repeat:{count:1}}}]});
  assert.equal(classifyOrder(one).routine,false);
  const ended=request('ended','Example infusion',{dosageInstruction:[{timing:{repeat:{boundsPeriod:{start:'2023-01-01',end:'2023-01-02'}}}}]});
  assert.equal(classifyOrder(ended).routine,true);assert.equal(classifyOrder(ended).currentEligible,false);
  assert.equal(classifyOrder({...ended,dosageInstruction:[{timing:{repeat:{boundsPeriod:{end:'2026-12-08'}}}}]}).currentEligible,true);
  assert.equal(classifyOrder({...ended,dosageInstruction:[...ended.dosageInstruction,{}]}).currentEligible,true);
});
test('mapping retains every source order without allowing hospital orders to promote current status',()=>{
  const hospital=request('hospital','Example medicine',{category:category('inpatient')});
  const past=request('past','Example medicine',{category:category('community'),status:'completed'});
  const bival=request('bival','Bivalirudin 250 MG Injection');
  const data={Condition:input.Condition,MedicationRequest:[hospital,past,bival]};
  const before=JSON.stringify(data),mapped=mapRecord(patient,data,'https://example.org/fhir',now);
  const meds=mapped.patientData.conds.flatMap(c=>c.meds).filter(m=>!m.ref);
  const mixed=meds.find(m=>m.name==='Example medicine');
  assert.equal(mixed.active,true);assert.equal(mixed.routineActive,false);assert.equal(mixed.historyOnly,false);
  assert.equal(mixed.sourceOrders.length,2);assert.deepEqual(mixed.sourceOrders[0].resource,hospital);
  assert.equal(meds.find(m=>m.name.includes('Bivalirudin')).historyOnly,true);
  const current=request('current','Example medicine',{category:category('discharge')});
  const updated=mapRecord(patient,{...data,MedicationRequest:[...data.MedicationRequest,current]},'https://example.org/fhir',now).patientData.conds.flatMap(c=>c.meds).find(m=>m.name==='Example medicine');
  assert.equal(updated.routineActive,true);assert.equal(updated.sourceOrders.length,3);
  assert.equal(JSON.stringify(data),before);
});
