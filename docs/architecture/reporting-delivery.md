# Reporting delivery and publication

Stage: structured publication enabled after upgrading both the online reader and PDF renderer.

## One representation for old and new reports

Both delivery paths consume sections, findings, measurements, and photo metadata. Old fixed ratings are projected into findings without inventing severity or linking general photos to components. Existing downloaded PDFs are untouched; new PDF generation uses the new layout for either format.

The online document component is also the inspector's final review preview. It presents the inspector's explicit outcome, counts of urgent findings and limitations, prioritized actions, section navigation, measurements, per-finding evidence, and an unlinked-photo gallery. Labels carry meaning independently of color. There is no synthetic overall score.

## PDF rendering

`report-html.ts` is a pure, independently tested renderer. All inspector-authored text is HTML escaped. The template uses local system fonts, repeats table headings, avoids splitting photos from captions, and includes report identity, revision, and page numbers. JavaScript is disabled in Puppeteer, and the page is prevented from making network requests.

Images are fetched on the server from URLs generated with the configured Cloudinary account, resized to JPEG, and embedded as data URLs. Fetches reject unexpected origins, redirects, invalid references, oversized responses, and long waits. Four images are fetched at once, with a 4 MB per-image limit and a 40 MB total embedding budget. Failed or over-budget photos remain explicit placeholders with captions and references. Downloaded PDFs do not depend on expiring photo links.

The browser always closes in a finally block. A generation failure leaves a retryable draft. A missing image does not fail the entire report; inspectors must review the delivered evidence if an asset is unavailable.

## Final submission contract

Format 2 submission requires positive mileage, fuel level, an explicit inspector outcome, at least one photo, at least one section, a finding in every section, and no pending findings. Existing content validation enforces conditions, limitation reasons, urgent observations/actions, and valid evidence references. Fixed condition fields are not required or synthesized for structured reports.

The publication gate introduced in the foundation is removed. The version check, assigned-inspector check, publication lease, and payout settlement protections remain active for both formats.

## Verification boundary

Automated tests render real PDFs in installed Chromium, including missing-image handling, alongside escaping, old-format compatibility, structured completeness, and publication failure tests. Live Cloudinary authorization and production MongoDB transactions still require a configured integration environment. Neither production data nor paid cloud resources are modified by the tests.

## Legacy failure recovery update

Old reports marked completed before PDF/payment finalization can remain attached to confirmed inspections without a PDF. Assigned-inspector reads expose these as recoverable failed drafts. Conditional report saves permit that specific recovery case. Wallet settlement reconciles existing completed EARNED/PLATFORM_FEE transactions by inspection reference inside the transaction, crediting only missing legs before setting `payoutSettled`. Tests verify partial legacy payouts are not credited twice and that either wallet failure rolls back the marker and both writes.
