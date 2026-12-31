// Shared presentation contract for visual assessments. Run backend/scripts/sync-diagrams.sh after changes.
import {
    exteriorConditions,
    exteriorDetails,
    exteriorIssues,
    exteriorPalette,
    exteriorParts,
    exteriorViewBox,
    viewLabels,
    type ExteriorMark,
} from './exterior-template';
import {
    tyreConditions,
    tyreDetails,
    tyreIssues,
    tyrePalette,
    tyreParts,
    tyreLabels,
    tyreReadingText,
    rimIssues,
    type TyreMark,
} from './tyres-template';

import {
    engineParts,
    engineLabels,
    engineDetails,
    engineIssues,
    type EngineMark,
} from './engine-template';
import {
    cabinParts,
    cabinLabels,
    cabinDetails,
    cabinIssues,
    type CabinMark,
} from './cabin-template';
import { mechanicalConditions, mechanicalPalette } from './mechanical-template';

export const exteriorTemplate = {
    kind: 'exterior',
    version: 'exterior-v1',
    title: 'Exterior condition',
    noun: 'panel',
    id: 'exterior-condition',
    picker: 'Choose an exterior panel',
    jumpLabel: 'Exterior map',
    parts: exteriorParts,
    details: exteriorDetails,
    conditions: exteriorConditions,
    palette: exteriorPalette,
    labels: viewLabels.map((label) => ({ ...label, y: 20 })),
    viewBox: exteriorViewBox,
    issues: () => exteriorIssues,
} as const;
export const tyresTemplate = {
    kind: 'tyres',
    version: 'tyres-v1',
    title: 'Tyres & Wheels',
    noun: 'position',
    id: 'tyres-wheels',
    picker: 'Choose a tyre or wheel',
    jumpLabel: 'Tyres & Wheels',
    parts: tyreParts,
    details: tyreDetails,
    conditions: tyreConditions,
    palette: tyrePalette,
    labels: tyreLabels,
    viewBox: '0 0 440 505',
    issues: (part: string) => (part === 'rims' ? rimIssues : tyreIssues),
} as const;

export const engineTemplate = {
    kind: 'engine',
    version: 'engine-v1',
    title: 'Engine bay',
    noun: 'component',
    id: 'engine-bay',
    picker: 'Choose an engine component',
    jumpLabel: 'Engine bay',
    description: 'This diagram is a guide. Component locations vary by vehicle.',
    parts: engineParts,
    details: engineDetails,
    conditions: mechanicalConditions,
    palette: mechanicalPalette,
    labels: engineLabels,
    viewBox: '0 0 440 522',
    issues: () => engineIssues,
} as const;

export const cabinTemplate = {
    kind: 'cabin',
    version: 'cabin-v1',
    title: 'Interior & cabin',
    noun: 'area',
    id: 'interior-cabin',
    picker: 'Choose a cabin area',
    jumpLabel: 'Interior & cabin',
    description: 'Seats are labelled by occupant role. Both door trims share one entry.',
    parts: cabinParts,
    details: cabinDetails,
    conditions: mechanicalConditions,
    palette: mechanicalPalette,
    labels: cabinLabels,
    viewBox: '0 0 440 590',
    issues: () => cabinIssues,
} as const;
export const diagramTemplates = [
    exteriorTemplate,
    tyresTemplate,
    engineTemplate,
    cabinTemplate,
] as const;
export const diagramKinds = diagramTemplates.map((template) => template.kind);
export type DiagramTemplate = (typeof diagramTemplates)[number];
export type DiagramMark = ExteriorMark | TyreMark | EngineMark | CabinMark;

export function diagramScene(template: DiagramTemplate, marks: readonly DiagramMark[]) {
    const palette: Record<string, { label: string; fill: string }> = template.palette;
    let number = 0;
    const parts = template.parts.map((part) => {
        const mark = marks.find((item) => item.part === part.id);
        const style = mark ? palette[mark.condition] : palette.unrecorded;
        return {
            ...part,
            fill: style.fill,
            condition: style.label,
            number: mark ? ++number : 0,
            mark,
        };
    });
    const rows = parts.flatMap(({ mark, ...part }) =>
        mark
            ? [
                  {
                      part,
                      mark,
                      readings:
                          'treadDepthMm' in mark ||
                          'pressurePsi' in mark ||
                          'manufactureYear' in mark
                              ? tyreReadingText(mark)
                              : '',
                  },
              ]
            : [],
    );
    return { template, parts, rows, palette };
}
export type DiagramScene = ReturnType<typeof diagramScene>;
export function reportDiagrams(content: {
    exterior?: { marks: ExteriorMark[] };
    tyres?: { marks: TyreMark[] };
    engine?: { marks: EngineMark[] };
    cabin?: { marks: CabinMark[] };
}) {
    return diagramTemplates.flatMap((template) => {
        const marks = content[template.kind]?.marks;
        return marks?.length ? [diagramScene(template, marks)] : [];
    });
}
