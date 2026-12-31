import type { ReportContent } from './report-content';
import { ServiceError } from '../../core/errors/service.error';
import { photoRequirements, type ReportChecklist } from './package-schema';
export { reportChecklistSchema, type ReportChecklist } from './package-schema';
export { standardChecklist as defaultReportChecklist } from './standard-checklist';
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
    const { minimum, missing } = photoRequirements(checklist, content.photos);
    if (missing.length)
        throw new ServiceError(
            'Label required photos for ' + missing.join(', '),
            'reportData.content.photos',
        );
    if (checklist.minimumPhotos && content.photos.length < minimum)
        throw new ServiceError(`Attach at least ${minimum} photos`, 'reportData.content.photos');
}
