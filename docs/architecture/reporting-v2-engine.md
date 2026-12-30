# Reporting V2 · Engine bay

## 1. Inspector workflow

This is the third diagram in [Reporting V2](reporting-v2.md). The engine bay is an optional schematic. Vehicle layouts vary, and some components may be inaccessible or absent. The inspector identifies the component by name and records the actual location in a note or photo. An empty diagram is omitted from the delivered report. An unmarked component means unrecorded.

1. Jump to **Engine bay**. Tap a labelled shape, use the keyboard, or select the component from the text picker. The radiator marks the front of the vehicle.
2. Choose **OK**, **Attention**, **Repair needed** or **Faulty**. Select any observed issues, describe the fluid, location and visible evidence, and link existing images. For example, record an observed coolant trace at the upper hose joint. Leave an uncertain cause open.
3. Save the component to the working form. Cancel discards the sheet. Clear removes only that component's mark. Use the recorded row to take a photo or attach files.
4. Check the numbered list in review. The diagram has its own recorded count. The inspector still completes the booking checklist, documents limitations and chooses the inspection outcome. A component status never changes checklist progress, priority or the overall result automatically.

## 2. Versioned contract

Format 2 gains an optional `report.content.engine` object. An older fixed-field `engineCondition` remains a general rating. It cannot identify a specific component. The sample below requires a photo with ID `joint-1` in the same report.

```json
{
  "template": "engine-v1",
  "marks": [
    {
      "part": "hoses",
      "condition": "attention",
      "issues": ["Coolant leak", "Cracked hose"],
      "note": "Fresh coolant at the upper radiator hose joint.",
      "photoIds": ["joint-1"]
    }
  ]
}
```

| Order | Stable part ID | Component |
| --- | --- | --- |
| 1 | `engine-block` | Engine block |
| 2 | `cylinder-head` | Cylinder head / valve cover |
| 3 | `radiator` | Radiator |
| 4 | `coolant-reservoir` | Coolant reservoir |
| 5 | `air-filter-box` | Air filter box |
| 6 | `battery` | Battery |
| 7 | `alternator` | Alternator |
| 8 | `ac-compressor` | AC compressor |
| 9 | `belts-pulleys` | Belts & pulleys |
| 10 | `hoses` | Hoses |
| 11 | `exhaust-manifold` | Exhaust manifold |

- Each component has at most one mark. A mark requires one condition from `ok`, `attention`, `repair_needed` and `faulty`. The editor and PDF use the same colours as Tyres & Wheels.
- The eight issue chips are Oil leak, Coolant leak, Noise, Vibration, Smoke, Low level, Dirty and Cracked hose. All are available on each component so inspectors can record what they see at adjacent parts. Record the fluid and any reading with its units in the note. No fluid threshold or automatic diagnosis is implied.
- The optional note is trimmed and limited to 2,000 characters. Issue names and photo IDs must be unique per mark. The report allows up to 100 photos. Reject unknown references, fields, component IDs, conditions and template versions.
- Only the observations and IDs are stored. The template supplies geometry, colours, labels, sort order and sequential numbers for recorded components. Display numbers may change when earlier marks are added. Photo links use stable IDs.

## 3. Integration and recovery

The backend owns the versioned template. Run `backend/scripts/sync-diagrams.sh` after changing it to update the separately built frontend. The shared diagram registry drives editor order, rendering, photo cleanup and compatibility handling. The API and form validate their own inputs. The shared scene supplies the same numbered components to the inspector, customer, revision history and A4 print renderer.

The editor keeps unsaved sheet values local. Opening a sheet, using the camera or processing uploads pauses idle saving. Saving the sheet updates the form. Only a successful versioned server write confirms persistence. The evidence queue resolves the component by diagram kind and part ID after upload. Deleting a photo removes its links from all findings and diagrams. A linked photo appears with its observation and stays out of the general gallery.

An old client omitting the engine key preserves existing marks. A replacement that would orphan a retained photo reference returns a conflict. Sending `marks: []` explicitly clears the engine diagram. Publication and correction reuse the inspection, authorization checks, revision archive and PDF service. No migration, new payment event, endpoint or storage service is needed.

Deploy the API first. Keep a compatible writer and reader during rollback. An older strict validator cannot write reports containing engine data. Keep the original template available for past revisions if a future version changes component identity or geometry.

## 4. Acceptance checks

- Verify all eleven touch targets at phone width, keyboard access, text selection, condition changes, cancellation and clearing.
- Save a leak observation with evidence, reload it, review its numbered link and remove a shared image. Verify original evidence survives clearing a component.
- Validate old-client saves and explicit clears. Reread all three diagrams from MongoDB and check the published copy and archive across a correction.
- Generate a combined A4 PDF. Check numbering, labels, legend, escaped text and photo placement. Verify old and empty reports omit the engine block.
- Before field rollout, repeat on a physical phone with a test booking and the live media configuration. Check actual camera permissions, upload recovery, touch precision and customer access to the prior revision.

## 5. Implementation record

### Step 1 · Contract, persistence and geometry

[The component template](../../backend/src/domain/reporting/engine-template.ts) supplies the eleven silhouettes, label positions and marker centres. [The diagram registry](../../backend/src/domain/reporting/diagram-template.ts) orders the three diagrams and provides their keys for data preservation and cross-reference validation. The [engine validator](../../backend/src/domain/reporting/report-engine.ts) is copied to the frontend by the sync script and runs under each app's installed Zod version. The [contract tests](../../backend/src/__tests__/report-engine.test.ts) check source parity and invalid inputs. The [transaction suite](../../backend/src/__tests__/report-transactions.test.ts) stores one image linked to all three diagrams, clears the correction draft and rereads both the published copy and the archive. All 54 focused checks passed.

### Step 2 · Customer and print delivery

[ReportDocument](../../frontend/src/components/reports/ReportDocument.tsx) and the [server renderer](../../backend/src/domain/reporting/diagram-html.ts) show a location disclaimer alongside the schematic. A component photo appears with the numbered observation. Each online revision has its own anchor prefix. All eight document checks passed, including a generated engine PDF, escaped labels and notes, reverse input order and missing media.

### Step 3 · Touch editing and evidence

[InspectionReport](../../frontend/src/pages/inspector/InspectionReport.tsx) uses the registry for the jump bar and editor cards. [VehicleDiagram](../../frontend/src/components/reports/VehicleDiagram.tsx) draws a transparent target over each engine silhouette and caption. This makes the inside of a hose bend tappable without changing the printed geometry. [DiagramEditor](../../frontend/src/components/inspector/DiagramEditor.tsx) prompts for observations and keeps tyre measurements out of the engine sheet. [ReportEvidenceEditor](../../frontend/src/components/inspector/ReportEvidenceEditor.tsx) visits every registered diagram when removing a photo.

### Step 4 · Browser and PDF verification

The [built-editor regression](../../backend/src/__tests__/report-editor-browser.test.ts) uses a 390 × 844 Chromium touch viewport. It checks the shape centre and label for each component and requires all eleven targets to measure at least 44 × 44 CSS pixels. It records a cracked hose and coolant leak, links an existing photo, takes a simulated camera photo, enters an oil leak by keyboard and saves. After reload it follows the second numbered link, cancels a condition change, deletes the shared image and clears the block mark. The saved hose retains its camera image.

A separate check opened a four-page sample generated by the server PDF service in PDFKit. All pages were A4. The sample included exterior, tyre and engine marks. Extracted text contained the test plate, all eleven engine entries in template order despite reverse entry order, and the leak notes. The engine diagram and its legend fit together on page three. Actual pagination depends on report content.

To repeat the automated checks with dependencies installed and the frontend build variables configured, run the following from the repository root.

```sh
(cd frontend && node node_modules/typescript/bin/tsc -b && node node_modules/vite/bin/vite.js build)
(cd backend && node node_modules/typescript/bin/tsc --noEmit && node --experimental-vm-modules node_modules/jest/bin/jest.js --runInBand)
```

Build the frontend first. The browser suite skips when the built application is absent. Browser requests and camera input are simulated. The MongoDB suite uses an isolated replica set. Physical phone and live media checks remain outstanding.

A clean export of application commit `5e4e20c` passed 105 tests in 12 suites with no skips. Both TypeScript checks, the production frontend build, lint on changed TypeScript files, local documentation links and whitespace checks passed. The build retained the existing large bundle and Browserslist data warnings.
