# Reporting V2 · Tyres & Wheels

## 1. Scope

This is the second diagram in the [visual reporting architecture](reporting-v2.md). It covers the four road tyres, the spare and an overall wheel rims assessment. The inspector can record tyre measurements, describe damage and link evidence. The customer can locate each observation by its number on the diagram or in the printed report.

The diagram is optional. Different packages use different checklist IDs and some vehicles have no spare. Leaving a position blank means unrecorded. The inspector still completes the applicable checklist, including any limitations, and decides the overall result. Measurements do not automatically imply a condition or a safety recommendation.

## 2. Stored contract

Use the existing format 2 report and add an optional `content.tyres` object. An example with one tyre and one rim assessment follows. The referenced photo must also exist in `content.photos`.

```json
{
  "template": "tyres-v1",
  "marks": [
    {
      "part": "front-left",
      "condition": "attention",
      "issues": ["Uneven wear"],
      "treadDepthMm": 3.2,
      "pressurePsi": 31.5,
      "manufactureYear": 2023,
      "note": "Wear concentrated on the inner edge.",
      "photoIds": ["tread-detail"]
    },
    {
      "part": "rims",
      "condition": "repair_needed",
      "issues": ["Rim bent"],
      "note": "Rear-right inner rim.",
      "photoIds": []
    }
  ]
}
```

| Rule | Decision |
| --- | --- |
| Position order | `front-left`, `front-right`, `rear-left`, `rear-right`, `spare`, `rims`. Left and right follow the car facing forward. |
| Condition | Exactly one of `ok`, `attention`, `repair_needed`, `faulty` per recorded mark. Grey means no mark. |
| Problems | Low tread, Uneven wear, Cracked, Puncture repair, Rim bent and Rim scratch. Individual positions can identify rim damage. The rims summary only offers Cracked, Rim bent and Rim scratch. |
| Measurements | Optional finite nonnegative numeric millimetres and PSI on the five tyre positions. Blank is absent. Zero is a real reading. No tyre measurements on the rims summary. |
| Manufacture year | Optional four-digit integer from 1900 through the current UTC year. Each road tyre and the spare has its own year. The rims summary has none. The vehicle year stays independent. |
| Notes and evidence | At most 2,000 characters per note. Up to 100 distinct photo IDs per mark within the existing report limits. A single image may support multiple observations. |
| Identity | One mark per part. Render badges in template order, independently of input order. Never persist display numbers, SVG paths or colours. |

## 3. Editing, storage and recovery

1. Jump to Tyres & Wheels. Select a position by touch, keyboard or name. The bottom sheet edits a local copy. Enter the condition and optional readings, choose problems, add a note and link existing images.
2. Save writes the mark into the form. Cancel discards local changes. Clear removes just that mark, leaving images in the report. The recorded count is independent of checklist progress.
3. Take or attach photos from a recorded row. The queue carries the diagram kind and stable part ID through retries. Reordering and annotation keep photo IDs. Photo deletion removes every link across both diagrams and all findings.
4. Opening the sheet or processing evidence pauses the idle timer. The normal 15-second draft save resumes afterward. A local edit is acknowledged by the server only after a successful versioned save.
5. The existing report service validates references and saves the full document with the expected revision. Preserve diagrams omitted by older clients. Reject a conflicting replacement that removes a still-linked photo. An explicit empty marks array clears that diagram.
6. Publication and correction reuse the existing lease, wallet transaction, customer projection and archive. A correction must retain a readable copy of the previous tyre measurements, notes, images and PDF.

## 4. Rendering and rollout

The template owns geometry, labels, colour choices and part order. The editor and read-only document share selectable SVG regions and the same typed mark definitions. Review, customer and historical views have distinct anchor prefixes. The PDF service uses trusted template shapes and escaped text, embeds evidence through the bounded media loader and prints units with each recorded reading. Omit the entire block when empty. A tyre-only photo belongs with its observation and stays out of the general gallery.

Deploy the updated API before the editor. The previous strict validator cannot accept `content.tyres`. No migration, new endpoint, collection, credential or payment event is needed. A rollback must retain a reader and writer capable of preserving recorded tyre marks. Leave historical fixed-field tyre ratings intact without inventing position-specific measurements.

## 5. Acceptance checks

- Exercise all six targets at phone width. Verify keyboard activation, meaningful labels, number order and a text alternative for every colour.
- Verify decimals, zero, missing values and invalid entries. Reject duplicate parts or chips, invalid photo IDs, unknown templates and tyre readings on rims.
- Save and reload both diagrams together, link a shared photo, remove it and confirm that both references are cleared. Test an older editor replacement and explicit diagram clearing.
- Compare the preview and A4 PDF with the saved readings. Inject markup into notes to check escaping. Confirm prior revisions survive corrections.
- Test a physical phone and live media configuration before field rollout. Emulated input and stubbed uploads cover the software workflow only.

## 6. Implementation record

### Step 1 · Data and compatibility

The API and browser share [the tyre schema](../../backend/src/domain/reporting/report-tyres.ts). Run `backend/scripts/sync-diagrams.sh` from the repository root after editing the backend templates or schema. The two apps build separately, so parity tests compare the checked-in copies. The exterior, tyre and transaction suites passed 41 checks, including a MongoDB round trip and correction archive.

### Step 2 · Server PDF

[The scene builder](../../backend/src/domain/reporting/diagram-template.ts) assigns badge numbers and formats units once for both readers. [The print adapter](../../backend/src/domain/reporting/diagram-html.ts) renders each populated scene with its own legend and evidence list. All seven delivery tests passed, including generation of an A4 PDF with tyre marks and a missing photo.

### Step 3 · Review and customer views

[VehicleDiagram](../../frontend/src/components/reports/VehicleDiagram.tsx) uses the same scene for touch targets and read-only links. [ReportDocument](../../frontend/src/components/reports/ReportDocument.tsx) gives each revision its own link prefix. Exterior panels and tyre positions have separate anchor names so their independent badge sequences cannot collide.

### Step 4 · Inspector workflow

[DiagramEditor](../../frontend/src/components/inspector/DiagramEditor.tsx) keeps temporary sheet inputs outside the report until Save. Both a decimal comma and a decimal point are accepted. The form validates the new collection against the selected template before replacing it. [ReportEvidenceEditor](../../frontend/src/components/inspector/ReportEvidenceEditor.tsx) locates the current row by part ID when each upload completes. Deleting a photo removes references from both diagrams and the checklist. The existing exterior touch and camera regression passed after this change.

### Step 5 · Verification and field checks

A clean export of commit `78e034f` passed all 90 tests in 11 suites, including the isolated MongoDB replica set and Chromium workflows. Both application type checks and the production build passed. Lint on changed TypeScript files, documentation links and whitespace checks also passed. The build still reports the existing large bundle and outdated Browserslist data warnings.

[The browser test](../../backend/src/__tests__/report-editor-browser.test.ts) runs against a built frontend. Build the frontend before running Jest so this suite is discovered. It checks all six SVG targets at 390 × 844, opens the tyre sheet by touch and the rims sheet by keyboard, rejects a negative depth, saves a decimal comma and zero pressure, captures a simulated photo and attaches a PNG. It reloads the draft, follows a review badge, removes a photo shared by the bonnet, a tyre and a checklist entry, cancels a pressure edit and clears the rims mark while retaining the uploaded image.

A separate read-back with PDFKit confirmed that a combined sample report had three A4 pages. The extracted text included the test plate, bonnet, first tyre and sixth rims entry, tread depths of 5.3 and 1.3 mm, pressure of 0 PSI and a rear-right rim note. The number of pages varies with content.

Before field rollout, use a test booking on a physical phone.

1. Open the jump bar, select each wheel with one hand and check the orientation against the vehicle. Confirm that the bottom sheet remains usable with the numeric keyboard open.
2. Photograph a gauge at one position. Attach a rim close-up from the phone gallery. Confirm both upload to the configured media account. Reopen the draft on another device and match each image to its position.
3. Publish the test report. Compare the customer view and downloaded PDF with the gauge reading, numbered badge and photo. Start a correction and verify that the previous PDF and published observations remain accessible until the replacement is published.

### Step 6 · Manufacture year per tyre

In the standard Tyres and wheels checklist, select **Add** or the year in the manufacture year column. The diagram and checklist open the same position editor. Select a condition, enter the four-digit year and save the position. Leave it blank if unreadable. Clearing the year retains pressure, tread depth, notes and photographs. **Clear position** removes the entire mark. The checklist assessment remains independent.

The table uses the stable `section-tires` identifier shared by standard and legacy checklists. Custom packages with different section IDs can always use **Diagrams → Tyres & Wheels**. Both entry points use `content.tyres.marks[].manufactureYear`. The shared scene prints a year even when pressure and tread depth are absent. A year never sets the condition automatically.

Deploy the API first. Older editors can omit the year when resaving an existing position. The server retains the previously stored year by part ID in that case. An explicit `null` clears the value. No data migration or vehicle update is required.

Once a position is recorded, **Take photo** and **Attach photos** appear below its year in the checklist. These buttons and the diagram use the same photo queue and tyre position ID. Photograph the sidewall to document a visible year.

The 390 × 844 Chromium check added a year to the spare from the checklist, captured a simulated photo, revisited the diagram and reloaded the saved checklist. The front-left tyre check exercised a future year, cancel, clear and review. PDFKit read five manufacture years from a three-page A4 sample, including the spare with no tread or pressure reading.

At `8fc9156`, both TypeScript checks, the production frontend build, changed-file lint and all 126 tests in 13 suites passed. The browser tests used simulated devices and storage.
