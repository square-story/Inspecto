// Shared engine and cabin validation for both Zod runtimes. Run backend/scripts/sync-diagrams.sh after changes.
import { z } from 'zod';
import { engineParts, engineIssues } from './engine-template';
import { cabinParts, cabinIssues } from './cabin-template';
import { mechanicalConditions } from './mechanical-template';

const unique = (values: readonly unknown[]) => new Set(values).size === values.length;
function assessment<P extends string, I extends readonly [string, ...string[]], V extends string>(
    version: V,
    parts: readonly { id: P }[],
    issues: I,
) {
    const markSchema = z
        .object({
            part: z.custom<P>(
                (value) => parts.some((part) => part.id === value),
                'Unknown component',
            ),
            condition: z.enum(mechanicalConditions),
            issues: z.array(z.enum(issues)).max(issues.length).refine(unique, 'Duplicate issue'),
            note: z.string().trim().max(2000).optional(),
            photoIds: z
                .array(z.string().min(1).max(100))
                .max(100)
                .refine(unique, 'Duplicate photo'),
        })
        .strict();

    return z
        .object({
            template: z.literal(version),
            marks: z
                .array(markSchema)
                .max(parts.length)
                .refine((marks) => unique(marks.map((mark) => mark.part)), 'Duplicate component'),
        })
        .strict();
}
export const engineSchema = assessment('engine-v1', engineParts, engineIssues);
export const cabinSchema = assessment('cabin-v1', cabinParts, cabinIssues);
