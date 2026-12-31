import { diagramKinds } from './diagram-template';
import { z } from 'zod';
import type { IInspectionReport } from '../../models/inspection.model';
import { ReportStatus } from '../../models/inspection.model';
import { ServiceError } from '../../core/errors/service.error';
import { reportContentSchema } from './report-content';

const condition = z.enum(['excellent', 'good', 'fair', 'poor']);
const legacyFields = z.object({
    mileage: z.string().max(100),
    exteriorCondition: condition,
    interiorCondition: condition,
    engineCondition: condition,
    tiresCondition: condition,
    lightsCondition: condition,
    brakesCondition: condition,
    suspensionCondition: condition,
    fuelLevel: z.enum(['empty', 'quarter', 'half', 'threequarters', 'full']),
    additionalNotes: z.string().max(10000).optional(),
    recommendations: z.string().max(10000).optional(),
    passedInspection: z.boolean(),
    photos: z.array(z.string().min(1).max(500)).max(100).optional(),
});

const writeSchema = legacyFields
    .partial()
    .extend({
        formatVersion: z.union([z.literal(1), z.literal(2)]).optional(),
        content: reportContentSchema.optional(),
    })
    .strict();

/** Full legacy form replacement; structured content is preserved when omitted. */
export function prepareReportWrite(
    input: unknown,
    isDraft: boolean,
    existing?: IInspectionReport,
): IInspectionReport {
    const parsed = writeSchema.safeParse(input);
    if (!parsed.success) {
        const issue = parsed.error.issues[0];
        throw new ServiceError(issue.message, `reportData.${issue.path.join('.')}`);
    }
    const data = parsed.data;
    if (data.formatVersion === 1 && (data.content || existing?.formatVersion === 2)) {
        throw new ServiceError(
            'Structured reports cannot be downgraded',
            'reportData.formatVersion',
        );
    }
    const formatVersion =
        data.content || data.formatVersion === 2 || existing?.formatVersion === 2 ? 2 : 1;
    // An omitted diagram belongs to an older editor. Only explicit empty marks clear it.
    let content = data.content ?? existing?.content;
    if (data.content && existing?.content) {
        // Older editors strip unknown fields when resaving a mark. A deliberate clear sends null.
        const previousTyres = existing.content.tyres?.marks;
        if (previousTyres && data.content.tyres) {
            for (const mark of data.content.tyres.marks) {
                if (mark.manufactureYear !== undefined) continue;
                const previous = previousTyres.find((item) => item.part === mark.part);
                if (previous?.manufactureYear)
                    mark.manufactureYear = previous.manufactureYear;
            }
        }
        const missing = diagramKinds.filter(
            (key) => !data.content?.[key] && existing.content?.[key]?.marks.length,
        );
        if (missing.length) {
            const preserved = reportContentSchema.safeParse({
                ...data.content,
                ...Object.fromEntries(missing.map((key) => [key, existing.content?.[key]])),
            });
            if (!preserved.success)
                throw new ServiceError(
                    `Reload the updated editor to preserve ${missing.join(' and ')} evidence`,
                    'reportData.content',
                    409,
                );
            content = preserved.data;
        }
    }
    if (content && !content.videos && existing?.content?.videos?.length) {
        const retained = reportContentSchema.safeParse({
            ...content,
            videos: existing.content.videos,
        });
        if (!retained.success)
            throw new ServiceError(
                'Reload the updated editor to preserve video evidence',
                'reportData.content',
                409,
            );
        content = retained.data;
    }
    if (formatVersion === 2 && !content) {
        throw new ServiceError('Format 2 requires content', 'reportData.content');
    }
    if (!isDraft && content?.progress) {
        content = { ...content };
        delete content.progress;
    }
    if (!isDraft) {
        if (formatVersion === 2) {
            if (
                !data.mileage?.trim() ||
                !Number.isFinite(Number(data.mileage)) ||
                Number(data.mileage) <= 0 ||
                !data.fuelLevel ||
                data.passedInspection === undefined
            ) {
                throw new ServiceError(
                    'Record mileage, fuel level, and the inspection outcome before submission',
                    'reportData',
                );
            }
            if (
                !content?.photos.length ||
                !content.sections.length ||
                content.sections.some(
                    (section) =>
                        !section.findings.length ||
                        section.findings.some((finding) => finding.outcome === 'pending'),
                )
            ) {
                throw new ServiceError(
                    'Complete every assessment and attach photo evidence before submission',
                    'reportData.content',
                );
            }
        } else {
            const complete = legacyFields.safeParse(data);
            if (
                !complete.success ||
                !data.mileage?.trim() ||
                !Number.isFinite(Number(data.mileage)) ||
                Number(data.mileage) <= 0 ||
                !data.photos?.length
            ) {
                throw new ServiceError(
                    'Complete all report fields and attach at least one photo before submission',
                    'reportData',
                );
            }
        }
    }
    return {
        ...data,
        formatVersion,
        ...(content ? { content } : {}),
        status: isDraft ? ReportStatus.DRAFT : ReportStatus.COMPLETED,
        submittedAt: isDraft ? undefined : new Date(),
        version: existing?.version ?? 0,
    };
}
