# Reporting foundation

Status: implemented foundation; structured publishing is not enabled.
Date: 2026-12-12
Backlog: REP-01 (structured data foundation), REP-02 (legacy compatibility).

## Start here

A report still lives inside its inspection document. Existing reports and the existing inspector form keep using the fixed fields. New clients can save structured evidence as drafts through the same report endpoint. Historical data is not migrated or rewritten.

The foundation introduces a validated `content` object containing sections, findings, measurements, and photo metadata. A format version identifies the representation. This is separate from the existing `version` field, which remains reserved for report revisions.

**Release boundary:** format 2 drafts can be saved and retrieved, but cannot be submitted. The existing customer view and PDF only understand fixed fields. Publishing structured evidence before upgrading both would omit findings from the delivered report. Remove the explicit publishing gate only after those consumers and their integration tests are ready. The existing form continues to publish format 1 reports.

## Architecture decision

Keep the report embedded in MongoDB's Inspection document. Use one structured content object, validated by Zod, and stable identifiers within it. Do not introduce another collection, repository, service container binding, or migration for this foundation.

Reasons:

- A report and its evidence metadata are read together and owned by one inspection.
- Replacing the content object is a single-document write.
- Photo files already live in Cloudinary; MongoDB stores references only.
- The application already uses controller → service → repository layering and Zod.
- A separate collection would add coordination without a current independent report lifecycle.

Tradeoff: replacing the whole content object is simple but does not provide conflict resolution. Before adding autosave or simultaneous editing, implement atomic revision checks. Array limits and HTTP body limits bound payloads; measure realistic inspection sizes before raising them.

## Vocabulary

| Term | Meaning |
| --- | --- |
| Report | Inspector-authored assessment attached to an inspection |
| Section | Named grouping such as brakes or exterior |
| Finding | A component assessment or observation, including checks with no defect |
| Outcome | Whether the item was assessed, not inspected, or not applicable |
| Condition | Excellent, good, fair, or poor; only for assessed items |
| Severity | Urgent, repair soon, or monitor; optional action priority, independent of condition |
| Measurement | Finite numeric value with a label and explicit unit |
| Evidence photo | Cloudinary public ID plus metadata, referenced by stable photo ID |
| Format version | Data representation: legacy 1 or structured 2 |
| Report version | Existing revision number; no revision history is implemented here |

Do not infer urgency from condition, infer safety from measurements, or invent reasons for historical omissions.

## Code map

Paths below are relative to the repository root.

| File | Responsibility |
| --- | --- |
| `backend/src/domain/reporting/report-content.ts` | Authoritative runtime schema and inferred content type |
| `backend/src/domain/reporting/report-write.ts` | Pure input validation, compatibility rules, lifecycle field preparation, publishing gate |
| `backend/src/domain/reporting/report-read.ts` | Read-only projection from fixed fields to the future section-based representation |
| `backend/src/models/inspection.model.ts` | Persistence envelope and content validator |
| `backend/src/services/inspection.service.ts` | Assigned-inspector check and completed-report guard before preparing a report |
| `backend/src/controllers/inspection.controller.ts` | Request handling, preparation call, and existing submission orchestration |
| `frontend/src/features/inspection/report-content.ts` | Frontend wire interfaces |
| `frontend/src/features/inspection/types.ts` | Optional format and content fields on report responses |
| `backend/src/__tests__/report-foundation.test.ts` | Contract, serialization, and compatibility regression coverage |
| `backend/src/__tests__/report-access.test.ts` | Assigned-inspector, owner access, and completed-report regression coverage |

The backend uses Zod 4; the frontend uses Zod 3. Runtime schemas are not imported across those application boundaries. Backend validation is authoritative. Future form schemas must enforce this contract, and API contract tests should prevent drift.

## Report shape

```text
Inspection.report
├── existing fixed fields, notes, recommendations, photos
├── formatVersion?: 1 | 2
├── content?:
│   ├── sections[]
│   │   ├── id, title
│   │   └── findings[]
│   │       ├── id, title, location?
│   │       ├── outcome, condition?, reason?
│   │       ├── observation?, severity?, recommendedAction?
│   │       ├── photoIds[]
│   │       └── measurements[]: id, label, value, unit, location?
│   └── photos[]: id, publicId, caption?, location?, category?
└── server-owned status, submittedAt, reportPdfUrl, version
```

Sections, findings, measurements, and photos have client-generated stable IDs. Use UUIDs or another collision-resistant identifier. IDs must contain only letters, numbers, underscores, and hyphens, and be unique across one report's content. Editing or reordering an item must retain its ID. Legacy projection IDs are deterministic display references, not editable persisted identifiers.

Array order is display order. A photo may be referenced by several findings; an unreferenced photo belongs in the general evidence gallery. There is no second copy of a photo inside a finding. Delete or update references when removing a photo; dangling references reject the whole write.

`content` is stored as Mongoose Mixed with a Zod validator, deliberately avoiding duplicate nested validation definitions and automatic subdocument IDs. Use validated report writes and replace the entire object. Do not mutate arbitrary nested database paths. Mongoose update validators do not automatically run on every repository update, so the request validation path is essential; the model validator is additional protection for document validation/save paths.

## Validation rules

- Unknown input fields reject the write, including client-supplied lifecycle metadata.
- An assessed finding needs a condition.
- Not inspected needs a nonblank reason.
- Not inspected and not applicable cannot carry a condition or severity.
- Urgent findings need a nonblank observation and recommended action.
- Measurement values must be finite numbers, with a nonblank label and unit. Negative values are allowed because appropriate ranges depend on the measurement.
- IDs must be unique and every photo reference must exist. Repeated references within one finding are rejected.
- Drafts may omit fixed report fields. A finding that is present must satisfy its own schema; incomplete form entries can remain local until valid.
- Legacy submission requires the seven condition ratings, fuel level, positive numeric mileage, explicit pass/fail, and at least one photo.
- A missing format version is treated as legacy. New writes are stamped 1, or 2 when structured content is supplied.
- Unknown format versions and downgrades from 2 to 1 reject the write.
- Format 2 requires content and is draft-only in this release.

Current maximums: 30 sections, 100 findings per section, 50 measurements per finding, 100 report photos, and 100 photo references per finding. IDs: 100 characters; titles and measurement labels: 160; observations/reasons/actions: 5,000; photo captions: 500. The current frontend photo limit remains unchanged until REP-13. A larger backend limit does not add capture controls.

Cloudinary public IDs are references, not trusted proof of ownership. Verifying media ownership, MIME types, upload completion, and asset availability remains part of the evidence upload work. Do not fetch arbitrary URLs supplied as photo references.

## API usage

Use the existing authenticated inspector endpoint:

```http
POST /inspections/submit-report
Content-Type: application/json
```

The application mounts inspection routes at `/inspections` in `app.ts`; a reverse proxy may add its own external prefix.

Example structured draft:

```json
{
  "id": "<inspection ObjectId>",
  "isDraft": true,
  "reportData": {
    "formatVersion": 2,
    "content": {
      "sections": [{
        "id": "section-brakes",
        "title": "Brakes",
        "findings": [{
          "id": "finding-front-pads",
          "title": "Front brake pads",
          "location": "Front left",
          "outcome": "assessed",
          "condition": "poor",
          "observation": "Visible pad wear",
          "severity": "repair_soon",
          "recommendedAction": "Arrange a workshop assessment",
          "photoIds": ["photo-pad"],
          "measurements": [{
            "id": "measurement-pad",
            "label": "Pad thickness",
            "value": 2,
            "unit": "mm"
          }]
        }]
      }],
      "photos": [{
        "id": "photo-pad",
        "publicId": "inspections/example-pad",
        "caption": "Front left brake pad",
        "category": "measurement"
      }]
    }
  }
}
```

Inspectors can retrieve drafts with `GET /inspections/:inspectionId`. The read endpoint checks the assigned inspector or owning user, rather than allowing access by ID alone. The generic inspection update endpoint rejects report fields and update operators so it cannot bypass report validation.

The assigned inspector is checked before report preparation. Completed reports reject further writes. `isDraft` must be an actual boolean. Validation errors use the existing error response convention with a message and field where available.

Writes replace the fixed form payload rather than merging individual legacy fields. Structured `content` is replaced in full when supplied and preserved when omitted. Send empty `sections` and `photos` explicitly to clear content; `null` is invalid. Once upgraded, the report stays format 2 even if its arrays are empty. An older form cannot implicitly downgrade or publish it.

The normal inspection response returns stored report fields, including `content`, without rewriting legacy records. The new `readReportContent()` helper is for future section-based consumers; existing readers are deliberately not switched in this foundation.

## Compatibility matrix

| Stored report | Current reader/PDF | New draft write | Submission |
| --- | --- | --- | --- |
| No format version, fixed fields | Existing behavior | Accepted and stamped 1 | Accepted if complete |
| Format 1, fixed fields | Existing behavior | Accepted | Accepted if complete |
| Format 2, structured content | Current readers do not display content | Accepted | Rejected before persistence/PDF/payment |
| Unknown requested format | Not produced by supported writes | Rejected | Rejected |

The legacy read projection creates findings only for ratings actually present. It does not invent missing ratings, captions, severity, measurements, or photo associations. Old photos remain unlinked gallery entries. Existing global notes and recommendations remain on the envelope.

Historical PDFs are not regenerated. There is no destructive migration, eager backfill, or automatic conversion of completed reports.

## Rollout and remaining tickets

1. Deploy this additive foundation. Keep the existing form sending legacy payloads.
2. Implement REP-03–07 and REP-11–15 on the inspector form using stable IDs and this contract. Only expose structured drafting when the workflow can explain its publication boundary.
3. Implement REP-17–21 using the same read projection and submitted report version. Show every finding, limitation, measurement, and photo reference. Escape inspector-authored text in PDF HTML.
4. Add integration coverage for old and new reports, private asset failures, long content, and PDF pagination. Add defined final-submission completeness rules for structured reports.
5. Remove the format 2 publishing gate in `prepareReportWrite()` only when both delivery paths support content. Do not treat the existing fixed fields as an authoritative summary of structured findings.
6. Add checklist snapshots (REP-08), atomic revision checks before autosave (REP-09), and controlled revisions (REP-24).

No report editor redesign, extra capture controls, annotations, media compression, PDF redesign, checklist management, scoring, or Jira ticket creation is included here.

## Known lifecycle work

The existing controller marks a legacy report completed before PDF upload and payment finish. A downstream failure can leave a completed report without a downloadable PDF. This pre-existing orchestration is not redesigned by the foundation. REP-23 should introduce retryable PDF generation, and submission/payment finalization needs idempotency and transactional boundaries. Assigned-inspector checks and completed-state checks are not atomic with persistence; optimistic concurrency remains required before autosave or concurrent submissions are supported.

Do not interpret the existing `version` field as working concurrency control or revision history. This foundation preserves it without incrementing or accepting a client override.

## Verification

Run commands from the application directories so each uses its own TypeScript version. The repository root has an older TypeScript dependency.

```bash
cd backend
pnpm exec tsc --noEmit
pnpm test -- --runInBand
```

```bash
cd frontend
pnpm exec tsc -b --pretty false
```

Verified on 2026-12-12: backend and frontend TypeScript checks passed; all 21 backend tests passed across three suites; `git diff --check` passed.

Tests cover legacy projection, partial drafts, content preservation, format rejection, server-owned field rejection, final legacy completeness, evidence references, identifiers, measurements, and Mongoose serialization. They do not require a live database, Cloudinary, or payment credentials. Live database persistence and end-to-end PDF generation remain integration checks for the publishing rollout.

## Skill discovery

The requested find-skills workflow was used to inspect the skills.sh leaderboard and the `mattpocock/skills` domain-modeling listing. That listing reports substantial adoption, but retrieving the complete source instructions failed. No additional skill was installed or treated as an authority. This design follows the inspected application code, its existing layering, and explicit compatibility requirements.

Discovery references: https://skills.sh/ and https://skills.sh/mattpocock/skills/domain-modeling.


## Update 1 — Atomic saves and retryable publication

Report orchestration now lives in `ReportService`, registered through Inversify, rather than the HTTP controller. Clients send `expectedVersion` outside `reportData`. Every successful save increments `report.version`; a mismatched version returns HTTP 409. Saving and acquiring the publication lease are one conditional MongoDB write, restricted to the assigned inspector and confirmed inspection.

PDF states are pending, generating, ready, and failed. Publication retains a draft until PDF upload and payout succeed. A failure releases the lease and leaves the saved report retryable. A ten-minute lease allows recovery after a process crash; a token fences completion/failure writes from obsolete attempts. Uploaded PDFs have attempt-specific names, so an obsolete attempt cannot overwrite the current artifact.

Payout settlement records `payoutSettled` and credits both wallets in one MongoDB transaction. Retries observe that marker and do not credit again. Completion and the vehicle's last-inspection link are another transaction. MongoDB must support transactions (replica set or Atlas). PDF generation and cloud upload remain outside transactions. An interrupted attempt can leave an unused cloud artifact; cleanup is follow-up operational work.

This changes the API: `expectedVersion` is required. The updated client supplies it and stores the returned report version. Structured publishing remains gated until the delivery views are implemented.
