# Inspection type builder and reporting V2 release

This release connects the package that a customer chooses to the work an inspector records and the report the customer receives. The builder uses the same checklist and evidence rules as the report editor. The release also includes the four visual assessments and the customer report that consume those records.

## How a package becomes a report

```mermaid
flowchart TD
    A[Admin setup] -->|Validated type and checklist| T[(Inspection type)]
    T -->|Active packages| C[Customer booking preview]
    C -->|Selected type ID| B[Booking service]
    T -->|Current checklist or standard default| B
    B -->|Copy requirements once| S[(Inspection snapshot)]
    S --> E[Guided editor]
    E -->|Expected draft revision| R[Report service]
    S -->|Check required findings and photo views| R
    E -->|Photos and clips| M[Media storage]
    R -->|Conditional write| D[(Draft and progress)]
    R -->|Publication claim| P[Server PDF and existing settlement flow]
    P -->|Finish with matching claim| V[(Published report)]
    V --> U[Customer report and PDF]
    V -->|Correction| H[(Revision archive)]
    H --> U
    M -->|Authorised video playback| U
```

For example, a package can require four photos, including labelled front and rear views, and make a road test optional. Changing the package to six photos tomorrow leaves today's booking at four. Two front views cannot satisfy the rear requirement. A tyre mark links its evidence by photo ID and remains independent of the named photo views and checklist outcome.

## Ownership and review map

| Boundary | Source of truth | Review focus |
| --- | --- | --- |
| Catalogue | [Type service](../../backend/src/services/inspection-type.service.ts) and [shared package contract](../../backend/src/domain/reporting/package-schema.ts) | Creates and duplicates start inactive in the editor. The admin chooses when to accept bookings. Updates compare timestamps. A stale write returns a conflict. Deletion is blocked for types with bookings. |
| Booking | [Booking service](../../backend/src/services/inspection.service.ts) | The server resolves the selected type and copies its checklist. A new booking without a custom checklist receives 45 checks across nine sections. An older booking without a snapshot keeps its legacy workflow. |
| Inspection | [Step rules](../../frontend/src/features/inspection/report-steps.ts) and [write contract](../../backend/src/domain/reporting/report-write.ts) | Next saves before advancing. Previous revisits earlier work. The editor recomputes completion from stable section IDs. Publication removes draft progress. |
| Media and diagrams | [Diagram registry](../../backend/src/domain/reporting/diagram-template.ts) and [report service](../../backend/src/services/report.service.ts) | Part IDs and linked photo IDs persist. Templates derive geometry, colours, labels and badge numbers. Videos use inspection-scoped keys. |
| Delivery | [Customer overview](../../frontend/src/components/reports/ReportOverview.tsx) and [print renderer](../../backend/src/domain/reporting/report-html.ts) | Counts describe checklist coverage. Diagram marks add evidence without changing those counts. The customer can follow priority items, limitations and media. The PDF includes marked diagrams, readings, notes and video captions. |

### Versioning and compatibility

The type timestamp protects concurrent admin edits. Checklist revisions identify changes to the work sold. A price-only edit leaves the checklist revision unchanged. Each booking owns a copy of the requirements. The report revision protects draft writes and corrections. Format 2 identifies the content contract, while each diagram has its own template version.

Keep published template IDs and geometry readable. Update canonical files under `backend/src/domain/reporting`, run `bash backend/scripts/sync-diagrams.sh`, and commit the generated client copies. A missing diagram or video list from an older client retains existing evidence. An explicit empty list clears the corresponding associations. Omitted tyre years survive an edit to the same position. An explicit null clears the year.

### Operational limits

- The snapshot covers inspection requirements. Settlement still reads the current package fees. Duplicate a type for a new price and deactivate the old one if any bookings remain unsettled. The estimated duration is descriptive and does not resize appointment slots.
- Keep inaccessible photo views optional. There is no required-photo waiver. The server validates the number of stills and their assigned labels. It cannot assess whether the picture shows the intended subject.
- An open sheet or in-progress evidence work pauses autosave. Finish incomplete numeric or conditional fields and wait for a saved acknowledgement before leaving the page or changing devices.
- The API accepts up to five linked videos per report, with a 25 MiB limit per upload. Account for concurrent buffered requests. Assigned inspectors can preview clips. Owners can request playback of their published or archived clips. Treat signed URLs as sensitive after issuance. Removing a reference does not delete a file that history may use.

## Rollout, recovery and verification

1. Deploy the API before the editor. Verify MongoDB transactions, the revision index, Chromium and the media credentials. Check the reverse proxy upload limit and authenticated Cloudinary MP4 delivery. Refresh open admin tabs to pick up the new fields.
2. Create an inactive test package. Check the two previews, activate it and make a test booking. Change its checklist and confirm the original booking retains its requirements. Verify the inactive duplicate is absent from booking.
3. Resume a draft, exercise all four diagrams, take and attach photos, annotate one image, and try review with a missing mandatory view. Verify a labelled photo clears the error. Check video capture and playback on a physical Android device in Chrome and WhatsApp's in-app browser.
4. Publish and open the online report and A4 PDF. Check diagram numbering, tyre years, photo links, limitations and action priorities. Start a correction and verify the previous publication remains accessible. Check owner access and rejection of an unrelated account.
5. For rollback, pause new package edits and publication before changing versions. Retain a compatible API reader and writer for existing snapshots, marks and videos. Preserve archived media. Follow the [publication recovery guide](reporting-release.md) for an interrupted claim or uncertain payout before retrying.

The clean local verification used an isolated MongoDB replica set and a production frontend build. Build the frontend before running Jest or the browser suite is skipped. Yab exercised creation, edit, activation, duplication, customer selection and the inspector's photo requirements using local fixtures. Real camera hardware, WhatsApp, live media delivery and payment settlement remain field checks.

## Component notes

- [Package setup and booking snapshots](reporting-checklists.md)
- [Exterior and diagram design](reporting-v2.md)
- [Tyres, measurements and manufacture year](reporting-v2-tyres.md)
- [Engine bay](reporting-v2-engine.md)
- [Cabin, guided drafts and video](reporting-v2-cabin.md)
- [Corrections and published history](reporting-revisions.md)
