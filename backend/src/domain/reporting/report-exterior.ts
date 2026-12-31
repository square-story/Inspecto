import { z } from 'zod';
import {
    exteriorParts,
    exteriorIssues,
    exteriorConditions,
    ExteriorPart,
} from './exterior-template';

export const exteriorSchema = z
    .object({
        template: z.literal('exterior-v1'),
        marks: z
            .array(
                z
                    .object({
                        part: z.custom<ExteriorPart>(
                            (value) => exteriorParts.some((part) => part.id === value),
                            'Unknown exterior panel',
                        ),
                        condition: z.enum(exteriorConditions),
                        issues: z
                            .array(z.enum(exteriorIssues))
                            .max(exteriorIssues.length)
                            .refine(
                                (ids) => new Set(ids).size === ids.length,
                                'Duplicate exterior issue',
                            ),
                        note: z.string().trim().max(2000).optional(),
                        photoIds: z
                            .array(z.string().min(1).max(100))
                            .max(100)
                            .refine(
                                (ids) => new Set(ids).size === ids.length,
                                'Duplicate panel photo',
                            ),
                    })
                    .strict(),
            )
            .max(exteriorParts.length)
            .refine(
                (marks) => new Set(marks.map((mark) => mark.part)).size === marks.length,
                'Duplicate exterior panel',
            ),
    })
    .strict();
