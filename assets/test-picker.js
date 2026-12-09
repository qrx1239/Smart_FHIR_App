/* Display groups follow FHIR Observation.category. No tests or clinical links are inferred.
 * https://hl7.org/fhir/R4/valueset-observation-category.html
 */
(function(root) {
  'use strict';
  const groups = {laboratory:'Lab tests','vital-signs':'Vitals and measurements',survey:'Questionnaires',other:'Other measurements'};
  function category(resource) {
    const codes=(resource.category || []).flatMap(c=>c.coding || []).filter(c=>!c.system || c.system.replace(/^https:/,'http:').replace(/\/$/,'')==='http://terminology.hl7.org/CodeSystem/observation-category').map(c=>c.code);
    return ['laboratory','vital-signs','survey'].find(c=>codes.includes(c)) || 'other';
  }
  function model(labs,selected=[],options={}) {
    const chosen=new Set(selected),query=(options.query || '').trim().toLowerCase();
    const group=options.group || 'all',limit=Math.max(10,options.limit || 10);
    const sorted=labs.slice().sort((a,b)=>a.name.localeCompare(b.name) || (a.unit || '').localeCompare(b.unit || '') || a.key.localeCompare(b.key));
    const remaining=sorted.filter(l=>!chosen.has(l.key));
    const matches=remaining.filter(l=>(group==='all' || (l.category || 'other')===group) && (!query || [l.name,l.code,l.unit,l.ref].filter(Boolean).join(' ').toLowerCase().includes(query)));
    const visible=matches.slice(0,limit),sections=[];
    for(const [id,name] of Object.entries(groups)) {
      const items=visible.filter(l=>(l.category || 'other')===id);
      if(items.length) sections.push({name,items});
    }
    return {selected:sorted.filter(l=>chosen.has(l.key)),sections,
      categories:[{id:'all',name:'All test types ('+remaining.length+')'}].concat(Object.entries(groups).map(([id,name])=>({id,name:name+' ('+remaining.filter(l=>(l.category || 'other')===id).length+')'})).filter(x=>x.id===group || !x.name.endsWith('(0)'))),
      count:matches.length,shown:visible.length,more:matches.length>visible.length,empty:matches.length===0};
  }
  const api={category,model};
  if(typeof module!=='undefined' && module.exports) module.exports=api;
  else root.HTT_TESTS=api;
})(typeof window==='undefined'?globalThis:window);
