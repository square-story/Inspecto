# Reporting V2 on a phone

## Inspector workflow

An inspector can record a dent on a door once, attach two pictures in the same sheet and then rate the door check in one tap. The exterior step displays a numbered summary of the diagram findings. The inspector can refer to the original note and evidence count without copying the note into a checklist field.

The checklist and diagram answer different questions. A damaged door describes a specific panel. The booked check also covers the bonnet and boot. The inspector still chooses a result for each check. Recording one panel never completes a checklist item automatically.

## Checklist and navigation

[ReportFindingEditor](../../frontend/src/components/inspector/ReportFindingEditor.tsx) uses the form's existing finding IDs and values. The step shows the number of valid, answered checks. [Report steps](../../frontend/src/features/inspection/report-steps.ts) remain authoritative for advancement, including package requirements and incomplete fields.

| Inspector action | Form behavior |
| --- | --- |
| Choose Excellent, Good, Fair or Poor | Set the assessed outcome and condition together. Keep any priority already chosen for the assessment. |
| Choose N/A | Record the not-applicable outcome and clear the condition, priority and previous limitation reason. |
| Choose Not inspected | Clear the condition and priority. Show the required reason and block Next until supplied. |
| Open Details | Edit notes, priority, measurements and evidence links. An urgent priority requires an observation and a recommended action. |
| Reset assessment | Return to pending. Keep notes, measurements and evidence. |
| Follow a missing-field link | Reveal any collapsed editor before focusing the target. The footer reserves scroll space for the focused control. |

Package-required rows use the existing check name. Custom findings keep their name and removal controls. Standard sections use stable IDs to find the matching template. Exterior and engine use their own names, tyres use `section-tires` and cabin uses `section-interior`. A custom section name alone never links a diagram. The diagram scene supplies numbering, conditions, issues and readings. For mapped required checks, existing location data remains editable and an empty second location editor stays hidden.

On small screens, the step bar scrolls horizontally and centers the current step when it changes. The inspector can revisit a completed step. The inspector and admin dashboard menus close on mobile selection, including a second selection of the current route. Desktop sidebar state stays independent.

## Photo lifecycle

[DiagramEditor](../../frontend/src/components/inspector/DiagramEditor.tsx) uses one bottom sheet for all four diagrams and the tyre year table. Its header and actions stay outside the scrolling body. The sheet follows the visual viewport when a keyboard reduces the visible area. It reuses the application's Radix focus and dismissal behavior.

1. **Select evidence.** [PartPhotos](../../frontend/src/components/inspector/PartPhotos.tsx) can open the existing camera, accept multiple local files or toggle photos already in the report. Captured and selected files stay in memory. Preview URLs are released on removal or unmount. The shared validator accepts JPEG, PNG and WebP up to 10 MB each and checks the 100-photo report limit.
2. **Save the part.** Validate the condition and any tyre readings. Write the mark into the working form before starting the uploads. Cancel discards the pending selection. Clearing a mark retains previously uploaded evidence.
3. **Upload and link.** [ReportEvidenceEditor](../../frontend/src/components/inspector/ReportEvidenceEditor.tsx) carries the diagram kind and part ID, or finding ID, with each queued file. It appends each successful photo to the report once, then adds its ID to the destination. A failed upload keeps the destination for retry. Removing a failed file leaves successful uploads intact.
4. **Save the draft.** [InspectionReport](../../frontend/src/pages/inspector/InspectionReport.tsx) pauses autosave and advancement while a sheet or upload is pending. The inspector can follow the footer link to resolve failures. A saved part changes the working form. Only the versioned draft response confirms server persistence. Reloading before save can lose local selections.
5. **Manage photos.** The main gallery keeps capture and attachment visible. Each numbered thumbnail opens replacement, annotation, captions, ordering and removal. Required view labels remain available with the editor closed. A linked panel photo counts toward the report total once. A named view requirement still needs its label.

## Compatibility and verification

The existing report format, checklist snapshots, media IDs, publication flow, PDF and customer rendering all stay compatible. Rollback only requires the previous frontend build. Uploaded images and saved draft links use the existing storage contract.

Build the frontend before running the [browser suite](../../backend/src/__tests__/report-editor-browser.test.ts). It serves the production bundle with fixture responses. Regression cases cover the standard five-check exterior step, direct diagram taps, camera and file staging, cancellation, viewport changes, required reasons, urgent notes, saved navigation, photo annotation and sidebar dismissal. The camera uses a simulated stream. Physical device checks should include keyboard behavior, camera permission, retakes, gallery selection and an interrupted upload over a mobile network.
