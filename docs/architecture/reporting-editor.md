# Structured report editor

Status: editor, evidence workflow, and shared delivery preview implemented.

## Data ownership

React Hook Form owns the report draft. Sections and findings use field arrays with stable domain IDs separate from React Hook Form's rendering keys. The API client depends on the report contract, not a page component. Initial values come from a fresh inspection read rather than potentially stale Redux lists.

Old draft ratings are projected into structured findings only when present. New findings start pending; the inspector must assess them or record a limitation before publication. Existing photos remain in the general gallery until explicitly linked. Condition and action priority remain separate.

## Draft lifecycle

Valid drafts save after 15 seconds of inactivity. Each edit restarts the timer. Text composition and pending evidence work suspend it until a fresh idle period. Manual save remains available when evidence is ready.

Background saves keep inputs editable. The response acknowledges only its submitted snapshot. Edits made during a request retain their dirty state and recovery data against the acknowledged revision, ready for the next save.

Every request supplies the last acknowledged report version. A stale save pauses editing and asks the inspector to reload. Publication failures also require reloading because the server may already have saved a new version. Pending uploads prevent saves/submission. Navigation and tab closure warn about unsaved data.

Session storage retains form data for recovery in the same tab; it stores no image bytes. Restore rejects a draft from another server revision. Storage failure does not prevent server saves. This is not offline synchronization.

## Evidence lifecycle

The form offers camera capture and multi-file attachment. Only JPEG, PNG, and WebP files up to 10 MB are accepted; a report supports up to 100 images. Images are decoded with their orientation, resized to a maximum 1920-pixel edge, and uploaded sequentially as JPEG. Inspectors must check tiny markings remain readable. Upload entries show progress, retain failed files for retry, and do not re-upload successes. Appending completed uploads leaves keyboard focus on the field being edited. Native file selection supplies a fallback when camera capture is unavailable.

Each uploaded image has a caption, category, location, and stable photo ID. Images can be reordered. Removing an image also removes its finding references. A single image may support several findings. Signed image previews can be opened at full size.

The existing unsigned Cloudinary upload preset remains in use. Dedicated signed uploads, server-side asset ownership verification, automatic orphan cleanup, and offline uploads require separate media infrastructure work.

## Form validation

Structural errors are displayed at fields. Review adds completion checks for mileage, fuel level, explicit outcome, evidence, empty sections, pending findings, limitations, and urgent actions. Server validation remains authoritative. Measurement values have explicit units; no automatic safety thresholds are applied.

No diagnosis, severity, pass/fail decision, or condition is generated automatically. Suggested photo coverage is guidance, not an assertion that every shot was captured.

## Visual workflow update

Evidence capture/attachment is available directly from findings and links successful uploads by stable finding ID. Replacement preserves associations. Suggested-shot tags show advisory coverage. Annotation tools preserve originals, and optional damage markers appear in the shared review/customer document. Review messages link to the fields requiring attention. Draft validation mirrors the server's item rules; incomplete measurement values remain blank rather than receiving an invented reading.

### Live capture

Take photo opens a video-only MediaDevices stream in a dialog, preferring the rear camera. A shutter frame becomes a local JPEG. Retake discards the frame and restarts the camera. Use photo enters the same validation, queue and finding-link path as file attachments. Neither opening the camera nor taking a preview uploads anything. Capture, cancellation, navigation and late permission responses release the stream. The preview URL is revoked on disposal.

Camera access requires a secure origin (HTTPS or localhost) and browser permission. Permission failures offer retry and explain the separate Attach photos option. The camera dialog, annotation editor, replacements and pending queue all block report submission and pause autosave.
