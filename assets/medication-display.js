/* Presentation policy for existing orders, not medication reconciliation.
 * https://hl7.org/fhir/R4/codesystem-medicationrequest-category.html
 * https://hl7.org/fhir/R4/medicationrequest-definitions.html
 */
(function(root) {
  'use strict';
  const system=s=>(s || '').replace(/^https:/,'http:').replace(/\/$/,'');
  const categorySystem='http://terminology.hl7.org/CodeSystem/medicationrequest-category';
  const rxnorm='http://www.nlm.nih.gov/research/umls/rxnorm';
  // Small, auditable fallback for sandbox orders lacking reliable encounter/category data.
  // These are display rules for acute/procedural products, not a general IV exclusion.
  const acuteProducts=[
    {name:/\bbivalirudin\b/i,source:'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=e574d04f-67b4-4a84-9d66-8c2d54f95120'},
    {name:/\balteplase\b.*\b100\s*mg\b/i,source:'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c669f77c-fa48-478b-a14b-80b20a0139c2'}
  ];
  const refId=ref=>(ref || '').split('/').filter(Boolean).slice(-1)[0];
  function classify(order,concept,encounters=[],now=new Date()) {
    const categories=(order.category || []).flatMap(c=>c.coding || []).filter(c=>system(c.system)===categorySystem).map(c=>c.code);
    const names=(concept?.coding || []).filter(c=>system(c.system)===rxnorm && c.code).map(c=>c.display || concept.text || '');
    const product=acuteProducts.find(rule=>names.some(name=>rule.name.test(name)));
    const dose=order.dosageInstruction || [];
    const acuteCourse=(order.courseOfTherapyType?.coding || []).some(c=>system(c.system)==='http://terminology.hl7.org/CodeSystem/medicationrequest-course-of-therapy' && c.code==='acute');
    const once=acuteCourse && dose.length>0 && dose.every(d=>d.timing?.repeat?.count===1);
    const encounter=order.encounter?.reference && encounters.find(e=>e.id===refId(order.encounter.reference));
    const careClass=encounter?.class;
    const acuteEncounter=careClass && system(careClass.system)==='http://terminology.hl7.org/CodeSystem/v3-ActCode' && ['IMP','ACUTE','EMER','SS'].includes(careClass.code);
    // A community/discharge order can be written during admission; the encounter alone does not override it.
    const takeHome=categories.some(c=>['community','discharge'].includes(c));
    const reason=categories.includes('inpatient') ? 'Inpatient medication order'
      : product ? 'Acute or procedure medication'
      : once ? 'Single-dose treatment order'
      : acuteEncounter && !takeHome ? 'Hospital or emergency treatment order' : '';
    const today=now.toISOString().slice(0,10);
    // An explicit scheduled end can limit the current display without changing the source status.
    const ended=dose.length>0 && dose.every(d=>{
      const end=d.timing?.repeat?.boundsPeriod?.end;
      return typeof end==='string' && /^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(end) && end.slice(0,10)<today;
    });
    return {routine:!reason,currentEligible:!reason && !ended,
      reason:reason || (ended ? 'Scheduled treatment period has ended' : ''),source:product?.source || ''};
  }
  const api={classify};
  if(typeof module!=='undefined' && module.exports) module.exports=api;
  else root.HTT_MED_DISPLAY=api;
})(typeof window==='undefined'?globalThis:window);
