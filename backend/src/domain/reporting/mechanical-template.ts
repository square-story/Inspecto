// Shared mechanical assessment vocabulary. Run backend/scripts/sync-diagrams.sh after changes.
export const mechanicalConditions = ['ok', 'attention', 'repair_needed', 'faulty'] as const;
export const mechanicalPalette = {
    unrecorded: { label: 'Unrecorded', fill: '#e2e8f0' },
    ok: { label: 'OK', fill: '#75d5ab' },
    attention: { label: 'Attention', fill: '#ffdf84' },
    repair_needed: { label: 'Repair needed', fill: '#fba455' },
    faulty: { label: 'Faulty', fill: '#f97976' },
} as const;
