// Canonical cabin-v1 schematic. Run backend/scripts/sync-diagrams.sh after changes.
import type { mechanicalConditions } from './mechanical-template';

export const cabinIssues = [
    'Torn',
    'Stained',
    'Broken',
    'Not working',
    'Loose',
    'Worn',
    'Bad smell',
] as const;
function region<T extends string>(
    id: T,
    label: string,
    short: string,
    x: number,
    y: number,
    baseline: number,
    path: string,
    hitPath: string,
) {
    return {
        id,
        label,
        x,
        y,
        path,
        hitPath,
        transform: '',
        caption: { x, y: baseline, text: short },
    };
}
const seat = (x: number) =>
    `M${x - 42} 242 q0 -18 18 -18 h48 q18 0 18 18 v75 q0 16 -16 16 h-52 q-16 0 -16 -16Z`;
export const cabinParts = [
    region(
        'driver-seat',
        'Driver seat',
        'Driver',
        117,
        275,
        353,
        seat(117),
        'M65 218 H169 V359 H65Z',
    ),
    region(
        'passenger-seat',
        'Front passenger seat',
        'Passenger',
        323,
        275,
        353,
        seat(323),
        'M271 218 H375 V359 H271Z',
    ),
    region(
        'rear-seat',
        'Rear seat',
        'Rear seat',
        220,
        408,
        471,
        'M77 386 Q77 369 94 369 H346 Q363 369 363 386 V434 Q363 451 346 451 H94 Q77 451 77 434Z',
        'M68 364 H372 V476 H68Z',
    ),
    region(
        'dashboard',
        'Dashboard',
        'Dashboard',
        220,
        65,
        115,
        'M60 96 Q64 31 220 31 Q376 31 380 96 H292 L275 85 H165 L148 96Z',
        'M52 27 H388 V120 H52Z',
    ),
    region(
        'steering-wheel',
        'Steering wheel',
        'Steering',
        117,
        161,
        212,
        'M81 161 a36 36 0 1 0 72 0 a36 36 0 1 0 -72 0',
        'M66 121 H168 V216 H66Z',
    ),
    region(
        'centre-console',
        'Centre console',
        'Console',
        220,
        275,
        353,
        'M188 225 H252 L246 322 Q246 334 234 334 H206 Q194 334 194 322Z',
        'M173 219 H267 V359 H173Z',
    ),
    region(
        'roof-lining',
        'Roof lining',
        'Roof lining',
        114,
        522,
        576,
        'M28 554 L46 497 Q114 478 182 497 L200 554Z',
        'M16 484 H210 V584 H16Z',
    ),
    region(
        'door-trims',
        'Door trims',
        'Doors',
        34,
        274,
        459,
        'M12 194 L55 164 V430 L12 403Z M428 194 L385 164 V430 L428 403Z',
        'M3 155 H63 V465 H3Z M377 155 H437 V435 H377Z',
    ),
    region(
        'floor',
        'Carpet / floor',
        'Carpet / floor',
        326,
        522,
        576,
        'M249 493 H304 L314 510 H338 L348 493 H403 V554 H249Z',
        'M230 484 H424 V584 H230Z',
    ),
    region(
        'ac-controls',
        'AC vents & controls',
        'AC controls',
        287,
        161,
        212,
        'M208 127 H366 V192 H208Z',
        'M193 121 H375 V216 H193Z',
    ),
] as const;
export type CabinPart = (typeof cabinParts)[number]['id'];
export interface CabinMark {
    part: CabinPart;
    condition: (typeof mechanicalConditions)[number];
    issues: (typeof cabinIssues)[number][];
    note?: string;
    photoIds: string[];
}
export interface CabinAssessment {
    template: 'cabin-v1';
    marks: CabinMark[];
}
export const cabinLabels = [
    { x: 220, y: 20, text: 'FRONT ↑' },
    ...cabinParts.map((part) => part.caption),
];
function line(d: string, fill = 'none', transform = '', stroke = '#445971') {
    return { d, fill, transform, stroke };
}
function circle(x: number, y: number, r: number) {
    return line(`M${x - r} ${y} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 -${2 * r} 0`);
}
export const cabinDetails = [
    line(
        'M31 179 Q22 74 87 40 M409 179 Q418 74 353 40 M66 458 Q86 475 148 475 M408 418 Q402 475 292 475',
        'none',
        '',
        '#99adbf',
    ),
    line('M80 85 Q102 38 159 73 L150 85Z M277 57 L354 76 L361 86 H301Z', '#9cb0c4'),
    circle(119, 75, 8),
    line('M119 75 l4 -5 M191 49 H249 M191 78 H249'),
    circle(117, 161, 29),
    line(
        'M88 157 L108 153 H126 L146 157 L143 167 L126 172 L122 190 H112 L108 172 L91 167Z',
        '#9cb0c4',
    ),
    line(
        'M216 135 H263 V156 H216Z M311 135 H358 V156 H311Z M216 142 H263 M216 149 H263 M311 142 H358 M311 149 H358',
    ),
    ...[233, 255, 319, 341].map((x) => circle(x, 174, 7)),
    ...[117, 323].flatMap((x) => [
        line(
            'M-29 230 Q-17 251 -29 300 M29 230 Q17 251 29 300 M-38 304 H38 M-18 310 H18 V328 H-18Z',
            'none',
            `translate(${x} 0)`,
        ),
        ...[245, 255, 265, 275, 285, 295].map((y) =>
            line(`M${x - 20} ${y} h40`, 'none', '', '#93a7bc'),
        ),
    ]),
    circle(220, 246, 13),
    line('M209 243 H231 M220 243 V254 M203 300 H237 V325 H203Z', '#a9bbc9'),
    line(
        'M89 381 H351 V425 H89Z M167 381 V425 M178 381 V425 M262 381 V425 M273 381 V425 M112 431 H150 V445 H112Z M290 431 H328 V445 H290Z',
    ),
    line(
        'M14 300 H54 M386 300 H426 M21 220 L46 207 V240 H21Z M419 220 L394 207 V240 H419Z M21 377 L46 382 M419 377 L394 382',
    ),
    line(
        'M39 546 L54 505 Q114 490 174 505 L189 546Z M259 501 H298 L310 518 H342 L354 501 H393 V546 H259Z',
    ),
    ...[268, 278, 288, 364, 374, 384].map((x) => line(`M${x} 510 V537`)),
];
