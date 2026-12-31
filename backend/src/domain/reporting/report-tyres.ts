// Shared tyre validation. Run backend/scripts/sync-diagrams.sh after changes.
import { z } from 'zod';
import { tyreConditions, tyreIssues, tyreParts, rimIssues, type TyrePart } from './tyres-template';

const reading = z.number().finite().nonnegative().optional();
export const tyreYearSchema = z
    .number()
    .int()
    .min(1900)
    .refine(
        (year) => year <= new Date().getUTCFullYear(),
        'Tyre manufacture year cannot be in the future',
    );
export const tyresSchema = z
    .object({
        template: z.literal('tyres-v1'),
        marks: z
            .array(
                z
                    .object({
                        part: z.custom<TyrePart>(
                            (value) => tyreParts.some((part) => part.id === value),
                            'Unknown tyre position',
                        ),
                        condition: z.enum(tyreConditions),
                        issues: z
                            .array(z.enum(tyreIssues))
                            .max(tyreIssues.length)
                            .refine(
                                (ids) => new Set(ids).size === ids.length,
                                'Duplicate tyre issue',
                            ),
                        treadDepthMm: reading,
                        pressurePsi: reading,
                        manufactureYear: tyreYearSchema.nullish(),
                        note: z.string().trim().max(2000).optional(),
                        photoIds: z
                            .array(z.string().min(1).max(100))
                            .max(100)
                            .refine(
                                (ids) => new Set(ids).size === ids.length,
                                'Duplicate tyre photo',
                            ),
                    })
                    .strict()
                    .superRefine((mark, ctx) => {
                        if (mark.part !== 'rims') return;
                        if (
                            mark.treadDepthMm !== undefined ||
                            mark.pressurePsi !== undefined ||
                            mark.manufactureYear !== undefined
                        )
                            ctx.addIssue({
                                code: 'custom',
                                message: 'Record readings on a tyre, not the rims',
                            });
                        if (
                            mark.issues.some(
                                (issue) => !rimIssues.some((allowed) => allowed === issue),
                            )
                        )
                            ctx.addIssue({
                                code: 'custom',
                                path: ['issues'],
                                message: 'Invalid rim issue',
                            });
                    }),
            )
            .max(tyreParts.length)
            .refine(
                (marks) => new Set(marks.map((m) => m.part)).size === marks.length,
                'Duplicate tyre position',
            ),
    })
    .strict();
