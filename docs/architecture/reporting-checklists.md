# Inspection checklist snapshots

Admins can configure report sections and named required/optional checks on inspection types. The server validates identifiers, counts, labels, and duplicate IDs, and advances the checklist version on updates. The admin form presents section/check controls rather than raw configuration data.

When an inspection is booked, the server copies the current checklist into `Inspection.reportChecklist`. The copy is written after client fields, so clients cannot choose their own booking requirements. Later type edits affect future bookings only. Legacy bookings without a snapshot keep the original seven-section reporting flow; they are not silently assigned newly configured requirements.

The inspector editor initializes from the snapshot, retaining its section/item IDs as finding IDs. Required findings cannot be removed through the normal controls. The publication service independently checks that every required snapshot item is still present and assessed or documented as an inspection limitation. Client changes cannot bypass those requirements. Optional pending items must be completed or removed before submission.

Checklist versions describe requirements; report format versions describe data representation; report versions protect individual saves. These counters have separate meanings.

Suggested photo coverage is carried with the snapshot and remains advisory. Future required-photo policies should store their own requirements and explicit inability reasons rather than infer coverage from image counts.
