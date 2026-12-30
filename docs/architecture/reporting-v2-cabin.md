# Reporting V2 · Interior, guided inspections and online evidence

## 1. Decisions

The [reference report](https://dubai.dubizzle.com/motors/services/inspection/reports/dubizzle-8291e650-3b9e-4f47-9265-f34f7e2d1491) groups the vehicle facts, section summary, numbered defects and photos with a video gallery. Inspecto will show the actual count of assessments, recorded issues and limitations. A completion count describes coverage. It cannot establish a vehicle quality score. Keep the inspector's outcome and explicit recommendations prominent.

The booking's checklist snapshot governs the work. Expand the default for new bookings with component-level checks, including the cabin, electrical equipment, engine, running gear, structure and road test. Preserve purchased packages, custom checks, existing drafts and legacy ratings. A diagram can record several defects for one check. Checking a component on the diagram never silently passes a checklist item.

## 2. Interior and cabin

Use an optional format 2 `content.cabin` assessment with template `cabin-v1`. The top view faces forward. Labels identify the driver and passenger by role. The ten selectable regions cover driver seat, front passenger seat, rear seat, dashboard, steering wheel, centre console, roof lining, door trims, carpet / floor and AC vents / controls. Roof and floor use separate labelled areas so a seat cannot hide their targets.

A mark stores the stable part ID, one of `ok`, `attention`, `repair_needed` or `faulty`, distinct issues, an optional 2,000-character note and linked report photo IDs. Issues are Torn, Stained, Broken, Not working, Loose, Worn and Bad smell. Badge order comes from the template. Both the online report and A4 renderer omit unmarked diagrams. The registry handles photo cleanup and old-client replacement. Clearing a mark retains the original images. Run `backend/scripts/sync-diagrams.sh` after editing canonical definitions.

## 3. Step transitions and recovery

| Step | Requirements to advance |
| --- | --- |
| Details | Positive finite mileage and a fuel level |
| Diagrams | Optional marks, each with a condition. Close the sheet and finish pending evidence work. |
| Each booking section | Section and finding names, at least one finding, an assessment or documented limitation for every retained item. Assessed items need a condition. Uninspected items need a reason. Urgent observations need an action. Measurements require a label, numeric value and unit. |
| Outcome | At least one photo, overall pass or fail and no unresolved earlier checks |
| Review | Revalidate the full report and explicitly confirm publication |

Keep the photo camera and file picker available on every editing step. Each recorded component and finding also has direct evidence actions. Preserve the 15-second idle delay and pause saving during capture, upload, annotation, composition and sheet editing. Next validates the current stage and saves a versioned draft with the destination. Advance on server acknowledgement. Show missing fields with links. Keep Previous available without forcing an inspector to finish the current section.

Store the current step and completed keys inside the draft content. Use stable section IDs, never list offsets. Recalculate validity after edits and reload. Ignore missing or stale keys. Progress is navigation metadata only. The server independently checks the full content and booking snapshot before publication. A conflict requires reload. Discard navigation metadata at publication.

## 4. Video and delivery

Accept optional short MP4, MOV or WebM evidence separately from stills. A video cannot satisfy the photo requirement. Use a bounded authenticated upload for the assigned inspector. Generate the media key on the server under the inspection ID. Store key and caption only. Resolve playback through access checks for the assigned inspector or the booking owner viewing published or archived evidence. Keep media controls inline, with on-demand playback and a visible failure state. Print captions and direct readers to the online report. Never embed a playback credential in the PDF.

## 5. Rollout

Deploy the API before the editor. Preserve new content on rollback. Check the media provider configuration and proxy body limit before field use. Test on a phone with a real booking, camera permissions, an interrupted upload, a second-device resume, publication and a correction. Automated checks cover schema parity, an isolated database, draft conflicts, navigation, evidence, review and A4 output.

## 6. Implementation record

### Cabin

[The cabin template](../../backend/src/domain/reporting/cabin-template.ts) has separate visual paths and hit areas. The two door strips map to one observation. The shared engine and cabin validator runs in both applications. All 20 focused contract checks passed. A print preview with all ten badges showed that the original door caption overlapped a trim strip. The caption now sits below it.

### Booking checklist

[The standard checklist](../../backend/src/domain/reporting/standard-checklist.ts) supplies 45 checks in nine sections. Each road wheel has its own inspection item. Version 2 applies at booking only when the package has no custom checklist. Existing checklists and seven-field legacy conversions retain their original identifiers. Freeze the order of this default when publishing future versions because item keys include a sequence number.

### Guided drafts

[Step validation](../../frontend/src/features/inspection/report-steps.ts) combines the existing form schema, completion rules and booking checklist. The saved keys under `content.progress` are capped at 32 completed stages (details, diagrams and up to 30 sections). Only the valid completed prefix unlocks later steps. The [editor](../../frontend/src/pages/inspector/InspectionReport.tsx) saves the destination with the report revision. If an unfinished measurement or conditional field cannot pass the strict draft schema, Previous keeps those edits in the open form and warns that they are unsaved. Finish the field before leaving the page. Review replaces the editing controls. Continue editing returns to the outcome screen. The API strips progress before publication.

The 390 × 844 regression exercised invalid mileage, all ten cabin centres, a simulated seat photo, reload on the saved checklist section, a missing measurement, Previous and numbered review. Registering empty optional controls initially triggered a false unload warning. Dirty checking now compares serializable values. The reload passed without accepting a warning.

### Video storage and permissions

The API accepts a raw video body up to 25 MiB per request on `POST /inspections/:inspectionId/report-videos`. [ReportService](../../backend/src/services/report.service.ts) checks the assigned inspector and editing status before uploading to Cloudinary as an authenticated video. The server generates a UUID under an inspection-specific path. Keep at most five IDs and captions in a report. Omitted videos survive legacy replacements. An explicit empty list clears the associations. Uploaded files are retained independently because archived reports can still reference them. Removing a clip or abandoning a draft can leave an unreferenced upload.

The player requests `GET /inspections/:inspectionId/report-videos/:clipId` on demand. Owners can request only published or archived IDs from their own booking. Assigned inspectors can preview uploads before saving. Treat the provider-signed playback URL as sensitive. Access is checked at issuance and a copied URL may remain usable. No URL is persisted in the report or printed in the PDF. Verify authenticated video delivery and MP4 transformation on the target Cloudinary account. The server buffers uploads, so provision for the allowed size per concurrent request.

### Video capture and review

[ReportVideoEditor](../../frontend/src/components/inspector/ReportVideoEditor.tsx) provides separate recording and attachment inputs. Recording requests the device camera through the mobile browser. Browser support determines the chooser. The existing photo camera and file input remain independent. [ReportVideo](../../frontend/src/components/reports/ReportVideo.tsx) retrieves the playback URL only on request, uses inline controls and offers a retry on failure. A phone-width regression created a silent WebM clip, held the upload pending, checked the navigation lock, saved its caption, reloaded the draft and verified advancing playback time. Transport and Cloudinary were simulated.

### Customer report

The existing dashboard report URL retains its user role guard and opens a dedicated vehicle report without the account settings sidebar. [ReportOverview](../../frontend/src/components/reports/ReportOverview.tsx) shows the inspector outcome, revision, checklist coverage and links to priority actions, inspection limits, video clips and a sequential photo gallery. Each checklist bar has one segment per finding. A condition determines its colour. The text gives assessed, fair and poor counts, and the full list includes each rating in words. Uninspected and inapplicable items have separate counts. Diagram marks are excluded from checklist totals.

The 390 × 844 customer test exercised nine sections with 43 assessed checks, one documented limitation and one inapplicable item. It checked horizontal fit, switching photos, urgent actions, cabin checklist navigation and a link to the archived driver seat observation.
