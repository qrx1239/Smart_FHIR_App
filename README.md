# Health Through Time

A classroom SMART on FHIR R4 app that displays a patient's medication orders, conditions, results, and visits together. The welcome page uses the supplied Health Through Time logo, title, and statement, with the gradient header and white sign-in card from the reference image.

## Open the app

- [Welcome and patient sign-in](https://qrx1239.github.io/Smart_FHIR_App/)
- [Sample preview](https://qrx1239.github.io/Smart_FHIR_App/?demo=1): the four fictional cases from the supplied prototype. No sign-in or FHIR request is needed for this mode.
- [Health check](https://qrx1239.github.io/Smart_FHIR_App/health.html)

Select **Sign in** to start the existing patient standalone flow against the SMART Health IT R4 sandbox. The OAuth redirect still returns to `index.html`. After patient selection, the timeline uses that patient's retrieved records. It never falls back to fictional sample data when a search fails.

Select **Record availability** above the timeline to see the record counts and unavailable sections. That panel opens automatically if a request fails. Missing or unauthorized records do not establish that a patient has no such history.

### Adding a medication

Medication entry uses the [NLM RxTerms Clinical Table Search Service](https://clinicaltables.nlm.nih.gov/apidoc/rxterms/v3/doc.html) for matching names as you type. Selecting a name loads its available strengths and forms; selecting a strength preserves its associated RxNorm code. Quantity per dose and frequency remain separate, unselected fields. Fractional quantities, custom units/schedules, manual names/strengths, as-needed use, and incomplete instructions are supported. Lookup failures leave manual entry available. The lookup sends only the search text, without SMART tokens, patient identifiers, or cookies. New entries remain patient-reported session data and do not change the original FHIR resources.

## Data behavior

| Record | Display |
| --- | --- |
| Patient | Identity from the selected sandbox patient |
| Condition | Main-condition display with Show all and manual selection; repeated entries with the same code set and body site share one card, with source history retained |
| MedicationRequest | Documented links from `reasonReference` or an unambiguous matching `reasonCode`; existing unlinked medicines may also appear as clearly labeled possible matches |
| Observation | Numeric result histories grouped by code, unit and supplied reference range; qualitative and undated results remain in the information panel |
| Encounter | Hospital and emergency encounters on the timeline; other encounters remain in the visits panel |
| AllergyIntolerance | Allergies with their source label and recorded reaction |
| Immunization | Completed vaccination records |
| Procedure | Recorded procedures and source status |
| DiagnosticReport | Reports in the results panel; reports categorized as imaging can also appear on the timeline |

Medication markers indicate **order dates**, not confirmed use, dispensing, or a treatment start/stop interval. Undated records are retained without inventing a timeline date. Numeric results without supplied reference ranges are not labeled normal. Timeline positions are at month resolution. The initial date window is the same 60-month range as **Last 5 years**; older records remain available with **All time**.

Requests are scoped to the selected patient and retrieve all result pages with the SMART client. Failed requests are listed separately. Unknown medication names and missing details are labeled as unavailable, rather than inferred. Display suggestions are kept separate from source-documented medication-condition relationships; a suggested placement never confirms the indication or current use.

Medication confirmation requires a quantity per dose, its unit (such as tablet or mL), and frequency. Selecting **Yes, taking** opens the dose editor when any required detail is missing; only a complete entry can be saved as **Confirmed**. Incomplete prior confirmations remain labeled **Needs review**. Decimal and fractional amounts (such as `0.5`, `1/2`, or `½` tablet) are supported without inferring a dose from the product strength. **Not sure** stays pending; **Not taking** does not require dose details. Original records remain unchanged.

## Choosing condition timelines

**Common diagnoses** is the default display. It selects a deliberately small, configurable list of familiar ongoing diagnoses (for example, diabetes, high blood pressure, asthma, and arthritis). Source problem-list category alone no longer selects a condition. Acute heart-attack entries, sepsis, history-only entries, BMI findings, employment, dental findings, and unmapped conditions do not create default condition cards. This is a presentation choice, not a clinical importance or prevalence ranking. A condition marked inactive/resolved or in remission starts in history.

**Show all recorded conditions** reveals the full set of distinct condition cards. **Choose conditions to display** lets the user select any source entry, search its original name or code, or restore the default selection. These preferences are stored separately for each server/patient in the current browser. They do not change FHIR records. The Health conditions sidebar is now restricted to coded chronic diagnoses; Show all recorded conditions and the manual chooser retain the complete source list.

Known exact codes have shorter display titles, such as **High blood pressure** and **Hip arthritis (osteoarthritis)**. Trailing terminology tags such as `(disorder)`, `(finding)`, and `(situation)` are omitted from headings. The original wording and original resource for every source entry remain in its details. Additional codes, body sites, staging, and explicit uncertainty/history qualifiers retain the source title (apart from trailing terminology tags) rather than being replaced by a broader nickname.

The starter code list is documented in `assets/condition-codes.json`, based on the [SMART patient-browser R4 catalog](https://github.com/smart-on-fhir/patient-browser/blob/master/public/config/r4.json5) and inspected synthetic sandbox records. Naming references include [MedlinePlus: High Blood Pressure](https://medlineplus.gov/highbloodpressure.html) and [MedlinePlus: Osteoarthritis](https://medlineplus.gov/osteoarthritis.html), and [NHLBI: Coronary Heart Disease](https://www.nhlbi.nih.gov/health/coronary-heart-disease). This is not a comprehensive clinical terminology service or a determination of diagnosis or record completeness. Medication/test links and clinical statuses are not inferred from display names or the amount of data.

Entries are combined only when their full coded concept sets and documented body sites match. Every original Condition resource, source date, status, note, and medication/encounter reference is retained. Conflicting verification statuses are displayed as **Source statuses differ**. If grouped source entries contain an ongoing supported condition, the card stays in the main selection; individual source statuses are available in its history. Different code systems, additional code details, body sites, and uncoded labels are not merged based on a similar name.

## Medicines in condition tables

The first three common condition cards open automatically in patient view so their medicine rows are visible. Source-documented medication links are preserved, including exact, unambiguous `reasonCode` matches. A source indication takes precedence over a display suggestion.

For active orders that supply no indication or condition reference, the app can show **Possible match · review** under an existing common diagnosis. It uses a small reviewed set of generic names in RxNorm-coded medication records (metoprolol, atorvastatin, simvastatin, clopidogrel, low-dose aspirin, mucosal/sublingual nitroglycerin, metformin, and levothyroxine). These rules cover selected blood-pressure, coronary-heart-disease, lipid, type-2-diabetes and hypothyroidism displays, not every treatment or condition. Unrecognized/brand-only entries, excluded routes, and inactive orders are not guessed. These are presentation candidates, not prescribing advice, proof of indication, or a determination of appropriateness. They never create medicine records, diagnoses, directions, or dates.

The original medicine remains in the full medicine list and unassigned records. Each candidate row has its own label and explanation. Removing/restoring a possible match changes only this session's view. Clinical review status and FHIR data stay unchanged. Multiple possible placements refer to the same medicine record, not extra prescriptions. Source references for the rules are embedded in `assets/medication-links.js`, including DailyMed product labels and NHS/MedlinePlus medicine information.

## Choosing tests from a large record

**Choose tests and measurements** now opens a searchable picker instead of a button for every test. Search by source name, code, unit or range; filter by source test category; select individual results with checkboxes. Categories follow [FHIR Observation.category](https://hl7.org/fhir/R4/valueset-observation-category.html): lab tests, vitals/measurements, questionnaires, and other measurements when no recognized category is supplied. The full available list is scrollable without a load-more button. Selected tests stay in a separate area while searching or filtering. Names with different units or reference ranges remain separate series, with those details shown in the picker. **Procedures & studies** appears in the same Test type dropdown and searchable checkbox list, including the recorded procedure/study groups available for the condition and scans. Category counts include selected items so a category stays available when all of its items are selected. The selected category appears first in the selected list; other selected items remain available. Unchecking a procedure or study hides its timeline row, and selecting it restores the row.

Selection adds an existing test's history to that condition timeline immediately and can be reversed. It does not order tests or establish a clinical relationship. Picker search, filters, selections and manual additions are scoped to their patient/condition during the session; they do not alter source resources. Qualitative or undated results remain in the information panel rather than being turned into invented trend lines.

## Diagnosis sharing preview

The Health conditions sidebar and the sharing dialog's **Chronic diagnoses** section use the same curated chronic-disease code policy in `assets/condition-display.js`. Supported SNOMED CT concepts and ICD-10-CM families include selected diabetes, hypertension, coronary disease, heart failure, kidney disease, asthma/COPD, arthritis, thyroid, neurologic and cancer diagnoses. This is a configurable starter list, not an exhaustive chronic-condition terminology service. Unknown or uncoded labels are not promoted by their wording. Acute heart attacks, stroke events, sepsis/infections, dental entries, BMI/risk findings, employment/social/status/history codes, procedures and free-text manual additions are excluded from these lists. Only the sharing section additionally requires every grouped source record to have confirmed verification. Past chronic diagnoses retain their source status and can be shared with a **Past diagnosis** label. The five-year timeline window does not erase older diagnoses.

Show all recorded conditions and the manual timeline chooser retain every source condition and its original code/status/history. Display choices cannot promote an excluded entry into the chronic-diagnosis sidebar or sharing preview. Filtering does not independently verify a diagnosis. The timeline QR remains a labeled prototype illustration; this filters its adjacent preview. The original class summary's separate Patient/Observation Health Link exercise is unchanged.

## Hospital and procedure medication orders

The default medication list, default condition-table rows, review count and shared medication preview exclude orders classified for hospital or procedural care. The filter checks standard FHIR medication-request category codes, linked inpatient/emergency/short-stay encounters, and explicit single-dose acute courses. Community/discharge prescriptions are not excluded solely because they were written during admission. A small RxNorm-label fallback recognizes bivalirudin and alteplase 100 mg injection products, including sandbox records labeled community that would otherwise appear ongoing. The rules and primary label sources are in `assets/medication-display.js`.

There is no blanket IV/injection exclusion: outpatient infusions and home injections remain eligible. When every supplied dosage schedule has an explicit past end, an active source order is kept out of the current list without rewriting its source status. Missing setting/timing does not establish that an order is hospital-only or ongoing. These are presentation rules, not reconciliation or prescribing advice.

Every retained medication order, its original status/resource and display classification stay in the mapped record. Excluded treatments can be opened under **Show treatment and medication history** or explicitly added to a timeline for comparison. They remain excluded from the default shared ongoing-medication preview. A name with both inpatient and community orders enters the active list only when an eligible active community/outpatient/unknown-setting order exists; an active hospital order alone cannot promote an otherwise completed prescription.

## Prototype features

The timeline's review, editing, condition-story, connection-management and sharing interfaces are still classroom prototype features. Reviews and edits are held in memory for the current session; they are not sent to the EHR or care team. Named display views are saved in local browser storage separately for each server/patient; they are not clinical records. The timeline's sharing QR is a labeled illustration, and its expiration controls do not create a real link.

The previous classroom summary and its working SMART Health Link exercise are preserved in **`summary.html`**, reachable through **Original FHIR summary & health link** after sign-in. That exercise uploads an encrypted patient identity and selected observations to its existing public demo server only when **Create health link** is selected. It is separate from the timeline's prototype sharing interface. Neither summary is claimed to be a validated, conformant IPS.

**Sign out** clears this app's browser session and returns to the welcome page. It does not claim to sign out of the remote EHR.

## Files and development

| File | Purpose |
| --- | --- |
| `index.html` | Welcome page, OAuth redirect target, timeline container |
| `launch.html` | Existing patient standalone authorization, with read scopes for displayed resources |
| `assets/app.js`, `assets/app-template.json`, `assets/app.css` | Supplied interactive prototype with its sample cases and integration hooks |
| `assets/fhir-data.js` | FHIR R4 records to display-model conversion |
| `assets/start.js` | Session, data loading, availability reporting, explicit sample mode |
| `assets/logo.png` | Logo extracted without modification from the supplied HTML |
| `summary.html` | Original classroom summary and health-link exercise |
| `health.html`, `.nojekyll` | Existing hosting check and GitHub Pages configuration |
| `launch/launch.html` | Existing alternate class launch exercise, retained |

No build step is required for GitHub Pages. Serve the repository root over HTTP to develop locally, for example `python -m http.server 8765`. The deployed app uses the SMART client from jsDelivr; the prototype rendering runtime and logo are local assets.

Run automated checks with:

```sh
npm ci
npm test
```

Tests cover patient isolation, order-date semantics, missing dates, units and reference ranges, source status, empty/failed record requests, welcome/sample/connected rendering, and information-menu interaction. They use fictional test fixtures and a DOM environment; they do not replace a live browser sign-in check.

## Reference documentation

- [SMART client API and request options](https://docs.smarthealthit.org/client-js/client.html)
- [SMART App Launch](https://hl7.org/fhir/smart-app-launch/app-launch.html)
- [FHIR R4 MedicationRequest](https://hl7.org/fhir/R4/medicationrequest.html)
- [SMART Health IT launcher](https://launch.smarthealthit.org/)
- [GitHub Pages publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

