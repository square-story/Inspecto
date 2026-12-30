import { z } from 'zod';
export const checklistSchema = z.object({
    version: z.number().int().positive(),
    sections: z
        .array(
            z.object({
                id: z.string().min(1),
                title: z.string().trim().min(1).max(160),
                items: z
                    .array(
                        z.object({
                            id: z.string().min(1),
                            title: z.string().trim().min(1).max(160),
                            required: z.boolean(),
                        }),
                    )
                    .min(1)
                    .max(100),
            }),
        )
        .min(1)
        .max(30),
    suggestedPhotos: z.array(z.string().trim().min(1).max(160)).max(30),
});
export type ReportChecklist = z.infer<typeof checklistSchema>;
export { standardChecklist as defaultChecklist } from './standard-checklist';
