# Health Through Time

A classroom SMART on FHIR R4 app that displays a patient's medication orders, conditions, results, and visits together. The welcome page uses the supplied Health Through Time logo, title, and statement, with the gradient header and white sign-in card from the reference image.

## Open the app

- [Welcome and patient sign-in](https://qrx1239.github.io/Smart_FHIR_App/)
- [Sample preview](https://qrx1239.github.io/Smart_FHIR_App/?demo=1): the four fictional cases from the supplied prototype. No sign-in or FHIR request is needed for this mode.
- [Health check](https://qrx1239.github.io/Smart_FHIR_App/health.html)

Select **Sign in** to start the existing patient standalone flow against the SMART Health IT R4 sandbox. The OAuth redirect still returns to `index.html`. After patient selection, the timeline uses that patient's retrieved records. It never falls back to fictional sample data when a search fails.

Select **Record availability** above the timeline to see the record counts and unavailable sections. That panel opens automatically if a request fails. Missing or unauthorized records do not establish that a patient has no such history.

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

## Choosing condition timelines

**Common diagnoses** is the default display. It selects a deliberately small, configurable list of familiar ongoing diagnoses (for example, diabetes, high blood pressure, asthma, and arthritis). Source problem-list category alone no longer selects a condition. Acute heart-attack entries, sepsis, history-only entries, BMI findings, employment, dental findings, and unmapped conditions do not create default condition cards. This is a presentation choice, not a clinical importance or prevalence ranking. A condition marked inactive/resolved or in remission starts in history.

**Show all recorded conditions** reveals the full set of distinct condition cards. **Choose conditions to display** lets the user select any source entry, search its original name or code, or restore the default selection. These preferences are stored separately for each server/patient in the current browser. They do not change FHIR records or remove anything from the complete Health conditions information panel.

Known exact codes have shorter display titles, such as **High blood pressure** and **Hip arthritis (osteoarthritis)**. Trailing terminology tags such as `(disorder)`, `(finding)`, and `(situation)` are omitted from headings. The original wording and original resource for every source entry remain in its details. Additional codes, body sites, staging, and explicit uncertainty/history qualifiers retain the source title (apart from trailing terminology tags) rather than being replaced by a broader nickname.

The starter code list is documented in `assets/condition-codes.json`, based on the [SMART patient-browser R4 catalog](https://github.com/smart-on-fhir/patient-browser/blob/master/public/config/r4.json5) and inspected synthetic sandbox records. Naming references include [MedlinePlus: High Blood Pressure](https://medlineplus.gov/highbloodpressure.html) and [MedlinePlus: Osteoarthritis](https://medlineplus.gov/osteoarthritis.html), and [NHLBI: Coronary Heart Disease](https://www.nhlbi.nih.gov/health/coronary-heart-disease). This is not a comprehensive clinical terminology service or a determination of diagnosis or record completeness. Medication/test links and clinical statuses are not inferred from display names or the amount of data.

Entries are combined only when their full coded concept sets and documented body sites match. Every original Condition resource, source date, status, note, and medication/encounter reference is retained. Conflicting verification statuses are displayed as **Source statuses differ**. If grouped source entries contain an ongoing supported condition, the card stays in the main selection; individual source statuses are available in its history. Different code systems, additional code details, body sites, and uncoded labels are not merged based on a similar name.

## Medicines in condition tables

The first three common condition cards open automatically in patient view so their medicine rows are visible. Source-documented medication links are preserved, including exact, unambiguous `reasonCode` matches. A source indication takes precedence over a display suggestion.

For active orders that supply no indication or condition reference, the app can show **Possible match · review** under an existing common diagnosis. It uses a small reviewed set of generic names in RxNorm-coded medication records (metoprolol, atorvastatin, simvastatin, clopidogrel, low-dose aspirin, mucosal/sublingual nitroglycerin, metformin, and levothyroxine). These rules cover selected blood-pressure, coronary-heart-disease, lipid, type-2-diabetes and hypothyroidism displays, not every treatment or condition. Unrecognized/brand-only entries, excluded routes, and inactive orders are not guessed. These are presentation candidates, not prescribing advice, proof of indication, or a determination of appropriateness. They never create medicine records, diagnoses, directions, or dates.

The original medicine remains in the full medicine list and unassigned records. Each candidate row has its own label and explanation. Removing/restoring a possible match changes only this session's view. Clinical review status and FHIR data stay unchanged. Multiple possible placements refer to the same medicine record, not extra prescriptions. Source references for the rules are embedded in `assets/medication-links.js`, including DailyMed product labels and NHS/MedlinePlus medicine information.

## Choosing tests from a large record

**Choose what to show** now opens a searchable picker instead of a button for every test. Search by source name, code, unit or range; filter by source test category; select individual results with checkboxes. Categories follow [FHIR Observation.category](https://hl7.org/fhir/R4/valueset-observation-category.html): lab tests, vitals/measurements, questionnaires, and other measurements when no recognized category is supplied. The picker displays 10 available series initially and offers **Show 10 more tests**. Selected tests stay in a separate area while searching or filtering. Names with different units or reference ranges remain separate series, with those details shown in the picker. Scans retain their existing controls.

Selection adds an existing test's history to that condition timeline immediately and can be reversed. It does not order tests or establish a clinical relationship. Picker search, filters, selections and manual additions are scoped to their patient/condition during the session; they do not alter source resources. Qualitative or undated results remain in the information panel rather than being turned into invented trend lines.

## Diagnosis sharing preview

The sharing dialog's **Diagnoses** section has a separate, strict filter. It includes source-confirmed coded medical diagnoses from a curated SNOMED CT set or supported ICD-10-CM disease/injury codes. It excludes procedures, general findings such as BMI, employment/social/status/history entries, selected dental context entries, provisional/unconfirmed/mixed-status records, unknown codes, and unverified manual additions. Known confirmed past diagnoses can still be included and are labeled **Past diagnosis** when every grouped source record is inactive, resolved, or in remission. The five-year timeline view does not remove older diagnoses from the sharing preview. Timeline display choices cannot promote an excluded finding into a shared diagnosis.

The full source list remains available in Health conditions. This is a conservative starter terminology policy, not an exhaustive terminology service or an independent clinical verification. The medication section and other optional share categories keep their own controls. The timeline QR remains a labeled prototype illustration; this change filters its adjacent share preview. The original class summary's separate Patient/Observation Health Link exercise is unchanged.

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
