import type { IInspectionReport } from '../../models/inspection.model';
import type { ReportContent } from './report-content';

const legacySections = [
    ['exteriorCondition', 'exterior', 'Exterior'],
    ['interiorCondition', 'interior', 'Interior'],
    ['engineCondition', 'engine', 'Engine'],
    ['tiresCondition', 'tires', 'Tires'],
    ['lightsCondition', 'lights', 'Lights'],
    ['brakesCondition', 'brakes', 'Brakes'],
    ['suspensionCondition', 'suspension', 'Suspension'],
] as const;

/** Read projection only. Never writes inferred values back into historical reports. */
export function readReportContent(report: IInspectionReport): ReportContent {
    if (report.content) return report.content;
    return {
        sections: legacySections.flatMap(([field, key, title]) => {
            const condition = report[field];
            return condition
                ? [
                      {
                          id: `legacy-section-${key}`,
                          title,
                          findings: [
                              {
                                  id: `legacy-finding-${key}`,
                                  title,
                                  outcome: 'assessed' as const,
                                  condition,
                                  photoIds: [],
                                  measurements: [],
                              },
                          ],
                      },
                  ]
                : [];
        }),
        photos: (report.photos ?? []).map((publicId, index) => ({
            id: `legacy-photo-${index}`,
            publicId,
        })),
    };
}
