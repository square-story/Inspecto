# Reporting system architecture

Status: structured reporting implemented, including publication.
Branch: `feat/reporting-system-upgrade`.

## Start here

Inspectors work with sections and findings, attach evidence directly to checks, and review the same document structure customers receive. New findings start pending. A report cannot be submitted until assessments, required checks, limitations, and overall inspection details are complete.

Drafts use optimistic concurrency. Publishing creates a PDF with embedded photos, settles earnings once, and only then completes the report. Failures leave a saved, retryable draft. Corrections preserve the last published report and archive previous revisions.

Existing fixed-field reports remain readable. Their known ratings are projected into findings; old photos remain in a general gallery. Historical PDFs are not rewritten, and missing observations or severity are not invented.

## Architecture notes by stage

| Note | Purpose |
| --- | --- |
| [Editor and evidence](reporting-editor.md) | Form ownership, draft recovery, upload queue, validation |
| [PDF and customer delivery](reporting-delivery.md) | Rendering, private media boundaries, publication contract |
| [Checklist snapshots](reporting-checklists.md) | Admin configuration and frozen booking requirements |
| [Controlled corrections](reporting-revisions.md) | Published snapshots, archives, authorized history |
| [Visual evidence](reporting-visual-evidence.md) | Replacement, annotations, originals, damage markers |

## Data model

```text
Inspection
├── reportChecklist: immutable copy of booking requirements
├── report: current draft or submitted report
│   ├── formatVersion: 1 | 2
│   ├── version: incremented on every accepted save
│   ├── mileage, fuelLevel, passedInspection, general notes
│   ├── content
│   │   ├── sections: stable id, title, findings
│   │   │   └── finding: id, title, location, outcome, condition,
│   │   │       reason, observation, severity, action, measurements,
│   │   │       photoIds, optional damage marker
│   │   └── photos: id, Cloudinary publicId, caption, category,
│   │       location, suggested-shot tag, optional originalPublicId
│   └── server metadata: status, PDF status/URL, submission date,
│       publication token and lease start
├── publishedReport: last submitted snapshot while correcting
└── payoutSettled: transactionally written settlement marker

ReportRevision (separate collection)
└── inspection, report version/snapshot, reason, actor, timestamp
```

A report remains embedded because it is owned by one inspection and read as a whole. Photo files stay in Cloudinary. Revision history uses a separate collection so historical snapshots do not grow the inspection document indefinitely.

Structured content is stored as Mongoose Mixed with authoritative Zod validation. It is replaced as a whole through the reporting service, rather than patched through arbitrary MongoDB paths. IDs stay stable through edits/reordering. The frontend mirrors the wire contract, keeping its Zod 3 dependency separate from backend Zod 4.

The format version describes representation. Checklist version describes requirements. Report version protects individual writes. These counters are not interchangeable.

## Code boundaries

- `backend/src/domain/reporting/`: content/checklist schemas, write validation, legacy projection, customer visibility, and pure PDF HTML rendering.
- `ReportService`: access checks, versioned writes, publication, correction start, and authorized history.
- `InspectionRepository`: conditional saves, publication fencing, transactional completion, and revision archival.
- `WalletRepository`: transactional settlement marker and wallet credits.
- `InspectionService`: booking checklist snapshots and authorized inspection reads.
- `frontend/src/features/inspection/report-*.ts`: wire types, form validation, initialization, review checks, and upload processing.
- `frontend/src/components/inspector/`: checklist administration controls, finding editor, evidence editor, annotations, correction workflow.
- `frontend/src/components/reports/`: shared online/review document, photos, damage map, history.

New services use the existing Inversify container. HTTP controllers handle transport; business operations live in services; database operations live in repositories.

## API contract

### Save or submit

`POST /inspections/submit-report`

```json
{
  "id": "<inspection ObjectId>",
  "isDraft": true,
  "expectedVersion": 0,
  "reportData": {
    "formatVersion": 2,
    "mileage": "12000",
    "fuelLevel": "half",
    "passedInspection": false,
    "content": {
      "sections": [{
        "id": "section-brakes",
        "title": "Brakes",
        "findings": [{
          "id": "check-brakes",
          "title": "Brake pads",
          "outcome": "assessed",
          "condition": "poor",
          "observation": "Visible wear",
          "severity": "repair_soon",
          "recommendedAction": "Arrange a workshop assessment",
          "photoIds": ["photo-pad"],
          "measurements": [{ "id": "reading-pad", "label": "Thickness", "value": 2, "unit": "mm" }]
        }]
      }],
      "photos": [{ "id": "photo-pad", "publicId": "inspections/example", "caption": "Front left pad" }]
    }
  }
}
```

The example is a valid structural draft. Submission also checks the inspection's frozen required checklist; include all required checks from its snapshot. Authentication must identify the assigned inspector.

The response contains the saved `report`, including its new version, and `pdfUrl` when publication succeeds. Every subsequent write sends the acknowledged version. Stale writes or active publication leases return 409; post-save publication failures return a retryable error. Reload after an ambiguous/failed publication before retrying.

Server metadata is rejected inside `reportData`. Unknown fields and unknown formats reject the write. Omitted structured content is preserved, while explicitly supplied content replaces it. A report cannot be downgraded from format 2 to 1.

### Other routes

- `GET /inspections/:inspectionId`: owning user or assigned inspector. Customer reads expose published content only.
- `POST /inspections/:inspectionId/report-revisions`: assigned inspector, expected version, nonblank correction reason.
- `GET /inspections/:inspectionId/report-revisions`: authorized archived report snapshots.

The application mounts `/inspections` directly; a deployment proxy may add a prefix.

## State and failure handling

```text
Draft save: expected version → conditional write → next version

Publish: validate → conditional save + lease → generate/embed PDF
       → upload unique artifact → settle earnings → complete report + vehicle link

Failure: retain draft → mark PDF failed → release owned lease → reload and retry

Correction: archive submitted snapshot → preserve published copy → new draft
          → publish new revision → customer reads the new submitted report
```

A ten-minute lease recovers abandoned processing. Tokens prevent obsolete attempts from completing or failing a newer attempt. Attempt-specific PDF paths prevent artifact overwrites. Earnings and the settlement marker commit together; inspection completion and vehicle linkage commit together. MongoDB must support transactions, using a replica set or Atlas.

Legacy completed-without-PDF reports on confirmed inspections can be recovered. Settlement checks existing completed earning/fee transactions by inspection reference before crediting a missing leg, so a prior partial payout is not repeated. Existing already-duplicated historical payments are not automatically reversed.

Notifications run after publication and do not turn a completed report into a failed publication. An interrupted cloud upload can leave an unused asset; asset cleanup requires an explicit retention policy.

## Validation and limits

- Outcomes: pending, assessed, not inspected, not applicable. Pending is draft-only.
- Assessed findings need a condition. Unassessed findings cannot have a condition or severity.
- Not inspected needs a nonblank reason. Urgent findings need observations and recommended actions.
- Severity is independent of condition; measurements do not automatically imply safety.
- Submission requires positive mileage, fuel level, explicit pass/fail, evidence, nonempty sections, completed assessments, and all required snapshot checks.
- Maximums: 30 sections, 100 findings per section, 50 measurements per finding, 100 photos per report, and 2 MB of structured metadata.
- Photo input: JPEG/PNG/WebP, 10 MB per file; browser processing limits the longest edge to 1920 pixels.
- PDF fetches: four at once, 12-second per-request timeout, 4 MB per image, 40 MB total embedding budget.
- IDs are unique per report; every photo reference must resolve. Damage coordinates are normalized and bounded.

## Delivery coverage

| Backlog | Delivered behavior |
| --- | --- |
| REP-01–02 | Versioned contract and legacy compatibility |
| REP-03–07 | Observations, limitations, priorities, custom findings, measurements |
| REP-08 | Configurable inspection-type checklists with booking snapshots |
| REP-09–10 | Autosave, local recovery, conflicts, review, and actionable missing-field links |
| REP-11–15 | Per-finding capture/attachment, captions, categories, upload retries, shot coverage, ordering and replacement |
| REP-16 | Annotation tools with retained originals |
| REP-17–21 | Embedded PDF evidence, summary/actions, pagination, and shared customer/review document |
| REP-22 | Vehicle damage schematic linked to findings |
| REP-23–24 | Retryable generation and controlled archived corrections |
| REP-25 | Labels, keyboard controls, text status meanings, and validation feedback |

## Verification

Use each application's installed TypeScript; the root dependency is older.

```bash
cd frontend
pnpm exec tsc -b --pretty false
pnpm exec vite build
```

```bash
cd backend
pnpm exec tsc --noEmit
pnpm test -- --runInBand
```

The suite covers contract validation, escaping, compatibility, access, draft privacy, publication failures, media boundaries, and actual PDF generation. When local `mongod` is available, transaction tests start an isolated temporary replica set and verify conflicting writes, payout idempotency/rollback, legacy reconciliation, and correction archives. The process and its temporary data are removed afterwards.

Build the frontend before running the browser tests. The suite serves the build on an ephemeral loopback port and stubs external requests. It checks editor load, versioned saves, evidence links, and validation of pending findings. Canvas pixel checks cover arrows, rectangles, ellipses, text and undo. Chromium supplies a simulated camera for capture and retake, and a separate test denies permission. Delayed upload and save responses exercise the real 15-second idle timer, typing focus and revision handling.

For a manual check, open an assigned inspection with test data. Capture a photo from a finding, retake it, then accept it. Attach a general image and verify that only the first photo is linked. Annotate the linked image, save the draft and reopen it. Confirm the original is accessible. Review and submit, then start a correction and verify that the two revisions have distinct observations. Open the customer PDF and compare the evidence, readings and damage locations against the report.

## Remaining operational boundaries

- Live Cloudinary authorization and upload-preset configuration must be checked in the configured environment. Dedicated signed uploads and server-side asset ownership verification are not introduced here.
- Session recovery is tab-local, not offline synchronization. Failed upload files remain in memory until retried or removed.
- Suggested shots are advisory; required-shot exception policies are not enabled.
- Canvas annotations are optional; captions/observations and text locations remain available alternatives.
- There is no destructive migration or automatic financial reversal.
- Changes are committed locally; deployment is a separate action.

## Implementation checkpoints

1. `f5e663b`: versioned foundation.
2. `d555637`: atomic saves and retryable publication.
3. `7d5e29a`: structured editor and evidence capture.
4. `6d83d07`: PDF/customer delivery and structured publication.
5. `07af471`: checklist snapshots and controlled corrections.
6. `0e630e1`: annotations, per-finding capture, and damage mapping.

The requested find-skills workflow was used during foundation work. No external skill package was installed; the implementation follows the repository's architecture and the inspected shadcn component guidance.

## Final verification record

Verified on 2026-12-12:

- Backend and frontend TypeScript checks passed.
- Targeted lint passed for the new reporting domain, service, renderer, editor, and document components.
- Frontend production build passed. Existing bundle-size and Browserslist-data warnings remain.
- All 49 tests passed across nine suites, with no skipped tests in this environment.
- Database tests used an isolated local replica set; browser tests used stubbed API/media/payment services.
- `git diff --check` passed.

Additional checkpoints: `2afc736` covers legacy reconciliation/recovery and revision navigation; `43f9450` isolates formatting changes for maintainability. Browser/media boundary regression tests are committed separately from implementation changes.


### Browser verification on 2026-12-29

Yab reproduced the invisible marks and the file picker on the original build. On the updated build, the inspection workflow covered simulated camera capture and retake, attachments, annotation, a measurement and a damage marker, draft saves, review, publication, correction and archived revision access. The customer view opened a two-page PDF created by the application renderer with all three local test photos, including the annotated copy.

The local fixture simulated backend responses, camera frames and media storage. No real customer inspection or payout was changed. Physical device permissions and live Cloudinary configuration remain deployment checks.

The local run passed all 56 tests across ten suites, including the existing payment reconciliation tests in the workspace. Both TypeScript checks, targeted lint, the frontend production build and whitespace checks passed. The build still warns about large bundles and outdated Browserslist data.
