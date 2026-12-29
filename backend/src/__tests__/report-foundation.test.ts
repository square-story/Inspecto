import { describe, it, expect } from '@jest/globals';
import { reportContentSchema, ReportContent } from '../domain/reporting/report-content';
import { prepareReportWrite } from '../domain/reporting/report-write';
import { readReportContent } from '../domain/reporting/report-read';
import inspectionModel from '../models/inspection.model';

const content = (): ReportContent => ({
    sections: [
        {
            id: 'brakes',
            title: 'Brakes',
            findings: [
                {
                    id: 'front-pads',
                    title: 'Front brake pads',
                    outcome: 'assessed',
                    condition: 'poor',
                    severity: 'urgent',
                    observation: 'Pads worn',
                    recommendedAction: 'Replace pads',
                    photoIds: ['photo-1'],
                    measurements: [
                        { id: 'reading-1', label: 'Pad thickness', value: 2, unit: 'mm' },
                    ],
                },
            ],
        },
    ],
    photos: [{ id: 'photo-1', publicId: 'inspections/pads', caption: 'Front left' }],
});
const legacy = {
    mileage: '12000',
    exteriorCondition: 'good',
    interiorCondition: 'good',
    engineCondition: 'good',
    tiresCondition: 'fair',
    lightsCondition: 'good',
    brakesCondition: 'poor',
    suspensionCondition: 'good',
    fuelLevel: 'half',
    passedInspection: false,
    photos: ['inspections/old'],
};

describe('report foundation', () => {
    it('round trips structured content through Mongoose without a database', () => {
        const report = prepareReportWrite({ ...legacy, content: content() }, true);
        const document = new inspectionModel({ report });
        expect(document.toObject().report?.content).toEqual(content());
        expect(report.formatVersion).toBe(2);
    });
    it('preserves historical reports and projects only known facts', () => {
        const old = prepareReportWrite(legacy, false);
        delete old.formatVersion;
        const before = JSON.stringify(old);
        const projected = readReportContent(old);
        expect(projected.sections).toHaveLength(7);
        expect(projected.photos).toEqual([{ id: 'legacy-photo-0', publicId: 'inspections/old' }]);
        expect(projected.sections[0].findings[0].severity).toBeUndefined();
        expect(
            projected.sections.every((section) => section.findings[0].photoIds.length === 0),
        ).toBe(true);
        expect(JSON.stringify(old)).toBe(before);
    });
    it('does not invent missing legacy ratings', () => {
        expect(readReportContent(prepareReportWrite({}, true)).sections).toEqual([]);
    });
    it('keeps structured evidence when an older form omits it', () => {
        const existing = prepareReportWrite({ content: content() }, true);
        const next = prepareReportWrite(legacy, true, existing);
        expect(next.content).toEqual(existing.content);
        expect(next.formatVersion).toBe(2);
        expect(prepareReportWrite(legacy, false, existing).content).toEqual(existing.content);
    });
    it('blocks downgrades, unknown formats, and client lifecycle fields', () => {
        const existing = prepareReportWrite({ content: content() }, true);
        expect(() => prepareReportWrite({ formatVersion: 1 }, true, existing)).toThrow(
            'downgraded',
        );
        expect(() => prepareReportWrite({ formatVersion: 3 }, true)).toThrow();
        expect(() =>
            prepareReportWrite({ status: 'completed', reportPdfUrl: 'untrusted' }, true),
        ).toThrow();
        expect(() => prepareReportWrite({ formatVersion: 2 }, true)).toThrow('requires content');
    });
    it('accepts partial drafts but checks completion before publishing legacy reports', () => {
        expect(prepareReportWrite({}, true).submittedAt).toBeUndefined();
        expect(() => prepareReportWrite({}, false)).toThrow('Complete all report fields');
        expect(prepareReportWrite(legacy, false).submittedAt).toBeInstanceOf(Date);
    });
    it.each(['0', '-1', 'Infinity', 'abc', ' '])(
        'rejects invalid submitted mileage %s',
        (mileage) => {
            expect(() => prepareReportWrite({ ...legacy, mileage }, false)).toThrow();
        },
    );
    it('rejects dangling evidence references and duplicate identifiers', () => {
        const missing = content();
        missing.photos = [];
        expect(reportContentSchema.safeParse(missing).success).toBe(false);
        const duplicate = content();
        duplicate.photos[0].id = 'brakes';
        expect(reportContentSchema.safeParse(duplicate).success).toBe(false);
    });
    it('requires explicit reasons for uninspected findings', () => {
        const data = content();
        data.sections[0].findings[0] = {
            id: 'missing',
            title: 'Underbody',
            outcome: 'not_inspected',
            photoIds: [],
            measurements: [],
        };
        expect(reportContentSchema.safeParse(data).success).toBe(false);
        data.sections[0].findings[0].reason = 'Lift unavailable';
        expect(reportContentSchema.safeParse(data).success).toBe(true);
    });
    it('rejects incomplete urgent findings and nonfinite measurements', () => {
        const data = content();
        delete data.sections[0].findings[0].recommendedAction;
        expect(reportContentSchema.safeParse(data).success).toBe(false);
        const measurement = content();
        measurement.sections[0].findings[0].measurements[0].value = Infinity;
        expect(reportContentSchema.safeParse(measurement).success).toBe(false);
    });
    it('rejects oversized collections and unexpected nested fields', () => {
        expect(
            reportContentSchema.safeParse({
                ...content(),
                photos: Array(101).fill(content().photos[0]),
            }).success,
        ).toBe(false);
        expect(reportContentSchema.safeParse({ ...content(), unexpected: true }).success).toBe(
            false,
        );
    });
});

describe('visual evidence metadata', () => {
    it('retains original references and bounded damage locations', () => {
        const data = content();
        data.photos[0].originalPublicId = 'inspections/original';
        data.photos[0].shot = 'Front';
        data.sections[0].findings[0].damageLocation = { x: 25, y: 75 };
        expect(reportContentSchema.parse(data)).toEqual(data);
        data.sections[0].findings[0].damageLocation.x = 101;
        expect(reportContentSchema.safeParse(data).success).toBe(false);
    });
    it('rejects external and traversal image references', () => {
        const data = content();
        data.photos[0].publicId = 'https://example.com/image';
        expect(reportContentSchema.safeParse(data).success).toBe(false);
        data.photos[0].publicId = 'images/../private';
        expect(reportContentSchema.safeParse(data).success).toBe(false);
    });
});
