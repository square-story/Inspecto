import { defaultChecklist } from './report-checklist';
import { z } from 'zod';
import type { Inspection, IInspectionReport } from './types';
import type { ReportContent } from './report-content';

const identifier = z.string().min(1);
export const findingSchema = z.object({
    id: identifier, title: z.string().trim().min(1).max(160), location: z.string().max(200).optional(),
    outcome: z.enum(['pending', 'assessed', 'not_inspected', 'not_applicable']),
    condition: z.enum(['excellent', 'good', 'fair', 'poor']).optional(),
    reason: z.string().max(5000).optional(), observation: z.string().max(5000).optional(),
    severity: z.enum(['urgent', 'repair_soon', 'monitor']).optional(), recommendedAction: z.string().max(5000).optional(),
    photoIds: z.array(identifier),
    measurements: z.array(z.object({ id: identifier, label: z.string().min(1).max(160), value: z.number().finite(), unit: z.string().min(1).max(40), location: z.string().max(200).optional() })).max(50),
});
export const reportFormSchema = z.object({
    formatVersion: z.literal(2),
    mileage: z.string().max(100),
    fuelLevel: z.enum(['empty', 'quarter', 'half', 'threequarters', 'full']).optional(),
    passedInspection: z.boolean().optional(),
    additionalNotes: z.string().max(10000).optional(), recommendations: z.string().max(10000).optional(),
    content: z.object({
        sections: z.array(z.object({ id: identifier, title: z.string().min(1).max(160), findings: z.array(findingSchema).max(100) })).max(30),
        photos: z.array(z.object({ id: identifier, publicId: z.string().min(1), caption: z.string().max(500).optional(), location: z.string().max(200).optional(), category: z.enum(['overview', 'defect', 'measurement', 'dashboard', 'document']).optional() })).max(100),
    }),
});
export type ReportFormValues = z.infer<typeof reportFormSchema>;
export const newFinding = (title = 'New finding'): z.infer<typeof findingSchema> => ({ id: crypto.randomUUID(), title, outcome: 'pending', photoIds: [], measurements: [] });

const components = ['Exterior', 'Interior', 'Engine', 'Tires', 'Lights', 'Brakes', 'Suspension'];
const legacyKeys = ['exteriorCondition', 'interiorCondition', 'engineCondition', 'tiresCondition', 'lightsCondition', 'brakesCondition', 'suspensionCondition'] as const;
export function initialReport(inspection: Inspection): ReportFormValues {
    const report = inspection.report;
    const content: ReportContent = report?.content ?? {
        sections: inspection.reportChecklist ? inspection.reportChecklist.sections.map(section => ({ id: section.id, title: section.title, findings: section.items.map(item => ({ ...newFinding(item.title), id: item.id })) })) : components.map((title, index) => ({ id: defaultChecklist().sections[index].id, title, findings: [{ ...newFinding(title), id: defaultChecklist().sections[index].items[0].id, ...(report?.[legacyKeys[index]] ? { outcome: 'assessed' as const, condition: report[legacyKeys[index]] } : {}) }] })),
        photos: (report?.photos ?? []).map(publicId => ({ id: crypto.randomUUID(), publicId })),
    };
    return { formatVersion: 2, mileage: report?.mileage ?? '', fuelLevel: report?.fuelLevel, passedInspection: report?.passedInspection, additionalNotes: report?.additionalNotes ?? '', recommendations: report?.recommendations ?? '', content };
}
export function completionIssues(values: ReportFormValues): string[] {
    const issues: string[] = [];
    if (!values.mileage.trim() || !Number.isFinite(Number(values.mileage)) || Number(values.mileage) <= 0) issues.push('Enter a positive mileage.');
    if (!values.fuelLevel) issues.push('Record the fuel level.');
    if (values.passedInspection === undefined) issues.push('Choose the overall inspection outcome.');
    if (!values.content.photos.length) issues.push('Attach at least one evidence photo.');
    if (!values.content.sections.length) issues.push('Add an inspection section.');
    values.content.sections.forEach(section => {
        if (!section.findings.length) issues.push(`${section.title}: add at least one finding.`);
        section.findings.forEach(finding => {
            if (finding.outcome === 'pending') issues.push(`${section.title} / ${finding.title}: record an assessment or limitation.`);
            if (finding.outcome === 'assessed' && !finding.condition) issues.push(`${finding.title}: choose a condition.`);
            if (finding.outcome === 'not_inspected' && !finding.reason?.trim()) issues.push(`${finding.title}: explain why it was not inspected.`);
            if (finding.severity === 'urgent' && (!finding.observation?.trim() || !finding.recommendedAction?.trim())) issues.push(`${finding.title}: urgent findings need an observation and action.`);
        });
    });
    return issues;
}

export function writePayload(report: IInspectionReport): Partial<ReportFormValues> {
    return { formatVersion: 2, mileage: report.mileage, fuelLevel: report.fuelLevel, passedInspection: report.passedInspection, additionalNotes: report.additionalNotes, recommendations: report.recommendations, content: report.content };
}
