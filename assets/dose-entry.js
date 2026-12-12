(function (root) {
  'use strict';
  // These are display/input aliases, not conversions or a dosing reference.
  // Source FHIR quantities and their case-sensitive codes remain untouched.
  const units = [
    ['mg', 'milligrams', ['milligram', 'milligrams']],
    ['mcg', 'micrograms', ['ug', 'µg', 'μg', 'microgram', 'micrograms']],
    ['g', 'grams', ['gram', 'grams']], ['mL', 'milliliters', ['milliliter', 'milliliters']],
    ['L', 'liters', ['liter', 'liters']], ['units', 'units', ['unit', 'u']],
    ['mEq', 'milliequivalents', ['milliequivalent', 'milliequivalents']],
    ['mmol', 'millimoles', ['millimole', 'millimoles']],
    ['tablet', 'tablets', ['tablets', 'tab', 'tabs']],
    ['capsule', 'capsules', ['capsules', 'cap', 'caps']],
    ['puff', 'puffs', ['puffs']], ['drop', 'drops', ['drops']],
    ['spray', 'sprays', ['sprays']], ['patch', 'patches', ['patches']],
    ['packet', 'packets', ['packets']], ['application', 'applications', ['applications']],
    ['suppository', 'suppositories', ['suppositories']],
    ['mg/kg', 'milligrams per kilogram', []], ['mcg/kg', 'micrograms per kilogram', []],
    ['mg/m²', 'milligrams per square meter', ['mg/m2', 'mg/m^2']]
  ];
  const aliases = new Map();
  for (const [value, , other] of units) for (const alias of [value, ...other]) aliases.set(alias.toLowerCase(), value);
  const clean = value => String(value ?? '').trim().replace(/\s+/g, ' ');
  function unit(value) {
    const text = clean(value).replace(/\s*\/\s*/g, '/');
    return aliases.get(text.toLowerCase()) || text;
  }
  function amount(value) {
    let text = clean(value);
    const fractions = {'½':'1/2','¼':'1/4','¾':'3/4','⅛':'1/8','⅜':'3/8','⅝':'5/8','⅞':'7/8'};
    text = text.replace(/[½¼¾⅛⅜⅝⅞]/g, x => ' ' + fractions[x]).trim();
    const fraction = text.match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/);
    if (fraction) {
      const denominator = Number(fraction[3]);
      if (!Number.isSafeInteger(denominator) || denominator <= 0 || !Number.isSafeInteger(Number(fraction[2])) || !Number.isSafeInteger(Number(fraction[1] || 0))) return text;
      let remainder = denominator;
      while (remainder % 2 === 0) remainder /= 2;
      while (remainder % 5 === 0) remainder /= 5;
      // Keep nonterminating fractions exact instead of rounding the dose.
      if (remainder !== 1) return (fraction[1] ? Number(fraction[1]) + ' ' : '') + Number(fraction[2]) + '/' + denominator;
      text = String(Number(fraction[1] || 0) + Number(fraction[2]) / denominator);
    }
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return text;
    text = text.replace(/^\./, '0.').replace(/^0+(?=\d)/, '');
    return text.includes('.') ? text.replace(/0+$/, '').replace(/\.$/, '') : text;
  }
  function numericAmount(value) {
    const text = amount(value), fraction = text.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
    if (fraction) return Number.isSafeInteger(Number(fraction[3])) && Number(fraction[3]) > 0 && Number.isSafeInteger(Number(fraction[2])) && Number.isSafeInteger(Number(fraction[1] || 0)) ? Number(fraction[1] || 0) + Number(fraction[2]) / Number(fraction[3]) : NaN;
    return /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(text) ? Number(text) : NaN;
  }
  const schedules = [
    ['once a day', ['daily', 'qd', 'q.d.', 'once daily', 'every day', 'q24h', 'every 24 hours']],
    ['twice a day', ['bid', 'b.i.d.', 'twice daily', '2 times a day']],
    ['three times a day', ['tid', 't.i.d.', '3 times a day', 'three times daily', '3 times daily']],
    ['four times a day', ['qid', 'q.i.d.', '4 times a day', 'four times daily', '4 times daily']],
    ['every morning', ['qam', 'q.a.m.', 'in the morning']],
    ['every evening', ['qpm', 'q.p.m.', 'in the evening']],
    ['at bedtime', ['qhs', 'q.h.s.', 'nightly', 'every night']],
    ['once a week', ['weekly', 'qwk', 'once weekly']],
    ['every 2 days', ['qod', 'q.o.d.', 'every other day']],
    ['every 2 weeks', ['every other week']], ['as needed', ['prn', 'p.r.n.', 'take as needed']]
  ];
  const scheduleAliases = new Map();
  for (const [value, other] of schedules) for (const alias of [value, ...other]) scheduleAliases.set(alias, value);
  function frequency(value) {
    const text = clean(value), rawKey = text.toLowerCase(), key = rawKey.replace(/\.$/, '');
    if (scheduleAliases.has(rawKey)) return scheduleAliases.get(rawKey);
    if (scheduleAliases.has(key)) return scheduleAliases.get(key);
    const needed = text.match(/^(?:prn|p\.r\.n\.|as needed)(\s+for\s+.+)?$/i);
    if (needed) return 'as needed' + (needed[1] || '');
    // Preserve combinations such as BID PRN without losing the PRN qualifier.
    const prn = key.match(/^(.*?)\s+(?:prn|p\.r\.n\.|as needed)(\s+for\s+.+)?$/);
    if (prn) return frequency(prn[1]) + ' as needed' + (prn[2] || '');
    const interval = key.match(/^(?:q\s*|every\s+)(\d+)\s*(h|hr|hrs|hours?|d|days?|wk|wks|weeks?|mo|months?)$/);
    if (interval) {
      const n = amount(interval[1]), type = /^(h|hr|hour)/.test(interval[2]) ? 'hour' : /^(d|day)/.test(interval[2]) ? 'day' : /^(wk|week)/.test(interval[2]) ? 'week' : 'month';
      return 'every ' + n + ' ' + type + (n === '1' ? '' : 's');
    }
    // Custom schedules are retained, rather than interpreted as a standard one.
    return text;
  }
  const frequencyOptions = ['once a day', 'twice a day', 'three times a day', 'four times a day',
    'every 4 hours', 'every 6 hours', 'every 8 hours', 'every 12 hours', 'every morning', 'every evening',
    'at bedtime', 'once a week', 'every 2 weeks', 'every 4 weeks', 'as needed'];
  const blank = () => ({amount: '', unit: '', frequency: '', directions: ''});
  function parse(value) {
    const original = clean(value), result = blank();
    let text = original.replace(/\b(tablet|capsule|puff|drop|spray|patch|packet|application|unit|scoop|lozenge)\(s\)/gi,'$1').replace(/\s*·\s*(?:active|completed|stopped|unknown|cancelled|on-hold|draft) order.*$/i, '');
    if (!text || /^(?:directions not supplied|dose not given|dose not supplied)$/i.test(text)) return result;
    if (/→|;|\b(?:then|taper|to)\b/i.test(text)) return {...result, directions: original};
    // Only explicit count-unit fractions are parsed from a source SIG. In
    // particular, never read a combination strength such as 49/51 mg as a fraction.
    const countFraction = text.match(/^(?:take\s+|(?:dose|qty(?:\s+per\s+dose)?|quantity(?:\s+per\s+dose)?)\s*:\s*)?((?:\d+\s+)?\d+\s*\/\s*\d+|\d*\s*[½¼¾⅛⅜⅝⅞])\s*(tablets?|tabs?|capsules?|caps?|puffs?|patch(?:es)?|packets?)\b(.*)$/i);
    if (countFraction) {
      return {...parse('1 ' + countFraction[2] + countFraction[3]),amount:amount(countFraction[1])};
    }
    // Ranges, combination strengths, tapers and sequential schedules cannot be
    // safely reduced to one amount. Keep their entire wording editable.
    if (/\d\s*\/\s*\d/.test(text)) return {...result, directions: original};
    const parts = text.split(/\s*·\s*/), first = parts.shift();
    const match = first.match(/^(?:take\s+|(?:dose|qty(?:\s+per\s+dose)?|quantity(?:\s+per\s+dose)?)\s*:\s*)?(\d+(?:\.\d+)?|\.\d+|one|two|half)\s*(\(unit not supplied\)|[a-zA-Zµμ²/^]+)?\s*(.*)$/i);
    if (match) {
      const number = ({one:'1',two:'2',half:'0.5'})[match[1].toLowerCase()] || match[1];
      const u = /^\(unit not supplied\)$/i.test(match[2] || '') ? '' : unit(match[2]);
      if (u && !units.some(x => x[0] === u)) return {...result, directions: original};
      result.amount = amount(number); result.unit = u;
      if (match[3]) parts.unshift(match[3]);
    } else parts.unshift(first);
    if (parts.length) {
      const candidate = frequency(parts[0]);
      if (frequencyOptions.includes(candidate) || /^every \d+ (?:hours?|days?|weeks?|months?)$/.test(candidate)
          || /^(?:once|twice|three times|four times|every \d+ [a-z]+) (?:a day )?as needed(?: for .+)?$/.test(candidate)
          || /^(?:once|twice|three times|four times) a day as needed(?: for .+)?$/.test(candidate)
          || /^as needed(?: for .+)?$/.test(candidate)) {result.frequency = candidate;parts.shift();if(/^as needed(?: for .+)?$/i.test(parts[0]||'')&&!/\bas needed\b/i.test(result.frequency)){result.frequency+=' '+parts.shift();}}
    }
    result.directions = parts.join(' · ');
    return result;
  }
  function normalize(entry) {
    return {amount:amount(entry.amount), unit:unit(entry.unit), frequency:frequency(entry.frequency), directions:clean(entry.directions)};
  }
  function doseLabel(entry) {
    const e = normalize(entry);
    const plurals = {tablet:'tablets',capsule:'capsules',puff:'puffs',drop:'drops',spray:'sprays',patch:'patches',packet:'packets',application:'applications',suppository:'suppositories'};
    const displayUnit = numericAmount(e.amount) > 1 && plurals[e.unit] ? plurals[e.unit] : e.unit === 'units' && numericAmount(e.amount) === 1 ? 'unit' : e.unit;
    return [e.amount, displayUnit].filter(Boolean).join(' ');
  }
  function format(entry) {
    const e = normalize(entry);
    return [[doseLabel(e), e.frequency].filter(Boolean).join(' '), e.directions].filter(Boolean).join(' · ');
  }
  function validate(entry) {
    const e = normalize(entry);
    if (entry.status === 'stopped') return '';
    if (e.amount && (!Number.isFinite(numericAmount(e.amount)) || numericAmount(e.amount) <= 0)) return 'Enter a quantity greater than zero, using a number or fraction such as 0.5 or 1/2.';
    if (e.amount && !e.unit) return 'Choose or type a unit, such as tablet or mL.';
    if (e.unit && !e.amount) return 'Enter the quantity per dose.';
    if (e.unit && /\d|[<>]/.test(e.unit)) return 'Enter only the unit here, such as mg, mL, or tablets.';
    if (e.unit && /\b(?:unknown|not supplied|not provided|not listed|not sure|missing)\b/i.test(e.unit)) return 'Choose or type a unit, such as tablet or mL.';
    if (entry.status === 'active' && !e.amount) return 'Enter the quantity per dose before confirming this medicine.';
    if (entry.status === 'active' && (!e.frequency || /\b(?:unknown|not supplied|not provided|not listed|not sure|missing)\b/i.test(e.frequency))) return 'Enter how often you take it before confirming this medicine.';
    return '';
  }
  function optionsFor(med) {
    const options = new Map();
    const add = e => {
      e = normalize(e);
      if (!e.amount || !e.unit || validate({...e,frequency:'once a day',status:'active'})) return;
      const label = doseLabel(e);
      if (!options.has(label)) options.set(label, {value:label,label,amount:e.amount,unit:e.unit});
    };
    for (const order of med.sourceOrders || []) for (const d of order.resource.dosageInstruction || []) {
      for (const rate of d.doseAndRate || []) {
        const q = rate.doseQuantity;
        if (q && !q.comparator && q.value != null && (q.unit || q.code)) add({amount:String(q.value),unit:q.unit || q.code});
      }
      if (d.text) add(parse(d.text));
    }
    for (const s of med.segs || []) if (s[4] !== 'gap') add(parse(s[3]));
    // A product's strength (e.g. 2.5 mg per tablet) is not a dose taken.
    return [...options.values()];
  }
  function unitOptionsFor(med) {
    const name=String(med.name || '').toLowerCase();
    const preferred=/\btablets?\b/.test(name)?'tablet':/\bcapsules?\b/.test(name)?'capsule':/\bpatch(?:es)?\b/.test(name)?'patch':/\bspray\b/.test(name)?'spray':'';
    const order=[preferred,'tablet','capsule','mL','puff','drop','spray','patch','packet','application','suppository','units'].filter(Boolean);
    return units.map(([value,label])=>({value,label})).sort((a,b)=>{
      const ai=order.indexOf(a.value),bi=order.indexOf(b.value);
      return (ai<0?order.length:ai)-(bi<0?order.length:bi);
    });
  }
  const api = {unit,amount,frequency,parse,normalize,format,validate,optionsFor,unitOptionsFor,
    units:units.map(([value,label])=>({value,label})),frequencyOptions};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HTT_DOSE_ENTRY = api;
})(typeof window !== 'undefined' ? window : globalThis);
