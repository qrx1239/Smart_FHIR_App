// Entirely fictional records for deterministic classroom app checks.
const patient = {resourceType: 'Patient', id: 'class-demo', name: [{given: ['Class'], family: 'Demo'}], birthDate: '1960-03-15'};
const subject = {reference: 'Patient/class-demo'};
const concept = (text, code = text) => ({text, coding: [{system: 'http://example.org/test-codes', code, display: text}]});
const input = {
  Condition: [{resourceType: 'Condition', id: 'diabetes', subject, code: {text:'Type 2 diabetes',coding:[{system:'http://snomed.info/sct',code:'44054006',display:'Type 2 diabetes'}]}, recordedDate: '2020-02-20', verificationStatus: {coding: [{code: 'confirmed'}]}, clinicalStatus: {coding: [{code: 'active'}]}}],
  MedicationRequest: [
    {resourceType: 'MedicationRequest', id: 'rx-a', subject, intent: 'order', status: 'active', medicationCodeableConcept: concept('Example medicine A'), authoredOn: '2022-03-01', reasonReference: [{reference: 'Condition/diabetes'}], dosageInstruction: [{text: 'One tablet daily'}]},
    {resourceType: 'MedicationRequest', id: 'rx-undated', subject, intent: 'order', status: 'unknown', medicationCodeableConcept: concept('Undated example medicine')}
  ],
  Observation: [
    {resourceType: 'Observation', id: 'result1', subject, status: 'final', code: concept('Example glucose'), effectiveDateTime: '2023-01-05', valueQuantity: {value: 110, unit: 'mg/dL'}},
    {resourceType: 'Observation', id: 'result2', subject, status: 'final', code: concept('Example glucose'), effectiveDateTime: '2024-01-05', valueQuantity: {value: 95, unit: 'mg/dL'}},
    {resourceType: 'Observation', id: 'qualitative', subject, status: 'final', code: concept('Example qualitative test'), valueCodeableConcept: concept('Negative')}
  ],
  AllergyIntolerance: [{resourceType: 'AllergyIntolerance', id: 'allergy1', patient: subject, code: concept('Example allergy'), reaction: [{manifestation: [concept('Rash')]}]}],
  Encounter: [
    {resourceType: 'Encounter', id: 'emergency', subject, status: 'finished', class: {code: 'EMER'}, period: {start: '2023-04-01'}, reasonCode: [concept('Example emergency visit')], diagnosis: [{condition: {reference: 'Condition/diabetes'}}]},
    {resourceType: 'Encounter', id: 'office', subject, status: 'finished', class: {code: 'AMB'}, period: {start: '2024-02-01'}, type: [concept('Example office visit')]}
  ],
  Immunization: [{resourceType: 'Immunization', id: 'vaccine1', patient: subject, status: 'completed', vaccineCode: concept('Example vaccine'), occurrenceDateTime: '2024-05-01'}],
  Procedure: [{resourceType: 'Procedure', id: 'procedure1', subject, status: 'completed', code: concept('Example procedure'), performedDateTime: '2024-05-02'}],
  DiagnosticReport: []
};
module.exports = {patient, input, subject, concept};
