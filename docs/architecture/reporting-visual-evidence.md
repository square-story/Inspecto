# Visual evidence tools

## Photo replacement and annotations

Replacing a photo preserves its stable photo ID and finding associations. The existing reference is only changed after a successful upload. Replacement failure leaves the existing evidence intact.

Annotations are drawn on a canvas loaded from the signed original image. Inspectors can draw arrows, ellipses, rectangles, or text, undo changes, and reset before saving. The annotated image is uploaded as a new asset; the original public ID is retained in photo metadata. Online readers expose the original separately, and PDF captions identify annotated evidence. Subsequent annotation sessions start from the retained original rather than repeatedly drawing over compressed annotations.

Annotation is optional, with captions and observations available as accessible text alternatives. In-progress annotation blocks report save/submission, avoiding a publication that silently omits a pending annotation. A failed annotation upload keeps the original and permits retry. Original media is never deleted by replacement or report editing; an asset-retention/cleanup policy remains an operational concern.

## Damage map

Each finding can carry one optional normalized x/y marker on a top-view vehicle schematic. Coordinates are finite and constrained to 0–100 on both axes. Markers are rendered with numbered labels in online documents and PDFs, with a finding legend. Clicking accounts for SVG scaling and centered letterboxing. Keyboard users can place a central marker and adjust it with arrow keys, or use the text location field.

The map is schematic, not a vehicle-specific body diagram or measurement. It does not infer damage severity, vehicle dimensions, or exact geometry. Inspectors retain responsibility for the location description and evidence.

Capture and attachment can also be opened directly from a finding. Upload entries retain the target finding's stable ID, so successful uploads are linked automatically even if other findings are reordered. If the finding is removed during upload, its photo remains in the general gallery rather than being attached to a different item. Suggested-shot tags show advisory coverage and missing shots without inferring coverage from photo count.

### Annotation gestures

The editor displays one drawing surface in place of the preview. It captures the primary pointer and shows an in-progress mark. On release it copies the coordinates into a completed mark before clearing the gesture. This keeps deferred React updates independent of mutable pointer state. Lost capture discards the preview. Empty labels and accidental taps cannot create invisible marks. Only completed marks can be saved.
