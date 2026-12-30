// Canonical engine-v1 schematic. Run backend/scripts/sync-diagrams.sh after changes.
import type { mechanicalConditions } from './mechanical-template';

export const engineIssues = [
    'Oil leak',
    'Coolant leak',
    'Noise',
    'Vibration',
    'Smoke',
    'Low level',
    'Dirty',
    'Cracked hose',
] as const;

// Coordinates locate the centre of the badge and keyboard/touch test point.
// Short labels stay outside each silhouette, clear of marked and unmarked parts.
function component<T extends string>(
    id: T,
    label: string,
    shortLabel: string,
    x: number,
    y: number,
    labelY: number,
    path: string,
) {
    // Include the caption and the gaps inside curved parts in one touch target.
    // Bounds follow the three columns, except for the full-width radiator.
    const [left, right] = id === 'radiator' ? [40, 400] : x === 220 ? [126, 314] : [x - 57, x + 57];
    const top = y - (x === 220 ? 36 : 51);
    const hitPath = `M${left} ${top} H${right} V${labelY + 5} H${left}Z`;
    return {
        id,
        label,
        x,
        y,
        path,
        hitPath,
        transform: '',
        caption: { x, y: labelY, text: shortLabel },
    };
}

export const engineParts = [
    component(
        'engine-block',
        'Engine block',
        'Engine block',
        220,
        257,
        309,
        'M143 223 H297 L308 234 V278 L294 290 H146 L132 278 V234Z',
    ),
    component(
        'cylinder-head',
        'Cylinder head / valve cover',
        'Head / valve cover',
        220,
        353,
        403,
        'M148 321 H284 Q307 321 307 345 V370 L295 384 H145 L133 370 V337Z',
    ),
    component(
        'radiator',
        'Radiator',
        'Radiator',
        220,
        64,
        114,
        'M57 34 H383 V43 H394 V86 H383 V95 H57 V86 H46 V43 H57Z',
    ),
    component(
        'coolant-reservoir',
        'Coolant reservoir',
        'Coolant tank',
        67,
        174,
        235,
        'M47 126 H81 V140 L105 147 L111 163 V201 Q111 215 98 215 H36 Q23 215 23 201 V156 Q23 144 47 140Z',
    ),
    component(
        'air-filter-box',
        'Air filter box',
        'Air filter',
        373,
        296,
        356,
        'M330 253 H399 L417 270 V319 L400 336 H330 V309 H320 V281 H330Z',
    ),
    component(
        'battery',
        'Battery',
        'Battery',
        373,
        174,
        235,
        'M328 136 H338 V126 H355 V136 H391 V126 H408 V136 H418 V215 H328Z',
    ),
    component(
        'alternator',
        'Alternator',
        'Alternator',
        67,
        296,
        356,
        'M34 268 L34 254 H54 L57 257 Q80 250 96 267 L111 268 V287 L106 290 Q111 311 95 326 L95 336 H75 L72 333 Q50 337 34 321 L23 321 V304 L27 301 Q24 284 34 268Z',
    ),
    component(
        'ac-compressor',
        'AC compressor',
        'AC compressor',
        67,
        425,
        488,
        'M25 396 H35 V384 H53 V396 H82 V383 H99 V396 H110 V454 H97 V466 H37 V454 H25Z',
    ),
    component(
        'belts-pulleys',
        'Belts & pulleys',
        'Belts & pulleys',
        220,
        158,
        211,
        'M157 126 H283 C321 126 316 190 283 190 H157 C124 190 119 126 157 126Z',
    ),
    component(
        'hoses',
        'Hoses',
        'Hoses',
        373,
        425,
        488,
        'M326 378 H359 V394 Q359 409 374 409 H392 Q418 409 418 437 V465 H385 V450 Q385 441 374 441 H355 Q326 441 326 412Z',
    ),
    component(
        'exhaust-manifold',
        'Exhaust manifold',
        'Exhaust manifold',
        220,
        450,
        508,
        'M136 418 H304 V434 Q304 457 241 470 V486 H199 V470 Q136 457 136 434Z',
    ),
] as const;

export type EnginePart = (typeof engineParts)[number]['id'];
export interface EngineMark {
    part: EnginePart;
    condition: (typeof mechanicalConditions)[number];
    issues: (typeof engineIssues)[number][];
    note?: string;
    photoIds: string[];
}
export interface EngineAssessment {
    template: 'engine-v1';
    marks: EngineMark[];
}

export const engineLabels = [
    { x: 220, y: 20, text: 'FRONT ↑' },
    ...engineParts.map((part) => part.caption),
];

const ink = '#415671';
const silver = '#a5b6c7';
function detail(d: string, fill = 'none', stroke = ink, transform = '') {
    return { d, fill, stroke, transform };
}
function circle(x: number, y: number, r: number, fill = 'none') {
    return detail(`M${x - r} ${y} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 -${2 * r} 0`, fill);
}
function pulley(x: number, y: number, r: number) {
    return [circle(x, y, r), circle(x, y, r - 5), circle(x, y, 6, silver)];
}

export const engineDetails = [
    // Bay rails, upper crossmember and bulkhead.
    detail(
        'M10 367 V100 Q10 42 42 34 M430 367 V100 Q430 42 398 34 M10 374 V466 M20 498 Q30 513 57 513 H120 M430 374 V468 Q430 513 383 513 H320',
        'none',
        silver,
    ),
    detail('M32 500 H122 M408 500 H318 M21 113 V91 L38 83 M419 113 V91 L402 83', 'none', silver),
    ...[29, 411].map((x) => circle(x, 64, 6, silver)),
    // Radiator core and hose connections.
    detail('M69 34 V95 M371 34 V95 M49 55 H57 V76 H49 M391 55 H383 V76 H391'),
    ...Array.from({ length: 7 }, (_, i) => detail(`M76 ${43 + i * 7} H364`, 'none', '#70849a')),
    detail('M126 34 V95 M314 34 V95 M58 95 V118 H64 V125', 'none', ink),
    // Upper drive, cast block and four plug wells.
    ...pulley(162, 158, 25),
    ...pulley(278, 158, 25),
    ...pulley(220, 158, 20),
    detail('M159 132 L221 137 L281 132 M159 184 L221 179 L281 184'),
    detail('M149 230 H291 L300 239 V274 L290 283 H150 L140 274 V239Z M161 230 V283 M279 230 V283'),
    ...[151, 289].flatMap((x) => [circle(x, 242, 4, silver), circle(x, 271, 4, silver)]),
    ...[244, 254, 264, 274].map((y) => detail(`M170 ${y} H270`, 'none', '#7c8fa3')),
    detail(
        'M155 328 H281 Q299 328 299 346 V366 L290 377 H150 L141 366 V341Z M152 335 H284 M152 370 H284',
    ),
    ...[162, 193, 247, 278].map((x) => circle(x, 353, 10, silver)),
    // Four exhaust runners converge at the outlet.
    detail(
        'M136 428 H304 M199 470 H241 M199 477 H241 M157 429 Q157 446 204 460 M178 429 Q178 448 211 457 M199 429 L214 450 M241 429 L226 450 M262 429 Q262 448 229 457 M283 429 Q283 446 236 460',
    ),
    // Reservoir cap, level marks and terminals.
    detail('M44 128 H84 V138 H44Z M333 141 H413 V151 H333Z', silver),
    detail(
        'M31 164 H44 M31 194 H44 M91 164 H103 M91 194 H103 M30 201 Q47 194 66 201 T104 201 M340 165 H354 M347 158 V172 M393 165 H407 M335 204 H411',
    ),
    // Filter ribs, alternator vents and compressor clutch.
    ...[340, 350, 360, 370, 380, 390, 400].map((x) => detail(`M${x} 264 V325`, 'none', '#70849a')),
    detail('M326 286 H333 V304 H326 M410 282 V306 M331 257 H361 M331 332 H361'),
    ...pulley(67, 296, 27),
    ...Array.from({ length: 12 }, (_, i) =>
        detail('M-3 -35 H3 V-30 H-3Z', ink, ink, `translate(67 296) rotate(${30 * i})`),
    ),
    ...pulley(67, 425, 28),
    detail('M31 403 V447 M103 403 V447 M44 459 H90 M35 391 H53 M82 391 H99'),
    // Hose cuffs and bend lines.
    detail('M326 384 H359 V393 H326Z M385 451 H418 V460 H385Z', silver),
    detail(
        'M334 400 V409 Q334 433 356 433 H375 Q393 433 393 445 M351 400 Q351 417 373 417 H392 Q410 417 410 441',
    ),
];
