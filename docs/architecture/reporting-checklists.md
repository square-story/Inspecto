# Inspection type setup and booking snapshots

## Workflow

Open **Admin → Inspection Types**. Search by name or customer highlight, filter by availability, or duplicate a package. A copy starts inactive and gets its own identity. The [editor](../../frontend/src/components/admin/InspectionTypeEditor.tsx) collects the settings in four steps.

| Step | Admin decision | Where it appears |
| --- | --- | --- |
| Details | Name, inspector fee, platform fee, estimated duration, highlights and public scope or exclusions | [Booking card and shared preview](../../frontend/src/components/InspectionTypeCard.tsx), booking review and inspector summary |
| Checklist | Start with nine standard sections and 45 checks, start blank, or adapt a copy. Reorder, add or remove checks and whole sections. Mark each check required or optional. | Customer coverage list and the inspector's ordered steps |
| Photos | Set the total minimum and label individual views as required. Leave other views as suggestions. | Customer preview, inspector photo guide and review validation |
| Review | Compare the customer preview with section counts and inspector requirements. Set availability and save. | Active packages appear in booking. Inactive packages remain editable in the catalogue. |

Use **Duplicate** for a different name or pricing plan. Existing package names stay read-only in the editor. A valid inactive package can be saved before launch. Incomplete setup stays in browser memory. Cancelling a changed form asks for confirmation. The inspector's report autosave is a separate workflow.

The two fees keep the existing ₹50–₹700 range per field and accept up to two decimal places. Booking displays the sum before wallet credit. Duration is a description and does not resize calendar slots. Coverage notes are public, so keep private team instructions out of them.

## Data and ownership

The [shared contract](../../backend/src/domain/reporting/package-schema.ts) runs in the admin client and the API. Edit the backend definition and run `bash backend/scripts/sync-diagrams.sh` to refresh the frontend copy. The [inspection type service](../../backend/src/services/inspection-type.service.ts) validates the allowed fields and uses the saved update timestamp to detect conflicting writes. The editor submits `expectedUpdatedAt` on edits and availability changes. Reload a stale package before reapplying changes. A type that has bookings cannot be deleted through the service. Deactivate it to stop new bookings.

The [booking service](../../backend/src/services/inspection.service.ts) loads the active type and saves its checklist in `Inspection.reportChecklist`. Booking callers cannot choose reporting requirements. Types without a custom checklist use the standard template at booking. Legacy inspections without a snapshot keep the original seven-section workflow.

- The snapshot holds section and check IDs, order, names, required flags, photo views, minimum photos and coverage notes. Existing bookings retain these values through package changes and report corrections.
- Stable IDs preserve identity during edits and reordering. The template permits 1–30 sections, 1–100 checks per section and 0–30 photo views. Restoration of a standard section retains its original ID, including the tyre workflow.
- The service assigns checklist revision 1 on creation and advances it when the checklist changes. Price, highlights and availability edits alone do not advance the checklist revision. Report format, draft revision and checklist revision are separate values.
- Fees remain on the live type. The existing settlement code reads current prices. Changing fees in place can affect unsettled bookings. To isolate a new price, duplicate the package and deactivate the previous one. This change does not alter payments.

## Inspector enforcement

The [step validator](../../frontend/src/features/inspection/report-steps.ts) and [publication checks](../../backend/src/domain/reporting/report-checklist.ts) use the booking snapshot. Inspectors can save incomplete drafts. Review and submission require every retained finding to be resolved. Required checks must stay in their booked section. A documented limitation is acceptable. Inspectors can remove optional items that do not apply.

A photo has one view label. The effective minimum is the larger of the configured count (default 1) and the number of required views. For example, requiring front and rear with a minimum of four means at least four stills, including a labelled front and a labelled rear view. Videos never count. **Take photo** and **Attach photos** remain available. Choose a label on each relevant photo to clear the missing-view list.

Use required views only when an inspector can reliably obtain them. There is no waiver for a required photo. Checking labels cannot verify what is visible in an image. Existing suggested views remain advisory unless explicitly marked required.

## Rollout and verification

Deploy the API before the browser. Older validators reject new checklist fields. Refresh open admin editors before changing packages. New checklist fields are optional and no database migration is required. Keep a reader that understands the new fields if rolling back.

The [database tests](../../backend/src/__tests__/report-transactions.test.ts) cover saved revisions, stale writes, booking isolation and deletion protection. The [built-client tests](../../backend/src/__tests__/report-editor-browser.test.ts) exercise creation, duplicate availability, customer selection and inspector evidence gates at phone width. Build the frontend before running Jest so the browser suite is included.

Yab testing used the built app, local inspection type controller and service, and a disposable MongoDB database. Test identities, vehicle context and a booked inspection were supplied locally. A package with 46 checks and two required views appeared in booking after activation. Its inactive copy stayed hidden. Changing the copy's duration left checklist revision 1 intact. No live booking, payment or production data was used.

A clean export of `3226e55` passed both TypeScript checks, the frontend production build and all 130 tests across 13 suites. Changed-file lint and documentation links passed. Vite retained warnings about the existing bundle size and browser data.
