const test = require('node:test');
const assert = require('node:assert/strict');
const {mapRecord} = require('../assets/fhir-data.js');
const {patient, input, subject, concept} = require('./fixtures.js');
const now = new Date('2026-12-08T12:00:00Z');
const convert = data => mapRecord(patient, data, 'https://example.org/fhir', now);
test('uses sandbox identity and only documented medication-condition links', () => {
  const {patientData: d} = convert(input);
  assert.equal(d.name, 'Class Demo · 66');
  assert.equal(d.conds[0].meds[0].name, 'Example medicine A');
  assert.equal(d.conds.find(c => c.unassigned).meds[0].name, 'Undated example medicine');
  assert.deepEqual(d.reviews, []);
  assert.deepEqual(d.conf, {});
});
test('order date is a point, not an invented treatment interval', () => {
  const d = convert(input).patientData;
  const segment = d.conds[0].meds[0].segs[0];
  assert.deepEqual(segment[1], [2022, 3]);
  assert.deepEqual(segment[2], [2022, 3]);
  assert.match(segment[5].n, /does not establish/);
});
test('undated medications stay visible without fabricated timeline dates', () => {
  const d = convert(input);
  assert.deepEqual(d.patientData.conds.find(c => c.unassigned).meds[0].segs, []);
  assert(d.warnings.some(x => x.includes('rx-undated')));
});
test('rejects records for another patient and erroneous/refuted conditions', () => {
  const d = convert({Condition: [...input.Condition,
    {...input.Condition[0], id:'wrong-patient', subject:{reference:'Patient/another'}},
    {...input.Condition[0], id:'refuted', verificationStatus:{coding:[{code:'refuted'}]}}
  ]});
  assert.deepEqual(d.patientData.conds.filter(c => !c.unassigned).map(c => c.key), ['condition-diabetes']);
});
test('does not combine different result units or manufacture reference ranges', () => {
  const d = convert({Observation:[...input.Observation,
    {...input.Observation[0], id:'different-unit', valueQuantity:{value:6,unit:'mmol/L'}},
    {...input.Observation[0], id:'with-range', referenceRange:[{high:{value:100,unit:'mg/dL'}}]}
  ]}).patientData;
  assert.equal(d.labs.length,3);
  assert.equal(d.labs[0].vals.length,2);
  assert.equal(d.labs[0].hi,undefined);
  assert.equal(d.labs[0].ref,'Not supplied');
  assert.equal(d.dated.tests[0].result,'Negative');
});
test('does not convert outpatient visits into emergency/urgent care events', () => {
  const d = convert(input).patientData;
  assert.equal(d.acute.length,1);
  assert.equal(d.acute[0].type,'er');
  assert.equal(d.otherVisits[0].name,'Example office visit');
});
test('retains record sources for allergies, completed vaccinations and procedures', () => {
  const d = convert(input);
  assert.equal(d.allergies[0].src,'fhir');
  assert.equal(d.allergies[0].reaction,'Rash');
  assert.equal(d.patientData.dated.vax[0].name,'Example vaccine');
  assert.equal(d.patientData.dated.procs[0].name,'Example procedure');
});
test('empty records remain empty, with no sample patients or invented history', () => {
  const d = convert({});
  assert.equal(d.patientData.conds.length,1);
  assert.equal(d.patientData.labs.length,0);
  assert.equal(d.patientData.acute.length,0);
  assert.equal(d.patientData.conds[0].meds.length,0);
  assert.equal(d.maxMonth,2026*12+11);
});
test('excludes medication proposals, do-not-perform orders and erroneous results', () => {
  const d = convert({MedicationRequest: [
    {...input.MedicationRequest[0], intent:'proposal'},
    {...input.MedicationRequest[0], doNotPerform:true}
  ], Observation:[{...input.Observation[0],status:'entered-in-error'}]}).patientData;
  assert.equal(d.conds[0].meds.length,0);
  assert.equal(d.labs.length,0);
});
