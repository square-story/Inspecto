import { z } from 'zod';
import type { ReportContent } from './report-content';
import { ServiceError } from '../../core/errors/service.error';
const id = z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-zA-Z0-9_-]+$/);
export const reportChecklistSchema = z
    .object({
        version: z.number().int().positive(),
        sections: z
            .array(
                z
                    .object({
                        id,
                        title: z.string().trim().min(1).max(160),
                        items: z
                            .array(
                                z
                                    .object({
                                        id,
                                        title: z.string().trim().min(1).max(160),
                                        required: z.boolean(),
                                    })
                                    .strict(),
                            )
                            .min(1)
                            .max(100),
                    })
                    .strict(),
            )
            .min(1)
            .max(30),
        suggestedPhotos: z.array(z.string().trim().min(1).max(160)).max(30),
    })
    .strict()
    .superRefine((value, ctx) => {
        const ids = value.sections.flatMap((section) => [
            section.id,
            ...section.items.map((item) => item.id),
        ]);
        if (new Set(ids).size !== ids.length)
            ctx.addIssue({ code: 'custom', message: 'Checklist identifiers must be unique' });
    });
export type ReportChecklist = z.infer<typeof reportChecklistSchema>;
export function defaultReportChecklist(): ReportChecklist {
    return {
        version: 1,
        sections: ['Exterior', 'Interior', 'Engine', 'Tires', 'Lights', 'Brakes', 'Suspension'].map(
            (title) => ({
                id: `section-${title.toLowerCase()}`,
                title,
                items: [{ id: `check-${title.toLowerCase()}`, title, required: true }],
            }),
        ),
        suggestedPhotos: [
            'Front',
            'Rear',
            'Left side',
            'Right side',
            'Dashboard',
            'Odometer',
            'Engine bay',
            'Each tire',
        ],
    };
}
export function assertRequiredChecklist(content: ReportContent, checklist: ReportChecklist): void {
    for (const section of checklist.sections) {
        const recorded = content.sections.find((item) => item.id === section.id);
        for (const item of section.items.filter((item) => item.required)) {
            if (
                !recorded?.findings.some(
                    (finding) => finding.id === item.id && finding.outcome !== 'pending',
                )
            ) {
                throw new ServiceError(
                    `Complete required check: ${section.title} / ${item.title}`,
                    'reportData.content',
                );
            }
        }
    }
}
