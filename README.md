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
| MedicationRequest | Medication orders grouped under a condition only when `reasonReference` explicitly links them; otherwise kept under Other recorded information |
| Observation | Numeric result histories grouped by code, unit and supplied reference range; qualitative and undated results remain in the information panel |
| Encounter | Hospital and emergency encounters on the timeline; other encounters remain in the visits panel |
| AllergyIntolerance | Allergies with their source label and recorded reaction |
| Immunization | Completed vaccination records |
| Procedure | Recorded procedures and source status |
| DiagnosticReport | Reports in the results panel; reports categorized as imaging can also appear on the timeline |

Medication markers indicate **order dates**, not confirmed use, dispensing, or a treatment start/stop interval. Undated records are retained without inventing a timeline date. Numeric results without supplied reference ranges are not labeled normal. Timeline positions are at month resolution.

Requests are scoped to the selected patient and retrieve all result pages with the SMART client. Failed requests are listed separately. Unknown medication names and missing details are labeled as unavailable, rather than inferred. No clinical medication-condition relationships are generated from drug class.

## Choosing condition timelines

**Main health conditions** is the default display. **Show all recorded conditions** reveals the full set of distinct condition cards. **Choose conditions to display** lets the user select which cards appear in Main health conditions, search the source list, or restore the default selection. These preferences are stored separately for each server/patient in the current browser. They do not change FHIR records or remove anything from the complete Health conditions information panel.

The initial display policy uses a small, explicit SNOMED CT code list and supported ICD-10-CM code families, together with source clinical status and problem-list category. A condition marked inactive/resolved starts in history. Known employment, social-context, and selected dental codes start in Other recorded information. Supported conditions and other ongoing problem-list items start in the main view, including uncommon problem-list conditions. Unknown/unmapped entries remain available through Show all, the chooser, and the information panel. Labels and the word “finding” are not used as exclusion rules.

The SNOMED seed list is documented in `assets/condition-codes.json`, with codes from the [SMART patient-browser R4 catalog](https://github.com/smart-on-fhir/patient-browser/blob/master/public/config/r4.json5) and inspected synthetic sandbox records. It is a configurable display policy, not a comprehensive clinical terminology service or a determination of importance, diagnosis, or record completeness.

Entries are combined only when their full coded concept sets and documented body sites match. Every original Condition resource, source date, status, note, and medication/encounter reference is retained. Conflicting verification statuses are displayed as **Source statuses differ**. If grouped source entries contain an ongoing supported condition, the card stays in the main selection; individual source statuses are available in its history. Different code systems, additional code details, body sites, and uncoded labels are not merged based on a similar name.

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
