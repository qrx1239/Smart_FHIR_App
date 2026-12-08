/* Convert authorized FHIR R4 records to the timeline's display model.
 * No clinical relationships, medication use, or missing dates are inferred.
 * https://hl7.org/fhir/R4/medicationrequest.html
 */
(function (root) {
  'use strict';
  const label = (c, fallback = 'Not recorded') => c?.text || c?.coding?.find(x => x.display)?.display || c?.coding?.[0]?.code || fallback;
  const code = c => c?.coding?.map(x => x.code).filter(Boolean).join(', ') || '';
  const date = value => {
    const m = typeof value === 'string' && value.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?/);
    if (!m || +m[2] < 1 || +m[2] > 12) return null;
    return [+m[1], +m[2]];
  };
  const month = d => d[0] * 12 + d[1] - 1;
  const status = c => c?.coding?.[0]?.code || '';
  const refId = ref => (ref || '').split('/').filter(Boolean).slice(-1)[0];
  function dosageText(d) {
    // Preserve a supplied SIG; structured fields fill in when no SIG is present.
    if (d.text?.trim()) return d.text.trim();
    const quantity = q => Number.isFinite(q?.value)
      ? [q.comparator, q.value, q.unit || q.code || '(unit not supplied)'].filter(x => x != null && x !== '').join(' ')
      : '';
    const doses = (d.doseAndRate || []).map(x => x.doseQuantity ? quantity(x.doseQuantity)
      : x.doseRange ? [quantity(x.doseRange.low), quantity(x.doseRange.high)].filter(Boolean).join(' to ') : '').filter(Boolean);
    const repeat = d.timing?.repeat || {};
    let timing = label(d.timing?.code, '');
    const units = {s:'second',min:'minute',h:'hour',d:'day',wk:'week',mo:'month',a:'year'};
    if (!timing && Number.isFinite(repeat.frequency) && repeat.frequency > 0
        && Number.isFinite(repeat.period) && repeat.period > 0 && units[repeat.periodUnit]) {
      const frequency = repeat.frequencyMax && repeat.frequencyMax !== repeat.frequency
        ? repeat.frequency + '–' + repeat.frequencyMax : String(repeat.frequency);
      const period = repeat.periodMax && repeat.periodMax !== repeat.period
        ? repeat.period + '–' + repeat.periodMax : String(repeat.period);
      const once = frequency === '1', twice = frequency === '2', single = period === '1';
      const unit = units[repeat.periodUnit] + (single ? '' : 's');
      timing = (once ? 'once' : twice ? 'twice' : frequency + ' times') + (single ? ' a ' + unit : ' every ' + period + ' ' + unit);
    }
    const days = {mon:'Monday',tue:'Tuesday',wed:'Wednesday',thu:'Thursday',fri:'Friday',sat:'Saturday',sun:'Sunday'};
    const onDays = repeat.dayOfWeek?.length ? 'on ' + repeat.dayOfWeek.map(x => days[x] || x).join(', ') : '';
    const atTimes = repeat.timeOfDay?.length ? 'at ' + repeat.timeOfDay.join(', ') : '';
    const asNeeded = d.asNeededCodeableConcept ? 'as needed for ' + label(d.asNeededCodeableConcept)
      : d.asNeededBoolean === true ? 'as needed' : '';
    const route = label(d.route, '');
    const extra = (d.additionalInstruction || []).map(x => label(x, '')).filter(Boolean);
    return [doses.length ? 'Dose: ' + doses.join('; ') : '', timing, onDays, atTimes, asNeeded,
      route ? 'Route: ' + route : '', d.patientInstruction, ...extra].filter(Boolean).join(' · ');
  }
  function patientName(p) {
    const n = p.name?.find(n => n.use === 'official') || p.name?.[0];
    return n?.text || [n?.given?.join(' '), n?.family].filter(Boolean).join(' ') || 'Sandbox patient';
  }
  function patientAge(p, today) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.birthDate || '')) return 'not recorded';
    const [y, m, d] = p.birthDate.split('-').map(Number);
    const age = today.getFullYear() - y - Number(today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d));
    return age >= 0 ? String(age) : 'not recorded';
  }
  function belongs(resource, patientId) {
    const ref = resource.subject?.reference || resource.patient?.reference;
    if (ref) return refId(ref) === patientId;
    return false;
  }
  function mapRecord(patient, input, serverUrl, now = new Date()) {
    const counts = {}, dates = [], warnings = [];
    const lists = {};
    for (const [type, result] of Object.entries(input)) {
      lists[type] = (result || []).filter(r => belongs(r, patient.id));
      counts[type] = lists[type].length;
    }
    const current = now.getFullYear() * 12 + now.getMonth();
    const remember = s => { const d = date(s); if (d) dates.push(month(d)); return d; };
    const unavailable = (type, r) => warnings.push(type + '/' + (r.id || '(no id)') + ': no usable date; available in the information panel.');
    const conditions = [], condIndex = new Map(), presc = {};
    for (const r of lists.Condition || []) {
      const verification = status(r.verificationStatus);
      if (['entered-in-error', 'refuted'].includes(verification)) continue;
      const at = remember(r.recordedDate);
      const key = 'condition-' + (r.id || conditions.length);
      const clinical = status(r.clinicalStatus) || 'not specified';
      const from = 'Condition/' + (r.id || 'unknown');
      const c = {key, name: label(r.code, 'Unnamed condition'), code: code(r.code), flags: [], who: r.recorder?.display || 'Not recorded',
        status: {v: ['confirmed','provisional','unconfirmed','differential'].includes(verification) ? (verification === 'differential' ? 'provisional' : verification) : 'unknown', from, by: r.recorder?.display || 'Recorder not supplied', date: r.recordedDate || 'Date not supplied'},
        summary: 'Source status: ' + clinical + (r.recordedDate ? ' · Recorded ' + r.recordedDate : ' · Recorded date not supplied'),
        plain: 'Record status: ' + clinical + (r.recordedDate ? ' · Recorded ' + r.recordedDate : ' · Recorded date not supplied'),
        onset: r.onsetDateTime || r.onsetPeriod?.start || r.onsetString || 'Not recorded',
        docLabs: [], dx: at ? [[at, code(r.code), 'Condition recorded in the sandbox', 'prob', true]] : [], img: [], meds: [], stable: []};
      conditions.push(c); if (r.id) condIndex.set(r.id, c);
      if (!at) unavailable('Condition', r);
    }
    const other = {key: 'ua', name: 'Other recorded information', code: '', summary: 'No condition link supplied by the source', plain: 'These records are not linked to a particular health condition.',
      flags: [], who: '', status: {v: 'none'}, onset: '', docLabs: [], unassigned: true, dx: [], img: [], meds: [], stable: []};
    const explicitConditions = refs => (refs || []).map(r => condIndex.get(refId(r.reference))).filter(Boolean);
    const medications = new Map();
    const medicationResources = input.Medication || [];
    for (const r of lists.MedicationRequest || []) {
      if (r.status === 'entered-in-error' || r.doNotPerform || !['order', 'original-order', 'reflex-order', 'filler-order', 'instance-order'].includes(r.intent || 'order')) continue;
      const contained = (r.contained || []).find(x => '#' + x.id === r.medicationReference?.reference);
      const referenced = medicationResources.find(x => x.id === refId(r.medicationReference?.reference));
      const name = label(r.medicationCodeableConcept || contained?.code || referenced?.code, r.medicationReference?.display || 'Medication name not supplied');
      const instructions = (r.dosageInstruction || []).map(dosageText).filter(Boolean).join('; ') || 'Directions not supplied';
      const at = remember(r.authoredOn);
      const details = {t: name + ' · medication order', c: '#067647',
        l: [['Source', 'MedicationRequest/' + (r.id || 'unknown')], ['Order status', r.status || 'unknown'], ['Order date', r.authoredOn || 'Not supplied'], ['Directions', instructions]],
        n: 'An order date does not establish when the medicine was taken, dispensed, started, or stopped. Current use has not been confirmed.'};
      const segment = at ? ['order-' + (r.id || medications.size), at, at, instructions, 'on', details] : null;
      const active = r.status === 'active';
      let med = medications.get(name);
      if (!med) {
        med = {name, active, sub: instructions + ' · ' + (r.status || 'unknown') + ' order', why: (r.reasonCode || []).map(x => label(x)).join('; ') || 'Indication not supplied',
          recordText: instructions + ' · ' + (r.status || 'unknown') + ' order · use unconfirmed', rel: 'unk', relWhy: 'The source did not supply a link to a condition.', segs: [], marks: [], conditionKeys: new Set()};
        medications.set(name, med);
      }
      med.active ||= active;
      if (active) {
        med.sub = instructions + ' · active order';
        med.recordText = instructions + ' · active order · use unconfirmed';
      }
      if (segment) med.segs.push(segment); else unavailable('MedicationRequest', r);
      const linked = explicitConditions(r.reasonReference);
      for (const c of linked) med.conditionKeys.add(c.key);
      presc[name] = r.requester?.display || presc[name] || 'Prescriber not supplied';
    }
    for (const med of medications.values()) {
      med.segs.sort((a, b) => month(a[1]) - month(b[1]));
      if (med.active) med.recordText = med.recordText.replace(/ · [^·]+ order ·/, ' · active order ·');
      const linked = conditions.filter(c => med.conditionKeys.has(c.key));
      if (linked.length) {
        med.rel = 'doc'; med.relWhy = 'MedicationRequest.reasonReference links this order to the condition.';
        linked[0].meds.push(med);
        for (const c of linked.slice(1)) c.meds.push({name: med.name, ref: true, rel: 'doc', relWhy: med.relWhy});
      } else other.meds.push(med);
      delete med.conditionKeys;
    }
    const labs = [], labMap = new Map(), dated = {tests: [], vax: [], procs: []};
    const displayRow = (r, name, at, result = '', report = '') => ({id: r.resourceType + '/' + r.id, name, date: at || '', result, report, kind: r.resourceType});
    for (const r of lists.Observation || []) {
      if (['entered-in-error', 'cancelled'].includes(r.status)) continue;
      const when = r.effectiveDateTime || r.effectivePeriod?.start || r.issued;
      const at = remember(when);
      const hasOwnValue = Object.keys(r).some(k => k.startsWith('value'));
      const components = r.component?.length ? (hasOwnValue ? [r, ...r.component] : r.component) : [r];
      for (const c of components) {
        const name = label(c.code || r.code, 'Unnamed result');
        const q = c.valueQuantity;
        if (!at || !Number.isFinite(q?.value) || q.comparator) {
          const value = q ? [q.comparator, q.value, q.unit || q.code].filter(x => x != null).join(' ') : c.valueString || label(c.valueCodeableConcept, typeof c.valueBoolean === 'boolean' ? String(c.valueBoolean) : 'Result not supplied');
          dated.tests.push(displayRow(r, name, when, value));
          continue;
        }
        const range = c.referenceRange?.[0] || r.referenceRange?.[0] || {};
        const unit = q.unit || q.code || '';
        const lo = Number.isFinite(range.low?.value) && (!range.low.unit || range.low.unit === unit) ? range.low.value : undefined;
        const hi = Number.isFinite(range.high?.value) && (!range.high.unit || range.high.unit === unit) ? range.high.value : undefined;
        const signature = JSON.stringify([(c.code || r.code)?.coding || name, unit, lo, hi, range.text]);
        let lab = labMap.get(signature);
        if (!lab) {
          lab = {key: 'result-' + labs.length, name, unit, lo, hi,
            ref: range.text || [lo != null ? '≥ ' + lo : '', hi != null ? '≤ ' + hi : ''].filter(Boolean).join('; ') || 'Not supplied', vals: []};
          labMap.set(signature, lab); labs.push(lab);
        }
        lab.vals.push([at[0], at[1], q.value]);
      }
    }
    for (const l of labs) l.vals.sort((a, b) => month(a) - month(b));
    for (const r of lists.DiagnosticReport || []) {
      if (['entered-in-error','cancelled'].includes(r.status)) continue;
      const when = r.effectiveDateTime || r.effectivePeriod?.start || r.issued;
      const at = remember(when), name = label(r.code, 'Diagnostic report');
      // Do not assume every DiagnosticReport is imaging or turn narrative into numeric results.
      dated.tests.push(displayRow(r, name, when, '', r.conclusion || 'Narrative result not supplied'));
      if (at && (r.category || []).some(x => x.coding?.some(c => ['RAD','imaging'].includes(c.code)))) other.img.push(['report-' + r.id, at, name, r.conclusion || 'Narrative not supplied', r.conclusion || 'Narrative not supplied']);
    }
    const acute = [], otherVisits = [];
    for (const r of lists.Encounter || []) {
      if (r.status === 'entered-in-error') continue;
      const when = r.period?.start, at = remember(when);
      const cls = r.class?.code || '', type = ['IMP','ACUTE','NONAC'].includes(cls) ? 'hosp' : cls === 'EMER' ? 'er' : null;
      const name = (r.reasonCode || []).map(x => label(x)).join('; ') || (r.type || []).map(x => label(x)).join('; ') || 'Encounter';
      const period = [r.period?.start, r.period?.end].filter(Boolean).join(' to ');
      if (!at || !type) { otherVisits.push(displayRow(r, name, when, cls || 'Encounter class not supplied', period)); continue; }
      const rel = {};
      for (const c of explicitConditions((r.diagnosis || []).map(d => d.condition))) rel[c.key] = ['doc', 'Encounter.diagnosis links to this condition.'];
      acute.push({id: 'encounter-' + r.id, type, at, name, code: code(r.type?.[0]), stay: period || 'Not recorded', more: 'Source: Encounter/' + r.id + ' · Status: ' + r.status, rel});
    }
    const allergies = (lists.AllergyIntolerance || []).filter(r => status(r.verificationStatus) !== 'entered-in-error').map(r => ({id: r.id, name: label(r.code, 'Unnamed allergy'),
      reaction: (r.reaction || []).flatMap(x => x.manifestation || []).map(x => label(x)).join('; '), kind: r.type === 'intolerance' ? 'Intolerance' : 'Allergy',
      src: 'fhir', by: r.recorder?.display || 'Sandbox record', when: r.recordedDate || 'Date not supplied'}));
    for (const r of lists.Immunization || []) {
      if (r.status !== 'completed') continue;
      const when = r.occurrenceDateTime || r.occurrenceString;
      remember(when); dated.vax.push(displayRow(r, label(r.vaccineCode, 'Vaccine'), when, 'Recorded as completed'));
    }
    for (const r of lists.Procedure || []) {
      if (['entered-in-error','not-done'].includes(r.status)) continue;
      const when = r.performedDateTime || r.performedPeriod?.start || r.performedString;
      remember(when); dated.procs.push(displayRow(r, label(r.code, 'Procedure'), when, r.status || 'Status not supplied', label(r.outcome, '')));
    }
    const minMonth = dates.length ? Math.min(...dates) : current - 59;
    const maxMonth = dates.length ? Math.max(current, ...dates) : current;
    const rel = {}, labsBy = {};
    conditions.push(other);
    for (const c of conditions) { rel[c.key] = []; labsBy[c.key] = []; }
    labsBy.ua = labs.slice(0, 3).map(x => x.key);
    const patientData = {name: patientName(patient) + ' · ' + patientAge(patient, now), label: patientName(patient), since: Math.floor(minMonth / 12),
      chips: ['', '', dates.length ? 'Records back to ' + Math.floor(minMonth / 12) : 'No dated records returned'],
      conds: conditions, labs, labsBy, rel, acute, dated, otherVisits, reviews: [], reports: [], views: [], conf: {}, presc,
      q2: {meds: Array.from(medications.keys()).slice(0, 3), labs: labs.slice(0, 3).map(x => x.key), from: minMonth}};
    return {patientData, allergies, minMonth, maxMonth, counts, warnings, storageId: encodeURIComponent(serverUrl + '|' + patient.id)};
  }
  const api = {mapRecord, belongs, date, patientName, dosageText};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HTT_FHIR = api;
})(typeof window === 'undefined' ? globalThis : window);
