# Inspecto documentation

## Reporting system

Start with [Reporting system architecture](architecture/reporting-foundation.md) for the data model, API, lifecycle, compatibility rules, implementation checkpoints, and verification commands.

Implementation notes:

- [Inspector editor and evidence uploads](architecture/reporting-editor.md)
- [PDF and customer report delivery](architecture/reporting-delivery.md)
- [Inspection-type checklist snapshots](architecture/reporting-checklists.md)
- [Controlled report corrections](architecture/reporting-revisions.md)
- [Annotations and damage maps](architecture/reporting-visual-evidence.md)

The upgrade is committed on `feat/reporting-system-upgrade`. Deployments require a MongoDB replica set/Atlas and the configured Cloudinary preset/account. Local automated checks use isolated or stubbed services and do not modify production data.
