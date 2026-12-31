# Reporting V2 · Visual vehicle inspections

The editor includes **Exterior condition**, [Tyres & Wheels](reporting-v2-tyres.md), [Engine bay](reporting-v2-engine.md) and [Interior & cabin](reporting-v2-cabin.md). Each diagram has its own assessment rules, evidence workflow and verification record.

## Scope and decisions

Reporting V2 is the product roadmap for visual inspections. The first deliverable is **Exterior condition**, from a panel tap through a stored draft to the customer document and A4 PDF. The [existing reporting contract](reporting-foundation.md) already uses format 2. Each diagram is optional and has its own template version within that contract. The [current release guide](reporting-release.md) still governs publication, payment and correction recovery.

An inspector should be able to record a dent once, attach a close-up and show a customer exactly where it is. A buyer should be able to relate the numbered panel on a printed diagram to the same observation and photo online. The inspection remains the unit of access, saving, conflict detection, publication and history.

| Decision | Why it matters |
| --- | --- |
| Keep one optional exterior assessment per inspection report | Different packages and legacy bookings use different section IDs. Renaming or removing a checklist section must never delete bodywork evidence. |
| Use stable part IDs and versioned vector geometry | A phone tap, a desktop click and a printed marker identify the same component across viewport sizes. Historical revisions retain their meaning. |
| Keep panel condition separate from checklist outcome | Original paint can have scratches. Repainting alone cannot determine mechanical safety, priority or the overall result. A missing mark means unrecorded. |
| Store photo IDs on a mark | One photo can support several panels and findings. Reordering, annotation and replacement retain links. |
| Keep the coordinate-based damage map | A free-position finding may refer to glass, a wheel or a mechanical component. Old coordinates cannot be converted reliably into a specific panel. |
| Keep the current publication service | A diagram edit must never start a second payout, upload its own PDF or bypass the assigned inspector check. |

## Data flow

```mermaid
flowchart TD
    Template[Versioned diagram templates] --> Diagram[Interactive SVG and part picker]
    Diagram --> Sheet[Edit one part locally]
    Sheet -->|Save or clear| Form[React Hook Form report content]
    Camera[Camera and attachment queue] -->|Stable photo IDs| Form
    Form -->|Review| Online[Read-only report document]
    Form -->|Expected version| Service[ReportService]
    Service --> Validate[Strict content and reference validation]
    Validate -->|Conditional write| DB[(Inspection.report)]
    DB -->|Publish| PDF[A4 renderer and Chromium]
    Template --> PDF
    Template --> Online
    DB -->|Published projection| Online
    DB -->|Correction transaction| History[(Archived revision)]
    History --> Online
```

### Stored example

The following object belongs at `report.content.exterior`. The referenced photograph must exist in the same report's `content.photos` array.

```json
{
  "template": "exterior-v1",
  "marks": [
    {
      "part": "front-left-door",
      "condition": "damaged",
      "issues": ["Dent", "Scratch"],
      "note": "Crease below the handle. See the close-up.",
      "photoIds": ["photo-door-1"]
    }
  ]
}
```

The API validates the template, panel, condition, issue vocabulary and bounded text. A panel may occur once. Issue and photo references must be unique within a mark. Every referenced photo must resolve. The report-wide 2 MB metadata and 100-photo limits still apply. Clients never supply SVG paths, styles, badge numbers or executable markup.

Omitting the entire diagram is valid for older reports. A writer that replaces structured content without the existing diagram must preserve recorded marks. Clearing the last panel sends an explicit empty marks array. The reader omits empty diagrams from published documents. No existing document needs backfilling.

### Panel vocabulary and orientation

| View | Panels |
| --- | --- |
| Left side | Front-left fender, front-left door, rear-left door, rear-left quarter panel |
| Top | Front bumper, bonnet, roof, boot / tailgate, rear bumper |
| Right side | Front-right fender, front-right door, rear-right door, rear-right quarter panel |

All three views point forward at the top. Left and right follow the vehicle facing forward. The diagram is a generic four-door schematic. Unrepresented shapes and vehicle-specific exceptions can be documented in findings. A future body style receives a separate template key.

Conditions are Original (green), Partially repainted (cream), Fully repainted (orange) and Damaged (red). Unrecorded panels are neutral. The selectable issues are Scratch, Dent, Putty, Rust, Paint mismatch, Replaced and Cracked. Conditions are explicit. Issues, notes and images are optional supporting detail.

Numbers are a presentation detail. Filter the template's ordered part list to the recorded marks, then number from one. Adding or clearing a part can change the displayed sequence. The persisted identity is always the part ID. Never use the displayed number as a database key.

## Inspector workflow

1. Open the exterior card from the inspection editor. Show recorded panels out of 13 independently of checklist completion. The diagram is available even for a custom checklist. Provide a text picker and keyboard access alongside touch regions.
2. Open a panel sheet and edit a local copy. Require a condition before saving. Toggle issue chips, enter an observation and link existing photos. Cancel discards only the unsaved sheet. Clear removes the mark and leaves the underlying evidence available.
3. Save the panel into the working form. The numbered row supports editing, camera capture and file attachments. New evidence uses the existing queue with a typed panel target. Resolve that target by part ID after upload. Deleting a photo removes its references from both findings and panels.
4. The normal draft lifecycle persists the report. Panel save changes the local form. Only a successful API response acknowledges a server save. Pause automatic saves during sheet editing and evidence work, then wait for the normal idle interval. On a version conflict reload the latest report and reconcile changes.
5. Review panel details and photo links in the same read-only component used for customers and revision history. The inspector completes required checks and confirms the overall outcome separately. No bulk pass, automatic diagnosis or inferred previous damage.

## Delivery and compatibility

- Keep the geometry and vocabulary identical in both independently built applications. Maintain one template source, a generated frontend copy and a parity test. Freeze released IDs and semantics. Introduce a new template and retain the old renderer if geometry or meaning changes materially.
- Render the vector paths using trusted template values. Escape inspector text on the server. Keep the legend with the diagram and let the numbered rows and photos flow across pages. Use the existing bounded media loader, placeholders and original-image retention rules.
- A panel photo counts as linked evidence. Preserve the report's photo order when assigning photo numbers. A photo may also appear with a checklist finding. General evidence contains only photos with no associations.
- Draft reads remain inspector-only. Customers see the last published snapshot while a correction is in progress. Historical rows and PDFs must retain the original panel data. The editor must never mutate an existing published object in place.
- Deploy the accepting API before enabling the updated editor. An older strict API rejects new fields. For rollback, keep a reader and writer that preserve existing marks, restrict writes if necessary and retain the published assets. No new routes, database collections or environment variables are required.

## Delivery stages

| Stage | Deliverable | Acceptance boundary |
| --- | --- | --- |
| 1 · Exterior | Three views, 13 selectable parts, issue chips, notes, evidence, persistence and delivery | A changed panel survives reload, review, publication and correction. Clearing it preserves the original revision. |
| 2 · [Tyres & Wheels](reporting-v2-tyres.md) | Four road tyres, spare and wheel rims with optional readings and evidence | Preserve blank and zero readings separately, share evidence across diagrams and print the correct units. |
| 3 · [Engine bay](reporting-v2-engine.md) | Eleven components, fluid observations, leak evidence and numbered records | Preserve component identity through editing, publication, PDF delivery and correction. |
| 4 · [Cabin and guided workspace](reporting-v2-cabin.md) | Ten cabin targets, saved steps, field validation, online summary and video evidence | Derive denominators from each booking snapshot. The proposed nine-section list has 43 named checks. Avoid hardcoding a package size. |
| 5 · More diagrams | Lights, transmission, brakes and underbody | Each template has its own vocabulary and tests. Road testing can use a driving assessment when a schematic adds little. |
| 6 · Assessment and delivery | Priority rules, evidence policies with exception reasons, executive summary and in-app document pages | Explain suggested outcomes, require inspector confirmation and keep critical exceptions visible. Verify the stored PDF before claiming availability. |
| 7 · Sharing | Revocable report links, redacted buyer view, WhatsApp summary and QR verification | Resolve only authorized published content. A stable link can resolve to the latest published revision while historical files stay immutable. Test on real Android and iOS devices, including WhatsApp's in-app browser. |

## Verification checklist

- Reject duplicate parts, unsupported templates, unknown chips, invalid photo references and injected geometry. Test old-client saves and explicit clearing.
- Save and reread through the actual MongoDB repository. Check that correction drafts, customer snapshots and archives keep independent copies.
- Exercise phone-width layout, keyboard panel selection, cancel, edit, clear, photo linking and removal in the built editor. Verify published documents use the same numbers as the editor.
- Generate a real A4 PDF with marked panels, long text and missing media. Check escaping, legend, labels, photo references and absence of duplicated general evidence.
- Before a field rollout, check physical touch targets, sunlight readability, camera permissions and live cloud uploads. Browser emulation cannot establish real-device readiness.

## Implementation record

### Step 1 · Storage and contract

The canonical definition is [exterior-template.ts](../../backend/src/domain/reporting/exterior-template.ts). Run `backend/scripts/sync-diagrams.sh` from the repository root after changing it. Both standalone build contexts then have the same module. The [contract tests](../../backend/src/__tests__/report-exterior.test.ts) check parity and the [transaction tests](../../backend/src/__tests__/report-transactions.test.ts) exercise a stored mark through a correction. An older replacement payload that removes evidence still required by a preserved mark gets a 409 and must reload.

### Step 2 · Display and print

The template supplies ordered paths, fixed trim details, colours and marker centres. [VehicleDiagram](../../frontend/src/components/reports/VehicleDiagram.tsx) renders native SVG elements for the interactive and read-only views. The [print adapter](../../backend/src/domain/reporting/diagram-html.ts) uses those same values without a client runtime. The renderer embeds linked images through the existing photo helper, including its unavailable-image placeholder. The print test covers reversed input order, escaped notes and a multi-page PDF.

### Step 3 · Editing and evidence

[DiagramEditor](../../frontend/src/components/inspector/DiagramEditor.tsx) owns a temporary panel sheet. Only Save panel and Clear panel write through React Hook Form. The independent card appears immediately after vehicle details, before the potentially long gallery. Its native picker can reach a narrow bumper without precise touch. [ReportEvidenceEditor](../../frontend/src/components/inspector/ReportEvidenceEditor.tsx) stores the destination on each queued file so a retry still knows its panel or finding. The editor locks panel changes during unresolved uploads, and changes invalidate a previously opened review.

### Step 4 · Navigation

The editor jump bar follows the live section titles with separate links for Exterior map, Tyres & Wheels, Engine bay, Interior & cabin and Photos. Each linked photo number returns to its editable evidence card. In review, the customer view and history, selecting a recorded panel navigates to its numbered row. Each report supplies its own anchor prefix so a previous revision cannot redirect a reader to the current report's notes.

### Step 5 · Verification

The clean export of application commit `d4e6896` passed all 68 tests across 10 suites with no skips. Both TypeScript checks, the Vite production build, lint on all changed TypeScript files and whitespace checks passed. The build retained the existing bundle-size and Browserslist age warnings.

The [editor regression test](../../backend/src/__tests__/report-editor-browser.test.ts) used a 390 × 844 touch viewport. It verified all 13 marker centres against their actual SVG targets, opened the front-left door, set damage and an issue, selected an existing photo, cancelled a subsequent edit, captured a simulated camera frame and saved. It reloaded the draft, followed the review link, removed a photo, edited the issue list and cleared the mark while retaining evidence. Browser requests were stubbed. Separate tests used a temporary MongoDB replica set and generated a real multi-page PDF in Chromium.

For a field check, repeat that workflow on a physical phone against a test booking. Confirm the uploaded close-up opens from the panel, the PDF shows the correct number and colour, and the customer can still see the previous version during a correction. Physical-device and live Cloudinary checks are outstanding.
