/* Measurement display groups follow FHIR Observation.category; procedures/studies use a separate display group.
 * No tests or clinical links are inferred.
 * https://hl7.org/fhir/R4/valueset-observation-category.html
 */
(function(root) {
  'use strict';
  const groups = {laboratory:'Lab tests','vital-signs':'Vitals and measurements',survey:'Questionnaires',procedures:'Procedures & studies',other:'Other measurements'};
  function category(resource) {
    const codes=(resource.category || []).flatMap(c=>c.coding || []).filter(c=>!c.system || c.system.replace(/^https:/,'http:').replace(/\/$/,'')==='http://terminology.hl7.org/CodeSystem/observation-category').map(c=>c.code);
    return ['laboratory','vital-signs','survey'].find(c=>codes.includes(c)) || 'other';
  }
  // Display aliases only: retain original names, codes, units, ranges and series.
  const aliases = [
    [/^natriuretic peptide[.\s]+b prohormone n[- ]terminal$/i,'NT-proBNP'],
    [/^n[- ]terminal pro[- ]?b[- ]?type natriuretic peptide$/i,'NT-proBNP'],
    [/^natriuretic peptide[.\s]+b$/i,'BNP'],
    [/^hemoglobin a1c(?:\/hemoglobin\.total)?$/i,'A1c'],
    [/^cholesterol in ldl$/i,'LDL cholesterol'],
    [/^cholesterol in hdl$/i,'HDL cholesterol'],
    [/^cholesterol\.total$/i,'Total cholesterol'],
    [/^leukocytes$/i,'White blood cells'],
    [/^erythrocytes$/i,'Red blood cells'],
    [/^alanine aminotransferase$/i,'ALT'],
    [/^aspartate aminotransferase$/i,'AST'],
    [/^thyrotropin$/i,'TSH'],
    [/^thyroxine \(t4\) free$/i,'Free T4'],
    [/^prostate specific ag$/i,'PSA'],
    [/^carcinoembryonic ag$/i,'CEA']
  ];
  const shortAnalyte=s=>aliases.find(([re])=>re.test(s))?.[1] || s;
  function shortName(source,concept) {
    const original=String(source || 'Unnamed result');
    const clean=original.replace(/\s+/g,' ').trim();
    if(/^left ventricular ejection fraction$/i.test(clean)) return 'Ejection fraction (LVEF)';
    if(!concept?.coding?.some(c=>c.code && (c.system||'').replace(/^https:/,'http:').replace(/\/$/,'')==='http://loinc.org')) return original;
    const match=clean.match(/^(.+?)\s+\[(Mass\/volume|Moles\/volume|#\/volume|%|Number\/volume)\]\s+in\s+(Serum or Plasma|Serum\/Plasma|Whole Blood|Blood|Serum|Plasma|Urine)(?:\s+by\s+(.+))?$/i);
    if(!match) return shortAnalyte(clean);
    const [,analyte,property,specimen,method]=match;
    if(method && !/^(?:immunoassay|automated count|manual count|test strip|calculation|direct assay|ion.selective electrode|ise|enzymatic method)$/i.test(method)) return original;
    const specimenLabel=/^serum(?: or |\/)plasma$/i.test(specimen)?'serum/plasma':specimen.toLowerCase();
    const measurement=property==='#/volume'||/^number\/volume$/i.test(property)?' count':property==='%'?' %':'';
    return shortAnalyte(analyte)+measurement+' ('+specimenLabel+')';
  }
  function shortenSeries(labs) {
    const codesByName=new Map();
    for(const l of labs) {
      l.sourceName=l.sourceName || l.name;
      l.name=shortName(l.sourceName,l.concept);
      if(!codesByName.has(l.name)) codesByName.set(l.name,new Set());
      codesByName.get(l.name).add(l.code || l.sourceName);
    }
    // Distinct codes that share a friendly title get a code suffix.
    for(const l of labs) if(codesByName.get(l.name).size>1) l.name+=' · '+(l.code || l.sourceName);
    return labs;
  }
  function model(labs,selected=[],options={}) {
    const chosen=new Set(selected),query=(options.query || '').trim().toLowerCase();
    const group=options.group || 'all';
    const sorted=labs.slice().sort((a,b)=>a.name.localeCompare(b.name) || (a.unit || '').localeCompare(b.unit || '') || a.key.localeCompare(b.key));
    const remaining=sorted.filter(l=>!chosen.has(l.key));
    const matches=remaining.filter(l=>(group==='all' || (l.category || 'other')===group) && (!query || [l.name,l.sourceName,l.code,l.unit,l.ref].filter(Boolean).join(' ').toLowerCase().includes(query)));
    const sections=[];
    for(const [id,name] of Object.entries(groups)) {
      const items=matches.filter(l=>(l.category || 'other')===id);
      if(items.length) sections.push({name,items});
    }
    const selectedItems=sorted.filter(l=>chosen.has(l.key) && (group==='all' || (l.category || 'other')===group));
    const selectedTypes={laboratory:['lab result','lab results'],'vital-signs':['vital or measurement','vitals and measurements'],survey:['questionnaire','questionnaires'],procedures:['procedure or study','procedures and studies'],other:['other measurement','other measurements']};
    const selectedSummary=Object.entries(selectedTypes).map(([id,labels])=>{
      const count=selectedItems.filter(l=>(selectedTypes[l.category]?l.category:'other')===id).length;
      return count ? count+' '+labels[count===1?0:1] : '';
    }).filter(Boolean).join(' · ');
    return {selected:selectedItems,selectedTitle:selectedSummary ? selectedSummary+' selected' : group==='all' ? 'No items selected' : '0 '+(selectedTypes[group] || selectedTypes.other)[1]+' selected',sections,
      // Keep categories discoverable even when all of their items are selected.
      categories:[{id:'all',name:'All test types ('+sorted.length+')'}].concat(Object.entries(groups).map(([id,name])=>({id,name:name+' ('+sorted.filter(l=>(l.category || 'other')===id).length+')'})).filter(x=>x.id===group || !x.name.endsWith('(0)'))),
      count:matches.length,availableTitle:matches.length+' available '+(group==='all'?'items':(selectedTypes[group] || selectedTypes.other)[matches.length===1?0:1]),shown:matches.length,empty:matches.length===0};
  }
  // Directional display emphasis only, never a new reference interval or treatment target.
  // Use recorded bounds; keep both sides for two-sided or unclassified tests.
  // Clinical context: https://medlineplus.gov/lab-tests/creatinine-test/
  // https://medlineplus.gov/lab-tests/natriuretic-peptide-tests-bnp-nt-probnp/
  // https://www.kidney.org/kidney-topics/estimated-glomerular-filtration-rate-egfr
  // https://www.heart.org/en/health-topics/heart-failure/diagnosing-heart-failure/ejection-fraction-heart-failure-measurement/
  // https://medlineplus.gov/lab-tests/potassium-blood-test/
  const upperCodes = new Set('2160-0 38483-4 30934-4 33762-6 71425-3'.split(' '));
  const lowerCodes = new Set('33914-3 48642-3 48643-1 62238-1 98979-8 98980-6 77147-7 10230-1 8807-0'.split(' '));
  function referenceLimits(lab,visibleValues=[]) {
    const upper=Number.isFinite(lab.hi), lower=Number.isFinite(lab.lo);
    if(!upper && !lower) return [];
    const codes=(lab.concept?.coding || []).filter(c=>(c.system||'').replace(/^https:/,'http:').replace(/\/$/,'')==='http://loinc.org').map(c=>c.code);
    const up=codes.some(c=>upperCodes.has(c)) || (!codes.length && ['cr','bnp'].includes(lab.key));
    const down=codes.some(c=>lowerCodes.has(c)) || (!codes.length && ['egfr','lvef'].includes(lab.key));
    // If the opposite bound is actually exceeded, do not hide that abnormality.
    const values=visibleValues.filter(Number.isFinite);
    const lowCrossed=lower && values.some(v=>v<lab.lo);
    const highCrossed=upper && values.some(v=>v>lab.hi);
    const wantUpper=upper && (!lower || !down || up || highCrossed);
    const wantLower=lower && (!upper || !up || down || lowCrossed);
    const goal=/\b(?:goal|target|castrate)\b/i.test(lab.ref||'') && !lab.concept;
    const make=(side,value)=>{
      const isUpper=side==='upper';
      const label=goal?'Goal '+(isUpper?'≤':'≥')+' '+value:(isUpper?'ULN ':'LLN ')+value;
      const title=(goal?'Demo goal boundary':isUpper?'Upper reference limit':'Lower reference limit')+': '+value+(lab.unit?' '+lab.unit:'');
      return {value,side,label,title};
    };
    return [...(wantLower?[make('lower',lab.lo)]:[]),...(wantUpper?[make('upper',lab.hi)]:[])];
  }
  function compactReference(lab,visibleValues=[]) {
    return referenceLimits(lab,visibleValues).map(x=>x.label).join(' · ');
  }
  const api={category,model,shortName,shortenSeries,referenceLimits,compactReference};
  if(typeof module!=='undefined' && module.exports) module.exports=api;
  else root.HTT_TESTS=api;
})(typeof window==='undefined'?globalThis:window);
