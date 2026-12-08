/* Display policy only; not a diagnosis or completeness determination.
 * Seed codes: SMART patient-browser R4 condition catalog and inspected test records.
 * https://github.com/smart-on-fhir/patient-browser/blob/master/public/config/r4.json5
 * https://hl7.org/fhir/R4/condition.html
 */
(function(root) {
  'use strict';
  const MAIN_SNOMED = new Set(["15777000", "22298006", "26929004", "38341003", "44054006", "49436004", "53741008", "55822004", "64859006", "69896004", "83664006", "84757009", "88805009", "92691004", "93761005", "94260004", "109838007", "126906006", "127013003", "128613002", "162573006", "162864005", "185086009", "195967001", "201834006", "230265002", "230690007", "233678006", "239872002", "239873007", "254632001", "254637007", "314994000", "363406005", "370143000", "399211009", "408512008", "422034002", "424132000", "431855005", "431856006", "443165006", "703151001", "124171000119105", "368581000119106", "1551000119108", "90781000119102", "1501000119109", "67811000119102", "401303003", "414545008", "59621000", "91302008"]);
  const CONTEXT_SNOMED = new Set(["423315002", "314529007", "160904001", "266948004", "160903007", "73438004", "66383009", "278588009", "741062008", "224299000", "105531004", "160968000", "422650009"]);
  const SYSTEM = 'http://snomed.info/sct';
  const ICD = 'http://hl7.org/fhir/sid/icd-10-cm';
  const system = s => (s || '').replace(/^https:/, 'http:').replace(/\/$/, '');
  const has = (concept, expected) => (concept?.coding || []).some(c => c.code === expected);
  function identity(r) {
    const codings=(r.code?.coding || []).filter(c=>c.system && c.code);
    const rank=c=>system(c.system)===SYSTEM ? 0 : system(c.system)===ICD ? 1 : 2;
    codings.sort((a,b)=>rank(a)-rank(b) || (a.system+'|'+a.code).localeCompare(b.system+'|'+b.code));
    if (!codings.length) return null; // Similar labels alone never establish a duplicate.
    const concepts=[...new Set(codings.map(c=>system(c.system)+'|'+c.code))].sort();
    const sites=(r.bodySite || []).map(x=>(x.coding || []).filter(y=>y.system && y.code).map(y=>system(y.system)+'|'+y.code).sort().join('&') || x.text || '').sort();
    return JSON.stringify([concepts,sites]);
  }
  function classify(r) {
    const codes=r.code?.coding || [];
    const snomed=codes.filter(c=>system(c.system)===SYSTEM).map(c=>c.code);
    const icd=codes.filter(c=>system(c.system)===ICD).map(c=>c.code.toUpperCase());
    const social=snomed.some(c=>CONTEXT_SNOMED.has(c)) || icd.some(c=>/^Z(5[5-9]|6[0-5])(?:\.|$)/.test(c));
    const resolved=has(r.clinicalStatus,'resolved') || has(r.clinicalStatus,'inactive');
    const problem=(r.category || []).some(x=>has(x,'problem-list-item'));
    const supported=snomed.some(c=>MAIN_SNOMED.has(c)) || icd.some(c=>/^(E0[8-9]|E1[0-3]|I1[0-6]|I20|I21|I22|I25|I48|I50|I6[0-9]|N18|J4[0-7]|E78|E0[0-7]|F3[2-3]|F4[0-1]|M0[5-6]|M1[5-9]|M8[0-2]|C[0-9]{2}|D0[0-9]|G20|G35|G40|K50|K51|B20|E66)(?:\.|$)/.test(c));
    if (social) return {group:'other',label:'Other recorded information',main:false};
    if (resolved) return {group:'history',label:'Past or inactive condition',main:false};
    if (supported || problem) return {group:'main',label:'Main health condition',main:true};
    return {group:'other',label:'Other recorded information',main:false};
  }
  function aggregate(records) {
    const policies=records.map(classify);
    const main=policies.some(p=>p.main);
    if(main) return {group:'main',label:'Main health condition',main:true};
    return policies.every(p=>p.group==='history') ? {group:'history',label:'Past or inactive condition',main:false} : {group:'other',label:'Other recorded information',main:false};
  }
  const api={identity,classify,aggregate};
  if(typeof module!=='undefined' && module.exports) module.exports=api;
  else root.HTT_CONDITIONS=api;
})(typeof window==='undefined'?globalThis:window);
