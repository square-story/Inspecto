# Structured inspection reporting release

This release takes a vehicle inspection from a booked checklist to a published customer report. Inspectors can record measurements, mark damage, capture and annotate photos, and correct a submitted report without losing the original publication. The customer can compare the current report with earlier revisions.

Use this note to review the change, coordinate the frontend and API rollout, and recover an interrupted publication. The [contract reference](reporting-foundation.md) contains the full request example and validation limits.

## What changes for each role

| Role | Workflow | Expected result |
| --- | --- | --- |
| Admin | Edit the required and optional checks for an inspection type. | New bookings copy the updated checklist. Existing bookings keep their original requirements. |
| Inspector | Open a confirmed inspection, record each outcome, and add observations, priorities, measurements and recommendations. | Pending items remain valid in a draft. Review identifies missing information before publication. |
| Inspector | Capture or attach a photo from a finding, then draw on it. | The finding retains the same photo ID through reorder and replacement. Annotation retains a separate original. |
| Customer | Open the report online or download its PDF. | The inspection outcome, limitations, recommended actions, damage locations and evidence are available together. |
| Inspector and customer | Start a correction with a reason, edit and republish. | The customer keeps the prior publication during editing. Both parties can read the archived report and reason. |

## Architecture and data ownership

```mermaid
flowchart TD
    Admin[Inspection type checklist] -->|copy at booking| Booking[Inspection checklist snapshot]
    Editor[React report editor] -->|photo bytes| Media[Cloudinary]
    Editor -->|content, photo IDs, expectedVersion| Service[ReportService]
    Booking -->|required checks| Service
    Service -->|conditional save| Current[(Inspection report)]
    Service -->|publish| Renderer[HTML renderer and Chromium]
    Media -->|bounded image reads| Renderer
    Renderer -->|unique PDF per attempt| Media
    Service -->|settle once| Wallet[(Wallet credits and payout marker)]
    Service -->|complete with attempt token| Current
    Current -->|published content only| Customer[Customer view]
    Current -->|archive on correction| Archive[(ReportRevision)]
    Archive -->|authorized history| Customer
```

- **Booking requirements** live on the inspection. The checklist version records which requirements were copied. A later template change cannot redefine an earlier inspection.
- **Current content** lives in the inspection document. The API accepts a complete structured content object and validates it before replacing the embedded value. Stable IDs connect photos to findings. Explicit inspector decisions determine condition, urgency and pass or fail.
- **Representation and concurrency** use distinct counters. `formatVersion` identifies legacy fixed fields or structured content. `report.version` advances on accepted writes, including draft saves. A published revision number can therefore skip numbers.
- **Evidence** lives in Cloudinary. MongoDB stores metadata and asset references. The editor uses a shared upload queue for camera frames and selected files. Retake discards a local preview. Use photo starts an upload. Failed files stay in memory for retry.
- **Corrections** archive the submitted snapshot and PDF reference in a separate collection with a unique index on inspection and version. The same transaction preserves the published snapshot and opens the next draft. The inspection remains completed.

See the [checklist decisions](reporting-checklists.md), [editor lifecycle](reporting-editor.md), [visual evidence model](reporting-visual-evidence.md), [publication design](reporting-delivery.md) and [revision protocol](reporting-revisions.md).

## Write and publication contract

| Endpoint | Caller | Behavior |
| --- | --- | --- |
| `GET /inspections/:inspectionId` | Assigned inspector or owner | The inspector receives the working report. The owner receives the latest published content, if any. |
| `POST /inspections/submit-report` | Assigned inspector | Send `id`, `expectedVersion`, boolean `isDraft` and `reportData`. Use zero for a missing version, then the acknowledged version. |
| `POST /inspections/:inspectionId/report-revisions` | Assigned inspector | Send the published version as `expectedVersion` and a nonblank `reason`. |
| `GET /inspections/:inspectionId/report-revisions` | Assigned inspector or owner | Read archived snapshots by page. The default page size is 10 and the maximum is 50. |

The editor waits for 15 seconds of inactivity before saving a valid draft. Each edit restarts the timer. Text composition, camera capture, annotation and pending uploads pause autosave. A background response acknowledges only the submitted values. Typing can continue and an upload finishing leaves the active field focused. Session recovery is limited to this tab and the matching server version. It does not persist image bytes.

Publication runs in the submission request. It spans several operations that can fail independently.

1. Validate the assignment, expected version and report. Structured submissions must satisfy the frozen required checks and include a photo, a positive odometer reading, fuel level and explicit outcome.
2. Atomically claim the next version as a draft with a generation token and start time. A competing write cannot acquire the same version.
3. Render escaped HTML and embed bounded JPEGs. Chromium runs with JavaScript disabled and external page requests blocked. Upload the PDF to a unique path for this attempt.
4. Settle the inspector and platform wallet entries and `payoutSettled` together in a MongoDB transaction. Existing completed entries for the inspection can satisfy either side of a legacy partial settlement.
5. In a separate transaction, match the active token, finalize the report and update the vehicle link. Send notifications after completion. Corrections reuse the settled inspection.

## Failure and recovery guide

| Symptom | State to check | Safe response |
| --- | --- | --- |
| Save returns 409 | Version mismatch or active publication | Preserve unsaved notes and reload before retrying. A ten-minute lease allows recovery after an abandoned attempt. |
| Publication returns 503 or the connection drops | Reload the inspection and inspect its version, report status and PDF status. | Open a completed result if available. Retry only a recoverable draft. A request can fail after a version was saved. |
| PDF contains a missing-photo placeholder | Image availability, type, size and aggregate embedding budget | Compare with the online original. Restore the asset or issue a correction if required evidence is missing. |
| Wallet entries exist but publication failed | Check `payoutSettled` and completed entries by inspection reference. | Retry through the reporting service. Avoid manual credits or clearing the settlement marker. Escalate historical duplicates for separate reconciliation. |
| A correction fails | Check the archived revision and published snapshot. | Keep the previous customer report available while the inspector retries the draft. |

The PDF loader runs up to four fetches concurrently, with a 12-second timeout, 4 MB per image and 40 MB of embedded image data per report. A report can contain up to 100 photos. A successful PDF can still contain placeholders. Cloud uploads are outside MongoDB transactions, so failed attempts may leave unused assets. Preserve referenced originals and archived PDFs during any later cleanup.

## Release procedure

1. **Check infrastructure.** Confirm MongoDB supports transactions through a replica set or Atlas. Verify the unique `ReportRevision` index, Chromium availability, and the ability to start a browser in the deployed runtime. Check the API health endpoint at `/health`.
2. **Check media.** Match the frontend Cloudinary cloud name and upload preset with the backend account. Keep signing credentials on the server. Verify image upload, cross-origin canvas drawing, signed image reads, raw PDF upload and download on the target account. The existing unsigned preset remains in use. Per-asset ownership verification and orphan cleanup remain separate work.
3. **Coordinate clients.** Release the API and editor together, making the new API available first. Refresh previously loaded inspector tabs before editing. Older clients that omit `expectedVersion` cannot save through the new endpoint. Use HTTPS for camera access outside localhost and test on a physical device.
4. **Check compatibility.** Open a historical fixed-field report and an existing PDF. Known ratings appear as findings and unlinked photos remain in the gallery. No bulk rewrite is required. Bookings without a snapshot use the legacy defaults. Structured reports reject explicit downgrades.
5. **Exercise a test booking.** Use a sandbox payment and a designated test inspection. Save while editing, capture and retake a photo, attach another image, annotate it, and verify the original. Publish and compare the customer PDF with the preview. Make a correction and confirm that history remains readable and wallet credits do not repeat.
6. **Watch the rollout.** Compare save conflicts, publication errors, generation duration and reports stuck in generation against normal traffic. Investigate missing photos and any mismatch between settled inspections and completed reports. Do not log report content, photo URLs or credentials.

## Rollback decision

Before structured writes begin, the prior frontend and API can be restored together. After structured drafts, settlements or corrections exist, pause report writes and preserve the current documents, archives and media. Use a compatible build that understands format 2, publication tokens and payout markers, or repair forward. An older writer can discard structured findings or repeat financial side effects. A source revert cannot undo wallet credits or cloud uploads.

## Verification scope

The [verification commands](reporting-foundation.md#verification) build the production frontend before running the browser suite. Confirm that Chromium and a local `mongod` are available so the browser and transaction suites run. The browser tests exercise real canvas drawing, a simulated camera, permission denial, delayed uploads and typing during a pending save. Database tests use an isolated replica set.

The Yab walkthrough covered both roles, a correction, archived evidence and a two-page PDF generated from three local images. The API and media responses were simulated for that walkthrough. Physical camera hardware, live Cloudinary permissions, production transactions and deployment health require verification in the target environment.

The isolated release check passed 53 tests across nine suites with no skips, both application TypeScript checks and the Vite production build. It used the committed application sources and fixture configuration. The build reported existing large-bundle and Browserslist age warnings.
