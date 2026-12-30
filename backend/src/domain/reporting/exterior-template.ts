// Canonical exterior-v1 definition. Run backend/scripts/sync-exterior.sh after changes.
// Keep this module dependency-free so both the PDF service and Vite can consume it.
export const exteriorConditions = [
    'original',
    'partially_repainted',
    'fully_repainted',
    'damaged',
] as const;
export const exteriorIssues = [
    'Scratch',
    'Dent',
    'Putty',
    'Rust',
    'Paint mismatch',
    'Replaced',
    'Cracked',
] as const;
export const exteriorPalette = {
    unrecorded: { label: 'Unrecorded', fill: '#e2e8f0' },
    original: { label: 'Original', fill: '#75d5ab' },
    partially_repainted: { label: 'Partially repainted', fill: '#ffedb6' },
    fully_repainted: { label: 'Fully repainted', fill: '#fba455' },
    damaged: { label: 'Damaged', fill: '#f97976' },
} as const;

function sides<S extends 'left' | 'right'>(side: S) {
    const mirror = side === 'right';
    const x = (n: number) => (mirror ? 460 - n : n);
    const transform = mirror ? 'translate(460 0) scale(-1 1)' : '';
    return [
        {
            id: `front-${side}-fender`,
            label: `Front-${side} fender`,
            x: x(52),
            y: 69,
            transform,
            path: 'M22 60 Q25 40 51 39 L69 46 Q78 51 83 70 L91 130 H23 V125 C67 124 67 65 22 68 Z',
        },
        {
            id: `front-${side}-door`,
            label: `Front-${side} door`,
            x: x(56),
            y: 174,
            transform,
            path: 'M23 130 H91 L119 178 Q125 191 125 221 H23 Z',
        },
        {
            id: `rear-${side}-door`,
            label: `Rear-${side} door`,
            x: x(56),
            y: 255,
            transform,
            path: 'M23 221 H125 Q126 267 113 290 L85 305 H60 Q45 280 23 281 Z',
        },
        {
            id: `rear-${side}-quarter`,
            label: `Rear-${side} quarter panel`,
            x: x(66),
            y: 339,
            transform,
            path: 'M113 290 L92 341 L84 371 Q81 386 59 387 L29 382 Q21 379 22 349 C53 350 66 326 60 305 H85 Z',
        },
    ] as const;
}

export const exteriorParts = [
    {
        id: 'front-bumper',
        label: 'Front bumper',
        x: 230,
        y: 56,
        transform: '',
        path: 'M152 79 L156 57 Q161 34 230 34 Q299 34 304 57 L308 79 L282 86 H178 Z',
    },
    {
        id: 'bonnet',
        label: 'Bonnet',
        x: 230,
        y: 113,
        transform: '',
        path: 'M152 79 L178 86 H282 L308 79 L305 156 Q230 128 155 156 Z',
    },
    {
        id: 'roof',
        label: 'Roof',
        x: 230,
        y: 238,
        transform: '',
        path: 'M175 195 Q230 181 285 195 L285 283 Q230 297 175 283 Z',
    },
    {
        id: 'boot',
        label: 'Boot / tailgate',
        x: 230,
        y: 331,
        transform: '',
        path: 'M155 317 Q230 338 305 317 L306 351 L278 355 H182 L154 351 Z',
    },
    {
        id: 'rear-bumper',
        label: 'Rear bumper',
        x: 230,
        y: 372,
        transform: '',
        path: 'M154 351 L182 355 H278 L306 351 L303 370 Q300 389 230 389 Q160 389 157 370 Z',
    },
    ...sides('left'),
    ...sides('right'),
] as const;
export type ExteriorPart = (typeof exteriorParts)[number]['id'];
export interface ExteriorMark {
    part: ExteriorPart;
    condition: (typeof exteriorConditions)[number];
    issues: (typeof exteriorIssues)[number][];
    note?: string;
    photoIds: string[];
}
export interface ExteriorAssessment {
    template: 'exterior-v1';
    marks: ExteriorMark[];
}

export function exteriorRows(marks: readonly ExteriorMark[]) {
    return exteriorParts.flatMap((part) => {
        const mark = marks.find((item) => item.part === part.id);
        return mark ? [{ part, mark, style: exteriorPalette[mark.condition] }] : [];
    });
}
