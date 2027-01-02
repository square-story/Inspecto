# Inspecto documentation

## Reporting system

[Mobile reporting workflow](architecture/reporting-v2-mobile.md) covers quick ratings, diagram evidence, photo uploads and dashboard navigation.

[Inspection type builder and reporting V2 release](architecture/reporting-v2-release.md) connects admin setup, booking snapshots, guided inspections, media, customer delivery and rollback.

[Reporting V2 architecture and exterior condition workflow](architecture/reporting-v2.md) covers the first visual inspection feature, its data contract, verification and later phases.

Start with the [reporting release architecture and rollout guide](architecture/reporting-release.md) for release scope, data flow, deployment checks, failure recovery and rollback.

See [Reporting system architecture](architecture/reporting-foundation.md) for the data model, API, lifecycle, compatibility rules, implementation checkpoints, and verification commands.

Implementation notes:

- [Reporting V2 · Cabin, guided inspections and video](architecture/reporting-v2-cabin.md)
- [Reporting V2 · Engine bay](architecture/reporting-v2-engine.md)
- [Reporting V2 · Tyres & Wheels](architecture/reporting-v2-tyres.md)
- [Inspector editor and evidence uploads](architecture/reporting-editor.md)
- [PDF and customer report delivery](architecture/reporting-delivery.md)
- [Inspection type setup and booking snapshots](architecture/reporting-checklists.md)
- [Controlled report corrections](architecture/reporting-revisions.md)
- [Annotations and damage maps](architecture/reporting-visual-evidence.md)

Deployments require a MongoDB replica set/Atlas and the configured Cloudinary preset/account. Local automated checks use isolated or stubbed services and do not modify production data.
