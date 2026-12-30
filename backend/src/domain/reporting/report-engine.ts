// Shared engine-v1 validation for both Zod runtimes. Run backend/scripts/sync-diagrams.sh after changes.
import { z } from 'zod';
import { engineParts, engineIssues, type EnginePart } from './engine-template';
import { mechanicalConditions } from './mechanical-template';

const unique = (values: string[]) => new Set(values).size === values.length;
const engineMark = z
    .object({
        part: z.custom<EnginePart>(
            (value) => engineParts.some((part) => part.id === value),
            'Unknown engine component',
        ),
        condition: z.enum(mechanicalConditions),
        issues: z
            .array(z.enum(engineIssues))
            .max(engineIssues.length)
            .refine(unique, 'Duplicate engine issue'),
        note: z.string().trim().max(2000).optional(),
        photoIds: z
            .array(z.string().min(1).max(100))
            .max(100)
            .refine(unique, 'Duplicate engine photo'),
    })
    .strict();

export const engineSchema = z
    .object({
        template: z.literal('engine-v1'),
        marks: z
            .array(engineMark)
            .max(engineParts.length)
            .refine(
                (marks) => unique(marks.map((mark) => mark.part)),
                'Duplicate engine component',
            ),
    })
    .strict();
