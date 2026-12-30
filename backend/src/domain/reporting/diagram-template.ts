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

export const exteriorTemplate = {
    kind: 'exterior',
    version: 'exterior-v1',
    title: 'Exterior condition',
    noun: 'panel',
    id: 'exterior-condition',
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
    parts: tyreParts,
    details: tyreDetails,
    conditions: tyreConditions,
    palette: tyrePalette,
    labels: tyreLabels,
    viewBox: '0 0 440 505',
    issues: (part: string) => (part === 'rims' ? rimIssues : tyreIssues),
} as const;

export type DiagramTemplate = typeof exteriorTemplate | typeof tyresTemplate;
export type DiagramMark = ExteriorMark | TyreMark;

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
                          'treadDepthMm' in mark || 'pressurePsi' in mark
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
}) {
    return [
        diagramScene(exteriorTemplate, content.exterior?.marks ?? []),
        diagramScene(tyresTemplate, content.tyres?.marks ?? []),
    ].filter((scene) => scene.rows.length > 0);
}
