/* Display policy only; not a diagnosis or completeness determination.
 * Seed codes: SMART patient-browser R4 condition catalog and inspected test records.
 * https://github.com/smart-on-fhir/patient-browser/blob/master/public/config/r4.json5
 * https://hl7.org/fhir/R4/condition.html
 */
(function(root) {
  'use strict';
  // A deliberately small presentation list, not a prevalence or importance ranking.
  const COMMON_NAMES = {
    '15777000': 'Prediabetes',
    '38341003': 'High blood pressure',
    '59621000': 'High blood pressure',
    '44054006': 'Type 2 diabetes',
    '49436004': 'Atrial fibrillation (AFib)',
    '53741008': 'Coronary heart disease',
    '414545008': 'Coronary heart disease',
    '55822004': 'High cholesterol or triglycerides',
    '64859006': 'Osteoporosis',
    '69896004': 'Rheumatoid arthritis',
    '83664006': 'Underactive thyroid',
    '88805009': 'Chronic heart failure',
    '185086009': 'Chronic obstructive bronchitis',
    '195967001': 'Asthma',
    '233678006': 'Childhood asthma',
    '201834006': 'Hand arthritis (osteoarthritis)',
    '239872002': 'Hip arthritis (osteoarthritis)',
    '239873007': 'Knee arthritis (osteoarthritis)',
    '370143000': 'Depression',
    '431855005': 'Chronic kidney disease, stage 1',
    '431856006': 'Chronic kidney disease, stage 2',
    '124171000119105': 'Chronic migraine without aura'
  };
  const MAIN_SNOMED = new Set(Object.keys(COMMON_NAMES));
  const CONTEXT_SNOMED = new Set(["423315002", "314529007", "160904001", "266948004", "160903007", "73438004", "66383009", "278588009", "741062008", "224299000", "105531004", "160968000", "422650009"]);
  // Curated chronic-disease presentation set; acute events and risk/status findings are excluded.
  const CHRONIC_SNOMED = new Set([...MAIN_SNOMED].filter(c=>c!=='15777000').concat([
    '26929004','230265002','84757009','128613002','127013003','422034002','368581000119106',
    '1551000119108','90781000119102','1501000119109','92691004','93761005','94260004',
    '109838007','126906006','254632001','254637007','314994000','363406005','424132000','67811000119102'
  ]));
  const CHRONIC_ICD = /^(?:E10|E11|E13|I10|I11|I12|I13|I25|I48|I50|I69|N18|J44|J45|E78|E03|F32|F33|F41|M05|M06|M1[5-9]|M81|G30|G40|G43\.7[0-9]*|C18|C19|C20|C34|C61|C78\.5)(?:\.[0-9A-Z]+)?$/i;
  // Active malignant neoplasms and selected ongoing treatment complications.
  // Do not include history-of-cancer Z codes or acute adverse events in this rule.
  const ONCOLOGY_ICD = /^C(?:[0-8][0-9]|9[0-6])(?:\.[0-9A-Z]+)?$/i;
  const ONGOING_TOXICITY_ICD = /^(?:G62\.0|D64\.81)$/i;
  const SYSTEM = 'http://snomed.info/sct';
  const ICD = 'http://hl7.org/fhir/sid/icd-10-cm';
  const system = s => (s || '').replace(/^https:/, 'http:').replace(/\/$/, '');
  const has = (concept, expected) => (concept?.coding || []).some(c => c.code === expected);
  const cleanLabel = text => (text || '').replace(/\s*\((?:disorder|finding|situation)\)\s*$/i, '').trim();
  function patientLabel(r, fallback) {
    const codes = [...new Map((r.code?.coding || []).filter(c => c.system && c.code).map(c => [system(c.system)+'|'+c.code,c])).values()];
    // Extra codes, body sites and staging may carry important qualifiers: keep their source title.
    if (codes.length === 1 && !r.bodySite?.length && !r.stage?.length && !fallback?.match(/\b(?:suspected|possible|history of|left|right|bilateral|intractable|severe|mild|moderate)\b/i)) {
      const c = codes[0];
      if (system(c.system) === SYSTEM && COMMON_NAMES[c.code]) return COMMON_NAMES[c.code];
      if (system(c.system) === ICD && c.code.toUpperCase() === 'I10') return 'High blood pressure';
    }
    return cleanLabel(fallback) || 'Unnamed condition';
  }
  function identity(r) {
    const codings=(r.code?.coding || []).filter(c=>c.system && c.code);
    const rank=c=>system(c.system)===SYSTEM ? 0 : system(c.system)===ICD ? 1 : 2;
    codings.sort((a,b)=>rank(a)-rank(b) || (a.system+'|'+a.code).localeCompare(b.system+'|'+b.code));
    if (!codings.length) return null; // Similar labels alone never establish a duplicate.
    // The two explicit ICD-10-CM stage-3 CKD codes describe successive stages
    // of the same disease. Group only single-code records with matching body sites;
    // retain each exact source code and stage in the condition history.
    const concepts=[...new Set(codings.map(c=>system(c.system)+'|'+c.code))].sort();
    if(concepts.length===1 && [ICD+'|N18.31',ICD+'|N18.32'].includes(concepts[0])) concepts[0]=ICD+'|N18.stage-3';
    const sites=(r.bodySite || []).map(x=>(x.coding || []).filter(y=>y.system && y.code).map(y=>system(y.system)+'|'+y.code).sort().join('&') || x.text || '').sort();
    return JSON.stringify([concepts,sites]);
  }
  function classify(r) {
    const codes=r.code?.coding || [];
    const snomed=codes.filter(c=>system(c.system)===SYSTEM).map(c=>c.code);
    const icd=codes.filter(c=>system(c.system)===ICD).map(c=>c.code.toUpperCase());
    const social=snomed.some(c=>CONTEXT_SNOMED.has(c)) || icd.some(c=>/^Z(5[5-9]|6[0-5])(?:\.|$)/.test(c));
    const resolved=has(r.clinicalStatus,'resolved') || has(r.clinicalStatus,'inactive') || has(r.clinicalStatus,'remission') || !!(r.abatementDateTime || r.abatementPeriod?.end);
    const supported=icd.some(c=>ONCOLOGY_ICD.test(c)||ONGOING_TOXICITY_ICD.test(c)) || snomed.some(c=>MAIN_SNOMED.has(c)) || icd.some(c=>/^(E10|E11|I10|I25|I48|I50|N18|J44|J45|E78|E03|F32|F33|F41|M05|M06|M1[5-9]|M81)(?:\.|$)/.test(c));
    if (social) return {group:'other',label:'Other recorded information',main:false};
    if (resolved) return {group:'history',label:'Past or inactive condition',main:false};
    if (supported) return {group:'main',label:'Main health condition',main:true};
    return {group:'other',label:'Other recorded information',main:false};
  }
  function chronicDiagnosis(records) {
    return records.length>0 && records.every(r=>{
      if(r.resourceType!=='Condition') return false;
      const codes=r.code?.coding || [];
      if(codes.some(c=>system(c.system)===SYSTEM && CONTEXT_SNOMED.has(c.code))) return false;
      return codes.some(c=>system(c.system)===SYSTEM && CHRONIC_SNOMED.has(c.code)) || codes.some(c=>
        system(c.system)===ICD && (CHRONIC_ICD.test(c.code || '') || ONCOLOGY_ICD.test(c.code || '') || ONGOING_TOXICITY_ICD.test(c.code || '')) && !/^I25\.2$/i.test(c.code));
    });
  }
  function shareableDiagnosis(records) {
    return chronicDiagnosis(records) && records.every(r=>{
      const verification=(r.verificationStatus?.coding || []).filter(c=>!c.system || system(c.system)==='http://terminology.hl7.org/CodeSystem/condition-ver-status').map(c=>c.code);
      return verification.length>0 && verification.every(c=>c==='confirmed');
    });
  }
  function aggregate(records) {
    const policies=records.map(classify);
    const main=policies.some(p=>p.main);
    if(main) return {group:'main',label:'Main health condition',main:true};
    return policies.every(p=>p.group==='history') ? {group:'history',label:'Past or inactive condition',main:false} : {group:'other',label:'Other recorded information',main:false};
  }
  const api={identity,classify,aggregate,patientLabel,chronicDiagnosis,shareableDiagnosis,commonNames:COMMON_NAMES};
  if(typeof module!=='undefined' && module.exports) module.exports=api;
  else root.HTT_CONDITIONS=api;
})(typeof window==='undefined'?globalThis:window);
