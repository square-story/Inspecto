// Shared package contract. Run backend/scripts/sync-diagrams.sh after changes.
import { z } from 'zod';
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
        minimumPhotos: z.number().int().min(1).max(100).optional(),
        requiredPhotos: z.array(z.string().trim().min(1).max(160)).max(30).optional(),
        coverageNotes: z.string().trim().max(1000).optional(),
        suggestedPhotos: z.array(z.string().trim().min(1).max(160)).max(30),
    })
    .strict()
    .superRefine((value, ctx) => {
        const required = value.requiredPhotos ?? [];
        if (
            new Set(required).size !== required.length ||
            required.some((shot) => !value.suggestedPhotos.includes(shot))
        )
            ctx.addIssue({
                code: 'custom',
                path: ['requiredPhotos'],
                message: 'Required views must be unique and listed in the photo guide.',
            });
        const ids = value.sections.flatMap((section) => [
            section.id,
            ...section.items.map((item) => item.id),
        ]);
        if (new Set(ids).size !== ids.length)
            ctx.addIssue({ code: 'custom', message: 'Checklist identifiers must be unique' });
    });
export type ReportChecklist = z.infer<typeof reportChecklistSchema>;

const fee = z
    .number()
    .min(50)
    .max(700)
    .refine((value) => Number(value.toFixed(2)) === value, 'Use up to two decimal places');
export const packageSchema = z
    .object({
        name: z.string().trim().min(2).max(80),
        price: fee,
        platformFee: fee,
        duration: z.string().trim().min(2).max(80),
        features: z.array(z.string().trim().min(1).max(200)).min(1).max(50),
        isActive: z.boolean(),
        reportChecklist: reportChecklistSchema.optional(),
    })
    .strict();

export function photoRequirements(
    checklist: ReportChecklist,
    photos: readonly { shot?: string }[],
) {
    const required = checklist.requiredPhotos ?? [];
    const minimum = Math.max(checklist.minimumPhotos ?? 1, required.length);
    const missing = required.filter((shot) => !photos.some((photo) => photo.shot === shot));
    return { minimum, missing };
}
