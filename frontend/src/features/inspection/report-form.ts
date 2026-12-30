import { engineSchema, cabinSchema } from './report-engine';
import { tyreConditions, tyreIssues, tyreParts, rimIssues, type TyrePart } from './tyres-template';
import {
    exteriorConditions,
    exteriorIssues,
    exteriorParts,
    type ExteriorPart,
} from './exterior-template';
import { z } from 'zod';
import type { Inspection } from './types';
import type { ReportContent } from './report-content';

const identifier = z.string().min(1);
export const findingSchema = z
    .object({
        id: identifier,
        title: z.string().trim().min(1).max(160),
        location: z.string().max(200).optional(),
        damageLocation: z
            .object({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) })
            .optional(),
        outcome: z.enum(['pending', 'assessed', 'not_inspected', 'not_applicable']),
        condition: z.enum(['excellent', 'good', 'fair', 'poor']).optional(),
        reason: z.string().max(5000).optional(),
        observation: z.string().max(5000).optional(),
        severity: z.enum(['urgent', 'repair_soon', 'monitor']).optional(),
        recommendedAction: z.string().max(5000).optional(),
        photoIds: z.array(identifier),
        measurements: z
            .array(
                z.object({
                    id: identifier,
                    label: z.string().trim().min(1).max(160),
                    value: z.number().finite(),
                    unit: z.string().trim().min(1).max(40),
                    location: z.string().max(200).optional(),
                }),
            )
            .max(50),
    })
    .superRefine((finding, context) => {
        if (finding.outcome === 'assessed' && !finding.condition)
            context.addIssue({
                code: 'custom',
                path: ['condition'],
                message: 'Choose a condition for an assessed item',
            });
        if (finding.outcome !== 'assessed' && (finding.condition || finding.severity))
            context.addIssue({
                code: 'custom',
                path: ['outcome'],
                message: 'Unassessed items cannot have condition or priority',
            });
        if (finding.outcome === 'not_inspected' && !finding.reason?.trim())
            context.addIssue({
                code: 'custom',
                path: ['reason'],
                message: 'Explain why this item was not inspected',
            });
        if (finding.severity === 'urgent') {
            for (const field of ['observation', 'recommendedAction'] as const) {
                if (!finding[field]?.trim())
                    context.addIssue({
                        code: 'custom',
                        path: [field],
                        message:
                            field === 'observation'
                                ? 'Add an observation'
                                : 'Add a recommended action',
                    });
            }
        }
    });
export const reportFormSchema = z.object({
    formatVersion: z.literal(2),
    mileage: z.string().max(100),
    fuelLevel: z.enum(['empty', 'quarter', 'half', 'threequarters', 'full']).optional(),
    passedInspection: z.boolean().optional(),
    additionalNotes: z.string().max(10000).optional(),
    recommendations: z.string().max(10000).optional(),
    content: z.object({
        engine: engineSchema.optional(),
        cabin: cabinSchema.optional(),
        videos: z
            .array(
                z.object({ id: z.string().uuid(), caption: z.string().trim().max(240) }).strict(),
            )
            .max(5)
            .refine(
                (clips) => new Set(clips.map((clip) => clip.id)).size === clips.length,
                'Duplicate video',
            )
            .optional(),
        progress: z
            .object({
                current: z.string().min(1).max(110),
                completed: z.array(z.string().min(1).max(110)).max(32),
            })
            .strict()
            .optional(),
        tyres: z
            .object({
                template: z.literal('tyres-v1'),
                marks: z
                    .array(
                        z
                            .object({
                                part: z.custom<TyrePart>((value) =>
                                    tyreParts.some((part) => part.id === value),
                                ),
                                condition: z.enum(tyreConditions),
                                issues: z.array(z.enum(tyreIssues)).max(tyreIssues.length),
                                treadDepthMm: z.number().nonnegative().finite().optional(),
                                pressurePsi: z.number().nonnegative().finite().optional(),
                                note: z.string().trim().max(2000).optional(),
                                photoIds: z.array(identifier).max(100),
                            })
                            .refine(
                                (mark) =>
                                    mark.part !== 'rims' ||
                                    (mark.treadDepthMm === undefined &&
                                        mark.pressurePsi === undefined &&
                                        mark.issues.every((issue) =>
                                            rimIssues.some((allowed) => allowed === issue),
                                        )),
                            ),
                    )
                    .max(tyreParts.length),
            })
            .optional(),
        exterior: z
            .object({
                template: z.literal('exterior-v1'),
                marks: z
                    .array(
                        z.object({
                            part: z.custom<ExteriorPart>((value) =>
                                exteriorParts.some((part) => part.id === value),
                            ),
                            condition: z.enum(exteriorConditions),
                            issues: z.array(z.enum(exteriorIssues)).max(exteriorIssues.length),
                            note: z.string().trim().max(2000).optional(),
                            photoIds: z.array(identifier).max(100),
                        }),
                    )
                    .max(exteriorParts.length),
            })
            .optional(),
        sections: z
            .array(
                z.object({
                    id: identifier,
                    title: z.string().trim().min(1).max(160),
                    findings: z.array(findingSchema).max(100),
                }),
            )
            .max(30),
        photos: z
            .array(
                z.object({
                    id: identifier,
                    publicId: z.string().min(1),
                    originalPublicId: z.string().optional(),
                    shot: z.string().max(160).optional(),
                    caption: z.string().max(500).optional(),
                    location: z.string().max(200).optional(),
                    category: z
                        .enum(['overview', 'defect', 'measurement', 'dashboard', 'document'])
                        .optional(),
                }),
            )
            .max(100),
    }),
});
export type ReportFormValues = z.infer<typeof reportFormSchema>;
export const newFinding = (title = 'New finding'): z.infer<typeof findingSchema> => ({
    id: crypto.randomUUID(),
    title,
    outcome: 'pending',
    photoIds: [],
    measurements: [],
});

const components = ['Exterior', 'Interior', 'Engine', 'Tires', 'Lights', 'Brakes', 'Suspension'];
const legacyKeys = [
    'exteriorCondition',
    'interiorCondition',
    'engineCondition',
    'tiresCondition',
    'lightsCondition',
    'brakesCondition',
    'suspensionCondition',
] as const;
export function initialReport(inspection: Inspection): ReportFormValues {
    const report = inspection.report;
    const content: ReportContent = report?.content ?? {
        sections: inspection.reportChecklist
            ? inspection.reportChecklist.sections.map((section) => ({
                  id: section.id,
                  title: section.title,
                  findings: section.items.map((item) => ({
                      ...newFinding(item.title),
                      id: item.id,
                  })),
              }))
            : components.map((title, index) => ({
                  id: `section-${title.toLowerCase()}`,
                  title,
                  findings: [
                      {
                          ...newFinding(title),
                          id: `check-${title.toLowerCase()}`,
                          ...(report?.[legacyKeys[index]]
                              ? {
                                    outcome: 'assessed' as const,
                                    condition: report[legacyKeys[index]],
                                }
                              : {}),
                      },
                  ],
              })),
        photos: (report?.photos ?? []).map((publicId) => ({ id: crypto.randomUUID(), publicId })),
    };
    return {
        formatVersion: 2,
        mileage: report?.mileage ?? '',
        fuelLevel: report?.fuelLevel,
        passedInspection: report?.passedInspection,
        additionalNotes: report?.additionalNotes ?? '',
        recommendations: report?.recommendations ?? '',
        content,
    };
}
export interface ReportIssue {
    message: string;
    target?: string;
}
export function completionIssues(values: ReportFormValues): ReportIssue[] {
    const issues: ReportIssue[] = [];
    const add = (message: string, target?: string) => issues.push({ message, target });
    if (
        !values.mileage.trim() ||
        !Number.isFinite(Number(values.mileage)) ||
        Number(values.mileage) <= 0
    )
        add('Enter a positive mileage.', 'mileage');
    if (!values.fuelLevel) add('Record the fuel level.', 'fuelLevel');
    if (values.passedInspection === undefined)
        add('Choose the overall inspection outcome.', 'passedInspection');
    if (!values.content.photos.length) add('Attach at least one evidence photo.', 'report-attach');
    if (!values.content.sections.length) add('Add an inspection section.');
    values.content.sections.forEach((section, sectionIndex) => {
        if (!section.findings.length)
            add(
                `${section.title}: add at least one finding.`,
                `content.sections.${sectionIndex}.title`,
            );
        section.findings.forEach((finding, findingIndex) => {
            const path = `content.sections.${sectionIndex}.findings.${findingIndex}`;
            if (finding.outcome === 'pending')
                add(
                    `${section.title} / ${finding.title}: record an assessment or limitation.`,
                    `${path}.outcome`,
                );
            if (finding.outcome === 'assessed' && !finding.condition)
                add(`${finding.title}: choose a condition.`, `${path}.condition`);
            if (finding.outcome === 'not_inspected' && !finding.reason?.trim())
                add(`${finding.title}: explain why it was not inspected.`, `${path}.reason`);
            if (finding.severity === 'urgent') {
                if (!finding.observation?.trim())
                    add(`${finding.title}: add an observation.`, `${path}.observation`);
                if (!finding.recommendedAction?.trim())
                    add(`${finding.title}: add a recommended action.`, `${path}.recommendedAction`);
            }
        });
    });
    return issues;
}
