import { diagramKinds } from './diagram-template';
import { engineSchema, cabinSchema } from './report-engine';
import { tyresSchema } from './report-tyres';
import { exteriorSchema } from './report-exterior';
import { z } from 'zod';

const id = z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[a-zA-Z0-9_-]+$/);
const text = z.string().trim().max(5000);
const condition = z.enum(['excellent', 'good', 'fair', 'poor']);

export const reportContentSchema = z
    .object({
        exterior: exteriorSchema.optional(),
        tyres: tyresSchema.optional(),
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
        sections: z
            .array(
                z
                    .object({
                        id,
                        title: z.string().trim().min(1).max(160),
                        findings: z
                            .array(
                                z
                                    .object({
                                        id,
                                        title: z.string().trim().min(1).max(160),
                                        location: z.string().trim().max(200).optional(),
                                        damageLocation: z
                                            .object({
                                                x: z.number().finite().min(0).max(100),
                                                y: z.number().finite().min(0).max(100),
                                            })
                                            .strict()
                                            .optional(),
                                        outcome: z.enum([
                                            'pending',
                                            'assessed',
                                            'not_inspected',
                                            'not_applicable',
                                        ]),
                                        condition: condition.optional(),
                                        reason: text.optional(),
                                        observation: text.optional(),
                                        severity: z
                                            .enum(['urgent', 'repair_soon', 'monitor'])
                                            .optional(),
                                        recommendedAction: text.optional(),
                                        photoIds: z.array(id).max(100),
                                        measurements: z
                                            .array(
                                                z
                                                    .object({
                                                        id,
                                                        label: z.string().trim().min(1).max(160),
                                                        value: z.number().finite(),
                                                        unit: z.string().trim().min(1).max(40),
                                                        location: z
                                                            .string()
                                                            .trim()
                                                            .max(200)
                                                            .optional(),
                                                    })
                                                    .strict(),
                                            )
                                            .max(50),
                                    })
                                    .strict()
                                    .superRefine((finding, ctx) => {
                                        if (finding.outcome === 'assessed' && !finding.condition) {
                                            ctx.addIssue({
                                                code: 'custom',
                                                path: ['condition'],
                                                message: 'Assessed findings need a condition',
                                            });
                                        }
                                        if (
                                            finding.outcome !== 'assessed' &&
                                            (finding.condition || finding.severity)
                                        ) {
                                            ctx.addIssue({
                                                code: 'custom',
                                                message:
                                                    'Unassessed findings cannot have condition or severity',
                                            });
                                        }
                                        if (
                                            finding.outcome === 'not_inspected' &&
                                            !finding.reason
                                        ) {
                                            ctx.addIssue({
                                                code: 'custom',
                                                path: ['reason'],
                                                message: 'Not inspected needs a reason',
                                            });
                                        }
                                        if (
                                            finding.severity === 'urgent' &&
                                            (!finding.observation || !finding.recommendedAction)
                                        ) {
                                            ctx.addIssue({
                                                code: 'custom',
                                                message:
                                                    'Urgent findings need an observation and recommended action',
                                            });
                                        }
                                    }),
                            )
                            .max(100),
                    })
                    .strict(),
            )
            .max(30),
        photos: z
            .array(
                z
                    .object({
                        id,
                        publicId: z
                            .string()
                            .trim()
                            .min(1)
                            .max(500)
                            .regex(/^[a-zA-Z0-9_./-]+$/)
                            .refine(
                                (value) => !value.split('/').includes('..'),
                                'Invalid image reference',
                            ),
                        originalPublicId: z
                            .string()
                            .trim()
                            .min(1)
                            .max(500)
                            .regex(/^[a-zA-Z0-9_./-]+$/)
                            .refine((value) => !value.split('/').includes('..'))
                            .optional(),
                        shot: z.string().trim().max(160).optional(),
                        caption: z.string().trim().max(500).optional(),
                        location: z.string().trim().max(200).optional(),
                        category: z
                            .enum(['overview', 'defect', 'measurement', 'dashboard', 'document'])
                            .optional(),
                    })
                    .strict(),
            )
            .max(100),
    })
    .strict()
    .superRefine((content, ctx) => {
        if (Buffer.byteLength(JSON.stringify(content), 'utf8') > 2 * 1024 * 1024) {
            ctx.addIssue({
                code: 'custom',
                message: 'Report content exceeds the 2 MB metadata limit',
            });
        }
        const ids = new Set<string>();
        const unique = (value: string) => {
            if (ids.has(value))
                ctx.addIssue({ code: 'custom', message: `Duplicate identifier: ${value}` });
            ids.add(value);
        };
        const photos = new Set(content.photos.map((photo) => photo.id));
        content.photos.forEach((photo) => unique(photo.id));
        for (const key of diagramKinds) {
            content[key]?.marks.forEach((mark, index) => {
                if (mark.photoIds.some((photoId) => !photos.has(photoId)))
                    ctx.addIssue({
                        code: 'custom',
                        path: [key, 'marks', index, 'photoIds'],
                        message: 'Diagram references an unknown photo',
                    });
            });
        }
        content.sections.forEach((section) => {
            unique(section.id);
            section.findings.forEach((finding) => {
                unique(finding.id);
                finding.measurements.forEach((measurement) => unique(measurement.id));
                if (new Set(finding.photoIds).size !== finding.photoIds.length) {
                    ctx.addIssue({
                        code: 'custom',
                        message: `Repeated photo reference in ${finding.id}`,
                    });
                }
                finding.photoIds.forEach((photoId) => {
                    if (!photos.has(photoId))
                        ctx.addIssue({ code: 'custom', message: `Unknown photo: ${photoId}` });
                });
            });
        });
    });

export type ReportContent = z.infer<typeof reportContentSchema>;

// Format version describes the data shape. It is independent of report revision/version.
export interface VersionedReportContent {
    formatVersion?: 1 | 2;
    content?: ReportContent;
}
