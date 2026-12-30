// Canonical tyres-v1 definition. Run backend/scripts/sync-diagrams.sh after changes.
export const tyreConditions = ['ok', 'attention', 'repair_needed', 'faulty'] as const;
export const tyrePalette = {
    unrecorded: { label: 'Unrecorded', fill: '#e2e8f0' },
    ok: { label: 'OK', fill: '#75d5ab' },
    attention: { label: 'Attention', fill: '#ffdf84' },
    repair_needed: { label: 'Repair needed', fill: '#fba455' },
    faulty: { label: 'Faulty', fill: '#f97976' },
} as const;
export const tyreIssues = [
    'Low tread',
    'Uneven wear',
    'Cracked',
    'Puncture repair',
    'Rim bent',
    'Rim scratch',
] as const;
export const rimIssues = ['Cracked', 'Rim bent', 'Rim scratch'] as const;

function wheel<P extends string>(id: P, label: string, x: number, y: number) {
    return {
        id,
        label,
        x,
        y,
        transform: `translate(${x} ${y})`,
        path: 'M-24 -56 H24 Q36 -56 36 -42 V42 Q36 56 24 56 H-24 Q-36 56 -36 42 V-42 Q-36 -56 -24 -56Z',
    };
}
function roundPart<P extends string>(id: P, label: string, x: number) {
    return {
        id,
        label,
        x,
        y: 418,
        transform: `translate(${x} 418)`,
        path: 'M-48 0 a48 48 0 1 0 96 0 a48 48 0 1 0 -96 0',
    };
}
export const tyreParts = [
    wheel('front-left', 'Front-left tyre', 65, 106),
    wheel('front-right', 'Front-right tyre', 375, 106),
    wheel('rear-left', 'Rear-left tyre', 65, 277),
    wheel('rear-right', 'Rear-right tyre', 375, 277),
    roundPart('spare', 'Spare tyre', 115),
    roundPart('rims', 'Wheel rims', 325),
] as const;
export type TyrePart = (typeof tyreParts)[number]['id'];
export interface TyreReadings {
    treadDepthMm?: number;
    pressurePsi?: number;
}
export interface TyreMark extends TyreReadings {
    part: TyrePart;
    condition: (typeof tyreConditions)[number];
    issues: (typeof tyreIssues)[number][];
    note?: string;
    photoIds: string[];
}
export interface TyreAssessment {
    template: 'tyres-v1';
    marks: TyreMark[];
}
export function tyreReadingText(mark: TyreReadings) {
    return [
        mark.treadDepthMm !== undefined ? `Tread depth ${mark.treadDepthMm} mm` : '',
        mark.pressurePsi !== undefined ? `Pressure ${mark.pressurePsi} PSI` : '',
    ]
        .filter(Boolean)
        .join(' · ');
}
export const tyreLabels = [
    { x: 220, y: 20, text: 'FRONT ↑' },
    { x: 65, y: 36, text: 'Front left' },
    { x: 375, y: 36, text: 'Front right' },
    { x: 65, y: 207, text: 'Rear left' },
    { x: 375, y: 207, text: 'Rear right' },
    { x: 115, y: 488, text: 'Spare tyre' },
    { x: 325, y: 488, text: 'Wheel rims' },
];
const ink = '#33475e';
function detail(d: string, fill = 'none', stroke = ink, transform = '') {
    return { d, fill, stroke, transform };
}
function tread(transform: string) {
    return [
        detail('M-18 -55 V55 M18 -55 V55 M-5 -55 V55 M5 -55 V55', 'none', '#627589', transform),
        ...Array.from({ length: 8 }, (_, i) =>
            detail(
                'M-35 -5 L-19 1 M-17 1 L-6 6 M35 -5 L19 1 M17 1 L6 6',
                'none',
                '#627589',
                `${transform} translate(0 ${i * 13 - 46})`,
            ),
        ),
    ];
}
const silver = '#cbd5e1';
const glass = '#506980';
export const tyreDetails = [
    detail('M101 99 H339 V113 H101 Z M101 270 H339 V284 H101Z', silver),
    detail(
        'M144 89 Q145 47 168 42 Q220 29 272 42 Q295 47 296 89 L296 315 Q296 343 277 347 Q220 359 163 347 Q144 343 144 315Z',
        '#f1f5f9',
    ),
    detail(
        'M152 128 Q220 105 288 128 L269 164 Q220 153 171 164Z M171 253 Q220 265 269 253 L286 292 Q220 307 154 292Z',
        glass,
    ),
    detail(
        'M153 139 L166 165 V206 H152Z M152 212 H166 V251 L153 279Z M287 139 L274 165 V206 H288Z M288 212 H274 V251 L287 279Z',
        glass,
    ),
    detail('M172 169 Q220 159 268 169 V247 Q220 258 172 247Z', '#dbe5ef', '#94a3b8'),
    detail('M152 132 Q125 137 130 147 L152 143Z M288 132 Q315 137 310 147 L288 143Z', silver),
    detail('M153 75 L158 57 L187 71 L183 77Z M287 75 L282 57 L253 71 L257 77Z', 'white'),
    detail('M154 327 L182 325 L187 336 L158 335Z M286 327 L258 325 L253 336 L282 335Z', '#b77a80'),
    detail(
        'M164 83 L174 112 M276 83 L266 112 M156 303 Q220 315 284 303 M193 51 H247 M195 340 H245',
        'none',
        '#94a3b8',
    ),
    detail('M16 359 H424', 'none', '#cbd5e1'),
    ...tyreParts.slice(0, 4).flatMap((part) => tread(part.transform)),
    ...Array.from({ length: 24 }, (_, i) =>
        detail('M-2 -47 L2 -39', 'none', ink, `translate(115 418) rotate(${15 * i})`),
    ),
    detail('M86 418 a29 29 0 1 0 58 0 a29 29 0 1 0 -58 0', silver),
    detail('M284 418 a41 41 0 1 0 82 0 a41 41 0 1 0 -82 0'),
    ...Array.from({ length: 7 }, (_, i) =>
        detail(
            'M-5 -20 L-11 -35 Q0 -40 11 -35 L5 -20Z',
            glass,
            ink,
            `translate(325 418) rotate(${(i * 360) / 7})`,
        ),
    ),
    ...[115, 325].map((x) =>
        detail('M-16 0 a16 16 0 1 0 32 0 a16 16 0 1 0 -32 0', 'none', ink, `translate(${x} 418)`),
    ),
];
