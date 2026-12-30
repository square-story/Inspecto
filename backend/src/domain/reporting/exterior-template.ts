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

// All dimensions are in the same portrait-oriented vehicle coordinate system.
// Reflected side details keep the front at the top on both sides of the car.
export const exteriorViewBox = '0 0 460 405';
export const viewLabels = [
    { x: 68, text: 'LEFT' },
    { x: 230, text: 'FRONT ↑' },
    { x: 392, text: 'RIGHT' },
];

const ink = '#33475e';
const glass = '#4b637c';
const shine = '#90adbf';
const silver = '#c9d5df';
function detail(d: string, fill = 'none', stroke = ink, transform = '') {
    return { d, fill, stroke, transform };
}
function wheel(y: number) {
    return [
        detail('M27 0 a27 27 0 1 1 -54 0 a27 27 0 1 1 54 0', '#263445'),
        detail('M19 0 a19 19 0 1 1 -38 0 a19 19 0 1 1 38 0', silver),
        detail('M14 0 a14 14 0 1 1 -28 0 a14 14 0 1 1 28 0', glass),
        ...Array.from({ length: 5 }, (_, i) =>
            detail('M-3 0 L-2 -16 H2 L3 0Z', silver, 'none', `rotate(${i * 72})`),
        ),
        detail('M5 0 a5 5 0 1 1 -10 0 a5 5 0 1 1 10 0', '#f8fafc'),
    ].map((item) => ({
        ...item,
        transform: `translate(${y === 96 ? 28 : 31} ${y}) scale(.97 1) ${item.transform}`,
    }));
}
const sideDetails = [
    ...wheel(96),
    ...wheel(315),
    detail(
        'M27 131 V278 M33 136 V275 M73 75 Q81 151 80 217 T76 300 M69 160 V207 M69 236 V275',
        'none',
        '#a1b3c2',
    ),
    detail(
        'M89 142 L113 181 Q118 190 118 213 H86 Z M86 229 H118 Q118 261 108 284 L85 296 Z',
        glass,
    ),
    detail('M92 158 L108 184 L111 203 M91 236 H111 L108 257', 'none', shine),
    detail('M64 197 h5 v16 h-5z M64 265 h5 v15 h-5z M85 139 Q105 124 106 139 L88 152 Z', '#f8fafc'),
    detail('M60 44 L69 49 L75 67 Q61 60 60 44 Z', '#f8fafc'),
    detail('M50 382 L79 378 L82 363 L53 369 Z', '#bf7280'),
    detail('M156 156 Q153 235 155 317 L175 283 L175 195 Z', silver),
    detail('M161 177 L170 198 L170 231 H160 Z M160 237 H170 L170 280 L160 298 Z', glass),
    detail('M156 165 Q133 167 135 181 L157 177 Z', silver),
    detail('M163 76 L165 61 L192 77 L181 82 Z', '#fff'),
    detail('M166 346 L161 331 L188 339 L197 350 Z', '#bf7280'),
    detail('M178 93 L188 136 M184 202 V276', 'none', '#99aec0'),
];
export const exteriorDetails = [
    ...sideDetails,
    ...sideDetails.map((item) => ({
        ...item,
        transform: `translate(460 0) scale(-1 1) ${item.transform}`,
    })),
    detail(
        'M155 156 Q230 128 305 156 L285 195 Q230 181 175 195 Z M175 283 Q230 297 285 283 L305 317 Q230 338 155 317 Z',
        glass,
    ),
    detail(
        'M169 160 Q230 141 291 160 M180 187 Q230 176 280 187 M180 292 Q230 303 280 292 M170 311 Q230 325 290 311',
        'none',
        shine,
    ),
    detail('M193 75 H267 L261 81 H199 Z M197 384 Q230 389 263 384 L255 380 H205 Z', ink),
    detail(
        'M174 50 Q187 45 207 45 M253 45 Q273 45 286 50 M167 364 L201 368 M259 368 L293 364',
        'none',
        '#879db0',
    ),
];

export function exteriorDrawing(marks: readonly ExteriorMark[]) {
    const rows = exteriorRows(marks);
    return exteriorParts.map((part) => {
        const index = rows.findIndex((row) => row.part.id === part.id);
        const style = rows[index]?.style ?? exteriorPalette.unrecorded;
        return { ...part, ...{ condition: style.label, fill: style.fill, number: index + 1 } };
    });
}
