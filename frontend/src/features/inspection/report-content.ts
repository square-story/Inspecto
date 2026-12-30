import type { CabinAssessment } from './cabin-template';
import type { EngineAssessment } from './engine-template';
import type { TyreAssessment } from './tyres-template';
import type { ExteriorAssessment } from './exterior-template';
// Wire contract mirrors backend/src/domain/reporting/report-content.ts.
// Keep frontend Zod v3 and backend Zod v4 runtime dependencies separate.
export interface ReportMeasurement {
    id: string;
    label: string;
    value: number;
    unit: string;
    location?: string;
}

export interface ReportPhoto {
    id: string;
    publicId: string;
    shot?: string;
    originalPublicId?: string;
    caption?: string;
    location?: string;
    category?: 'overview' | 'defect' | 'measurement' | 'dashboard' | 'document';
}

export interface ReportFinding {
    damageLocation?: { x: number; y: number };
    id: string;
    title: string;
    location?: string;
    outcome: 'pending' | 'assessed' | 'not_inspected' | 'not_applicable';
    condition?: 'excellent' | 'good' | 'fair' | 'poor';
    reason?: string;
    observation?: string;
    severity?: 'urgent' | 'repair_soon' | 'monitor';
    recommendedAction?: string;
    photoIds: string[];
    measurements: ReportMeasurement[];
}

export interface ReportSection {
    id: string;
    title: string;
    findings: ReportFinding[];
}

export interface ReportContent {
    exterior?: ExteriorAssessment;
    tyres?: TyreAssessment;
    engine?: EngineAssessment;
    cabin?: CabinAssessment;
    videos?: { id: string; caption: string }[];
    progress?: { current: string; completed: string[] };
    sections: ReportSection[];
    photos: ReportPhoto[];
}

/** Read-only legacy projection; never infers severity or evidence associations. */
export function projectReport(report: import('./types').IInspectionReport): ReportContent {
    if (report.content) return report.content;
    const components = [
        ['exteriorCondition', 'Exterior'],
        ['interiorCondition', 'Interior'],
        ['engineCondition', 'Engine'],
        ['tiresCondition', 'Tires'],
        ['lightsCondition', 'Lights'],
        ['brakesCondition', 'Brakes'],
        ['suspensionCondition', 'Suspension'],
    ] as const;
    return {
        sections: components.flatMap(([key, title]) =>
            report[key]
                ? [
                      {
                          id: `legacy-section-${key}`,
                          title,
                          findings: [
                              {
                                  id: `legacy-finding-${key}`,
                                  title,
                                  outcome: 'assessed' as const,
                                  condition: report[key],
                                  measurements: [],
                                  photoIds: [],
                              },
                          ],
                      },
                  ]
                : [],
        ),
        photos: (report.photos ?? []).map((publicId, index) => ({
            id: `legacy-photo-${index}`,
            publicId,
        })),
    };
}
