# Controlled report corrections

Submitted reports are immutable through the normal save endpoint. An assigned inspector starts a correction explicitly with a nonblank reason and expected report version. A MongoDB transaction archives the published report in `ReportRevision`, copies it into `Inspection.publishedReport`, and creates a new draft with an incremented version. The archive has a unique inspection/version index.

A separate archive collection avoids repeatedly growing the inspection document with historical copies. Each archived record includes its report/PDF, version, actor, reason, and creation date. The API permits only the assigned inspector or owning user to read that history. There are no edit/delete archive endpoints.

The inspection remains completed during a correction. Customer reads serve the latest published snapshot while the inspector sees the draft. Republishing switches the current report only after its new PDF is ready. A failed correction publication leaves the prior published document available. Historical PDF URLs stay tied to their historical revisions.

Previously completed inspections retain their payout settlement marker; publishing corrections never credits earnings again. The publication lease and version checks apply to correction drafts too. Starting a correction on a legacy completed inspection marks its already-processed payout as settled.

Routes:

- `POST /inspections/:inspectionId/report-revisions` accepts `expectedVersion` and `reason`.
- `GET /inspections/:inspectionId/report-revisions` returns authorized archived snapshots.

The inspector inspection list now includes completed inspections so corrections can be reached without manually constructing a URL. Both customer and inspector views show revision history. A correction is an amendment to the same inspection, not a new inspection or payment.

History is paginated using `page` and `limit` (default 10, maximum 50). The online history panel loads older pages explicitly rather than downloading every archived snapshot at once.
