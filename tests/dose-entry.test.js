const test = require('node:test');
const assert = require('node:assert/strict');
const dose = require('../assets/dose-entry.js');

test('dose display standardizes aliases without converting the amount or unknown case-sensitive units', () => {
  assert.equal(dose.format({amount:'02.500',unit:'MG',frequency:'QD'}),'2.5 mg once a day');
  assert.equal(dose.format({amount:'.50',unit:'ML',frequency:'b.i.d.'}),'0.5 mL twice a day');
  assert.equal(dose.format({amount:'1000',unit:'micrograms',frequency:'q12h'}),'1000 mcg every 12 hours');
  assert.equal(dose.unit('[IU]/kg'),'[IU]/kg');
  assert.equal(dose.format({amount:'2',unit:'TABLETS',frequency:'QHS'}),'2 tablets at bedtime');
  assert.equal(dose.format({amount:'1',unit:'capsules',frequency:'weekly'}),'1 capsule once a week');
});

test('frequency normalization preserves PRN reasons, intervals and custom schedules', () => {
  assert.equal(dose.frequency('BID PRN'),'twice a day as needed');
  assert.equal(dose.frequency('q6h PRN for wheezing'),'every 6 hours as needed for wheezing');
  assert.equal(dose.frequency('PRN for pain'),'as needed for pain');
  assert.equal(dose.frequency('q12wks'),'every 12 weeks');
  assert.equal(dose.frequency('every other day'),'every 2 days');
  assert.equal(dose.frequency('Monday and Thursday'),'Monday and Thursday');
});

test('parsing retains missing information and complex instructions without guessing from product strength', () => {
  assert.deepEqual(dose.parse('Dose: 1 (unit not supplied) · once a day'),{amount:'1',unit:'',frequency:'once a day',directions:''});
  assert.deepEqual(dose.parse('One tablet daily'),{amount:'1',unit:'tablet',frequency:'once a day',directions:''});
  assert.deepEqual(dose.parse('10mg daily · Route: Oral'),{amount:'10',unit:'mg',frequency:'once a day',directions:'Route: Oral'});
  for (const text of ['49/51mg BID','5 mg to 10 mg daily','5mg → 10mg','Take 1 tablet for 5 days; then take 2 tablets']) {
    assert.equal(dose.parse(text).amount,'');assert.equal(dose.parse(text).directions,text);
  }
  assert.deepEqual(dose.parse('Directions not supplied'),{amount:'',unit:'',frequency:'',directions:''});
});

test('recorded choices are deduplicated actual doses and never medication product strengths or ranges', () => {
  const med={name:'Example medicine 2.5 MG Oral Tablet',segs:[['x',[],null,'Dose: 1 (unit not supplied) · once a day','on']],sourceOrders:[{resource:{dosageInstruction:[
    {doseAndRate:[{doseQuantity:{value:5,unit:'MG',code:'mg'}}]},
    {text:'5 mg BID'}, {doseAndRate:[{doseQuantity:{value:20,unit:'mg',comparator:'<'}}]},
    {doseAndRate:[{doseRange:{low:{value:1,unit:'mg'},high:{value:2,unit:'mg'}}}]}]}}]};
  const before=JSON.stringify(med),choices=dose.optionsFor(med);
  assert.deepEqual(choices,[{value:'5 mg',label:'5 mg',amount:'5',unit:'mg'}]);
  assert.equal(JSON.stringify(med),before);
});

test('saving requires explicit numeric amounts, units and timing while supporting variable schedules', () => {
  for (const amount of ['-1','0','0.0','one','1e2','1/2','5-10']) assert.match(dose.validate({amount,unit:'mg',frequency:'daily',status:'active'}),/number/);
  assert.match(dose.validate({amount:'1',status:'active'}),/unit/);
  assert.match(dose.validate({unit:'mg',status:'active'}),/amount/);
  assert.match(dose.validate({amount:'5',unit:'mg',status:'active'}),/how often/);
  assert.equal(dose.validate({directions:'Take 5 mg on Monday and 2.5 mg on other days.',status:'active'}),'');
  assert.equal(dose.validate({status:'stopped'}),'');
});
