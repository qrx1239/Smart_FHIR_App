const test = require('node:test');
const assert = require('node:assert/strict');
const picker = require('../assets/test-picker.js');
const {mapRecord} = require('../assets/fhir-data.js');
const concept=(code,display)=>({coding:[{system:'http://loinc.org',code,display}],text:display});
const samples=[
  ['33762-6','Natriuretic peptide.B prohormone N-Terminal [Mass/volume] in Serum or Plasma','NT-proBNP (serum/plasma)','pg/mL',1575.3],
  ['71425-3','Natriuretic peptide.B prohormone N-Terminal [Mass/volume] in Blood by Immunoassay','NT-proBNP (blood)','pg/mL',1.3855],
  ['8807-0','Left ventricular Ejection fraction','Ejection fraction (LVEF)','%',25.4],
  ['38483-4','Creatinine [Mass/volume] in Blood','Creatinine (blood)','mg/dL',0.93],
  ['2160-0','Creatinine [Mass/volume] in Serum or Plasma','Creatinine (serum/plasma)','mg/dL',1.03],
  ['6298-4','Potassium [Moles/volume] in Blood','Potassium (blood)','mmol/L',3.93]
];
const patient={resourceType:'Patient',id:'test',name:[{given:['Test'],family:'Patient'}],birthDate:'1960-01-01'};
const input={Observation:samples.map(([code,name,short,unit,value],i)=>({resourceType:'Observation',id:'o'+i,subject:{reference:'Patient/test'},status:'final',effectiveDateTime:'2025-01-02T10:30:00Z',category:[{coding:[{code:'laboratory'}]}],code:concept(code,name),valueQuantity:{unit,value}}))};
test('friendly titles preserve original clinical names, units, codes and individual series',()=>{
  const labs=mapRecord(patient,input,'https://example.test/fhir').patientData.labs;
  assert.equal(labs.length,samples.length);
  for(const [code,name,short,unit,value] of samples){
    const lab=labs.find(x=>x.code===code);
    assert.equal(lab.name,short);assert.equal(lab.sourceName,name);
    assert.equal(lab.unit,unit);assert.equal(lab.vals[0][2],value);assert.equal(lab.concept.coding[0].display,name);
  }
  assert.equal(picker.model(labs,[],{query:'Natriuretic peptide.B prohormone N-Terminal'}).count,2);
  assert.equal(picker.model(labs,[],{query:'NT-proBNP'}).count,2);
});
test('unrecognized qualifiers stay intact and different codes with the same short name remain distinct',()=>{
  const raw='Glucose [Mass/volume] in Blood by unusual method';
  assert.equal(picker.shortName(raw,concept('example',raw)),raw);
  assert.equal(picker.shortName('Creatinine [Mass/volume] in Blood',{coding:[{system:'http://example.org',code:'local'}]}),'Creatinine [Mass/volume] in Blood');
  const sameName='Glucose [Mass/volume] in Blood';
  const labs=picker.shortenSeries([{name:sameName,code:'one',concept:concept('one',sameName)},{name:sameName,code:'two',concept:concept('two',sameName)}]);
  assert.notEqual(labs[0].name,labs[1].name);
});
