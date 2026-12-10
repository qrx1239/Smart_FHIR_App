/* Starter display matches for medicines ALREADY present in the authorized record.
 * These are possible relationships, never indications confirmed for this patient.
 * Source links are maintained alongside the rules for review; no runtime third-party requests.
 */
(function(root) {
  'use strict';
  const system=s=>(s || '').replace(/^https:/,'http:').replace(/\/$/,'');
  const rxnorm='http://www.nlm.nih.gov/research/umls/rxnorm';
  const snomed='http://snomed.info/sct',icd='http://hl7.org/fhir/sid/icd-10-cm';
  function sameCode(a,b) {
    return (a?.coding || []).some(x=>x.system && x.code && (b?.coding || []).some(y=>system(x.system)===system(y.system) && x.code===y.code && (!x.version || !y.version || x.version===y.version)));
  }
  function families(records) {
    const out=new Set();
    const groups={bp:['38341003','59621000'],heart:['53741008','414545008'],hf:['88805009','84114007'],ckd:['431855005','431856006','433144002','431857002','127013003'],lipids:['55822004'],diabetes:['44054006'],thyroid:['83664006']};
    for(const r of records) for(const c of r.code?.coding || []) {
      if(system(c.system)===snomed) for(const [family,codes] of Object.entries(groups)) if(codes.includes(c.code)) out.add(family);
      if(system(c.system)===icd) {
        for(const [family,re] of Object.entries({bp:/^I10(?:\.|$)/,heart:/^I25(?:\.|$)/,hf:/^I50(?:\.|$)/,ckd:/^N18(?:\.|$)/,lipids:/^E78(?:\.|$)/,diabetes:/^E11(?:\.|$)/,thyroid:/^E03(?:\.|$)/})) if(re.test(c.code.toUpperCase())) out.add(family);
      }
    }
    return out;
  }
  const hfSource='https://www.acc.org/latest-in-cardiology/ten-points-to-remember/2024/03/06/19/22/2024-acc-expert-consensus-hfref';
  const rules=[
    {drug:/^empagliflozin\b/i,families:['hf','diabetes','ckd'],textOnly:true,source:'https://www.acc.org/latest-in-cardiology/ten-points-to-remember/2023/08/29/14/58/2023-focused-update-esc-guidelines-hf-esc-2023'},
    {drug:/^(?:carvedilol|sacubitril(?:\s+\d+\s*mg)?\s*\/\s*valsartan|spironolactone)\b/i,families:['hf'],textOnly:true,source:hfSource},
    {drug:/\bmetoprolol\b/i,families:['bp','heart'],source:'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=a46cbf09-20e3-4f0d-ab41-221f60fde068'},
    {drug:/\batorvastatin\b/i,families:['heart','lipids'],source:'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=5327cf20-81e0-4b46-8c86-88c0ddd19c5f'},
    {drug:/\bsimvastatin\b/i,families:['heart','lipids'],source:'https://www.nhs.uk/medicines/simvastatin/'},
    {drug:/\bclopidogrel\b/i,families:['heart'],source:'https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=c9928956-bb7b-4ec2-bc38-d3c9c4199cae'},
    {drug:/\baspirin\s+(?:75|81|100)\s*mg\b/i,families:['heart'],source:'https://www.nhs.uk/medicines/aspirin/'},
    {drug:/\bnitroglycerin\b.*\b(?:mucosal|sublingual)\b/i,families:['heart'],source:'https://medlineplus.gov/druginfo/meds/a615006.html'},
    {drug:/\bmetformin\b/i,families:['diabetes'],source:'https://www.nhs.uk/medicines/metformin/'},
    {drug:/\blevothyroxine\b/i,families:['thyroid'],source:'https://www.nhs.uk/medicines/levothyroxine/'}
  ];
  function matches(concepts,records) {
    const fs=families(records),found=[];
    for(const concept of concepts) {
      // A recognized code system and ingredient text are required. Unknown brand-only labels stay unassigned.
      const codedNames=(concept?.coding || []).filter(c=>system(c.system)===rxnorm && c.code).map(c=>c.display || concept.text || '');
      const textName=!(concept?.coding||[]).some(c=>c.code) && concept?.text && /\bmg\s+(?:oral\s+)?tablets?\b/i.test(concept.text) ? concept.text : '';
      const names=codedNames.length?codedNames:(textName?[textName]:[]);
      for(const name of names) {
        if(/\b(?:topical|ophthalmic|otic|rectal|cream|ointment|injection|injectable)\b/i.test(name)) continue;
        for(const rule of rules) if((codedNames.length||rule.textOnly) && rule.drug.test(name) && rule.families.some(f=>fs.has(f))) found.push(rule.source);
      }
    }
    return [...new Set(found)];
  }
  const api={sameCode,matches};
  if(typeof module!=='undefined' && module.exports) module.exports=api;
  else root.HTT_MED_LINKS=api;
})(typeof window==='undefined'?globalThis:window);
