import { describe, it, expect } from '@jest/globals';
import {
    defaultReportChecklist,
    reportChecklistSchema,
    assertRequiredChecklist,
} from '../domain/reporting/report-checklist';
import type { ReportContent } from '../domain/reporting/report-content';
describe('report checklist', () => {
    it('provides a valid deterministic default', () => {
        expect(reportChecklistSchema.safeParse(defaultReportChecklist()).success).toBe(true);
        expect(defaultReportChecklist()).toEqual(defaultReportChecklist());
        expect(defaultReportChecklist().sections).toHaveLength(9);
        expect(defaultReportChecklist().sections.flatMap(section => section.items)).toHaveLength(45);
    });
    it('enforces booked photo counts and labels independently of optional views', () => {
        const standard = defaultReportChecklist();
        const checklist = { ...standard, requiredPhotos: ['Front'], minimumPhotos: 2,
            sections: [{ id: 's', title: 'Cabin', items: [{id: 'i', title: 'Seats', required: false}] }] };
        expect(reportChecklistSchema.safeParse({...checklist, requiredPhotos: ['Unknown']}).success).toBe(false);
        expect(reportChecklistSchema.safeParse({...checklist, minimumPhotos: 101}).success).toBe(false);
        const content: ReportContent = { sections: [], photos: [{id:'1', publicId:'photo1'}] };
        expect(() => assertRequiredChecklist(content, checklist)).toThrow('Front');
        content.photos[0].shot = 'Front';
        expect(() => assertRequiredChecklist(content, checklist)).toThrow('2 photos');
        content.photos.push({id:'2', publicId:'photo2'});
        expect(() => assertRequiredChecklist(content, checklist)).not.toThrow();
    });
    it('rejects duplicate checklist identities', () => {
        const checklist = defaultReportChecklist();
        checklist.sections[1].id = checklist.sections[0].id;
        expect(reportChecklistSchema.safeParse(checklist).success).toBe(false);
    });
    it('requires every required check while allowing documented limitations', () => {
        const checklist = defaultReportChecklist();
        const content: ReportContent = { sections: [], photos: [] };
        expect(() => assertRequiredChecklist(content, checklist)).toThrow('required check');
        content.sections = checklist.sections.map((section) => ({
            id: section.id,
            title: section.title,
            findings: section.items.map((item) => ({
                id: item.id,
                title: item.title,
                outcome: 'not_inspected',
                reason: 'Access unavailable',
                measurements: [],
                photoIds: [],
            })),
        }));
        expect(() => assertRequiredChecklist(content, checklist)).not.toThrow();
        content.sections[0].findings[0].outcome = 'pending';
        expect(() => assertRequiredChecklist(content, checklist)).toThrow('required check');
    });
});
