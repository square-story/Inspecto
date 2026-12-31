import { describe, it, expect, jest } from '@jest/globals';
import inspectionModel, { IInspectionDocument } from '../models/inspection.model';
import { renderReportHtml } from '../domain/reporting/report-html';
import { generateInspectionPDF } from '../utils/pdf.utils';
import { loadReportPhoto } from '../utils/cloudinary.utils';
import { prepareReportWrite } from '../domain/reporting/report-write';
jest.mock('../utils/cloudinary.utils', () => ({ loadReportPhoto: jest.fn() }));
function fixture(): IInspectionDocument {
    const inspection = new inspectionModel({
        bookingReference: 'INS-TEST',
        report: {
            version: 3,
            formatVersion: 2,
            mileage: '1200',
            fuelLevel: 'half',
            passedInspection: false,
            status: 'completed',
            content: {
                sections: [
                    {
                        id: 'brakes',
                        title: 'Brakes',
                        findings: [
                            {
                                id: 'pad',
                                title: 'Brake pad',
                                outcome: 'assessed',
                                condition: 'poor',
                                severity: 'urgent',
                                observation: '<script>alert(1)</script>',
                                recommendedAction: 'Replace <pads>',
                                photoIds: ['photo'],
                                measurements: [
                                    { id: 'reading', label: 'Thickness', value: 2, unit: 'mm' },
                                ],
                            },
                        ],
                    },
                ],
                photos: [{ id: 'photo', publicId: 'test/photo', caption: 'Pad evidence' }],
            },
        },
    });
    // Populated document shapes are supplied without a live database.
    Object.defineProperty(inspection, 'vehicle', {
        value: { make: 'Test', vehicleModel: 'Car', registrationNumber: 'TEST-1' },
    });
    Object.defineProperty(inspection, 'inspector', {
        value: { firstName: 'Test', lastName: 'Inspector' },
    });
    return inspection;
}
describe('report delivery', () => {
    it('renders evidence, measurements, prioritized actions, and escapes authored HTML', () => {
        const html = renderReportHtml(fixture(), []);
        expect(html).toContain('Thickness');
        expect(html).toContain('2 mm');
        expect(html).toContain('Recommended actions');
        expect(html).toContain('Photo 1');
        expect(html).toContain('&lt;script&gt;');
        expect(html).not.toContain('<script>');
        expect(html).toContain('Photo unavailable');
    });
    it('prints panel badges in template order, escapes notes and groups panel photos', async () => {
        const inspection = fixture();
        const content = inspection.report!.content!;
        content.sections[0].findings[0].photoIds = [];
        expect(renderReportHtml(inspection, [])).not.toContain('Exterior condition');
        content.exterior = {
            template: 'exterior-v1',
            marks: [
                {
                    part: 'rear-right-door',
                    condition: 'damaged',
                    issues: ['Dent'],
                    note: '<script>bad()</script>',
                    photoIds: ['photo'],
                },
                {
                    part: 'bonnet',
                    condition: 'partially_repainted',
                    issues: ['Paint mismatch'],
                    photoIds: [],
                },
            ],
        };
        const html = renderReportHtml(inspection, []);
        expect(html).toContain('1. Bonnet · Partially repainted');
        expect(html).toContain('2. Rear-right door · Damaged');
        expect(html).toContain('Paint mismatch');
        expect(html).toContain('&lt;script&gt;bad()&lt;/script&gt;');
        expect(html).not.toContain('General photo evidence');
        expect(html).toContain('Photo 1 · Pad evidence');
        expect(html.match(/<circle /g)).toHaveLength(2);
        content.exterior.marks[0].note = 'Panel damage. '.repeat(140);
        jest.mocked(loadReportPhoto).mockRejectedValue(new Error('Missing'));
        const buffer = await generateInspectionPDF(inspection);
        expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
        expect((buffer.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length).toBeGreaterThan(
            1,
        );
    }, 30000);
    it('prints the tyre diagram, readings and linked photos in position order', async () => {
        const inspection = fixture();
        const content = inspection.report!.content!;
        content.sections[0].findings[0].photoIds = [];
        expect(renderReportHtml(inspection, [])).not.toContain('Tyres &amp; Wheels');
        content.tyres = {
            template: 'tyres-v1',
            marks: [
                { part: 'rims', condition: 'repair_needed', issues: ['Rim bent'], photoIds: [] },
                {
                    part: 'front-left',
                    condition: 'attention',
                    issues: ['Uneven wear'],
                    treadDepthMm: 3.2,
                    pressurePsi: 0,
                    manufactureYear: 2022,
                    note: '<strong>Inside</strong>',
                    photoIds: ['photo'],
                },
            ],
        };
        const html = renderReportHtml(inspection, []);
        expect(html).toContain('Tyres &amp; Wheels · 2 of 6 positions recorded');
        expect(html).toContain('1. Front-left tyre · Attention');
        expect(html).toContain('2. Wheel rims · Repair needed');
        expect(html).toContain('Tread depth 3.2 mm · Pressure 0 PSI · Manufacture year 2022');
        expect(html).toContain('&lt;strong&gt;Inside&lt;/strong&gt;');
        expect(html).toContain('Photo 1 · Pad evidence');
        expect(html).not.toContain('General photo evidence');
        expect(html.match(/<circle /g)).toHaveLength(2);
        jest.mocked(loadReportPhoto).mockRejectedValue(new Error('Missing'));
        const buffer = await generateInspectionPDF(inspection);
        expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
        expect(buffer.length).toBeGreaterThan(5000);
    }, 30000);
    it('prints engine observations in order, with a schematic warning and evidence', async () => {
        const inspection = fixture();
        const content = inspection.report!.content!;
        content.sections[0].findings[0].photoIds = [];
        content.photos[0].caption = 'Hose joint';
        content.engine = { template: 'engine-v1', marks: [] };
        expect(renderReportHtml(inspection, [])).not.toContain('Engine bay');
        content.engine.marks = [
            {
                part: 'hoses',
                condition: 'repair_needed',
                issues: ['Coolant leak', 'Cracked hose'],
                note: 'Upper <joint>',
                photoIds: ['photo'],
            },
            { part: 'belts-pulleys', condition: 'attention', issues: ['Noise'], photoIds: [] },
        ];
        const html = renderReportHtml(inspection, []);
        expect(html).toContain('Engine bay · 2 of 11 components recorded');
        expect(html).toContain('Component locations vary by vehicle.');
        expect(html).toContain('1. Belts &amp; pulleys · Attention');
        expect(html).toContain('2. Hoses · Repair needed');
        expect(html).toContain('Coolant leak · Cracked hose');
        expect(html).toContain('Upper &lt;joint&gt;');
        expect(html).toContain('Photo 1 · Hose joint');
        expect(html).not.toContain('General photo evidence');
        expect(html.match(/<circle /g)).toHaveLength(2);
        jest.mocked(loadReportPhoto).mockRejectedValue(new Error('Missing'));
        const pdf = await generateInspectionPDF(inspection);
        expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
        expect(pdf.length).toBeGreaterThan(5000);
    }, 30000);
    it('preserves clips in older drafts and publishes only caption text without step metadata', () => {
        const inspection = fixture();
        const content = inspection.report!.content!;
        const videos = [{ id: '621dda3e-30cd-4cd8-b185-01b3b3bea511', caption: 'Start <idle>' }];
        const progress = {
            current: 'outcome',
            completed: ['details', 'diagrams', 'section:brakes'],
        };
        const saved = prepareReportWrite({ content: { ...content, progress, videos } }, true);
        expect(prepareReportWrite({ content }, true, saved).content?.videos).toEqual(videos);
        expect(
            prepareReportWrite({ content: { ...content, videos: [] } }, true, saved).content
                ?.videos,
        ).toEqual([]);
        const published = prepareReportWrite(
            { content: saved.content, mileage: '100', passedInspection: false, fuelLevel: 'half' },
            false,
        );
        expect(published.content?.progress).toBeUndefined();
        expect(saved.content?.progress).toEqual(progress);
        inspection.report!.content = published.content;
        const html = renderReportHtml(inspection, []);
        expect(html).toContain('Start &lt;idle&gt;');
        expect(html).not.toContain(videos[0].id);
    });
    it('keeps legacy ratings and gallery photos renderable', () => {
        const inspection = fixture();
        inspection.set('report', {
            version: 0,
            mileage: '100',
            passedInspection: true,
            brakesCondition: 'fair',
            photos: ['legacy/photo'],
        });
        const html = renderReportHtml(inspection, []);
        expect(html).toContain('Brakes');
        expect(html).toContain('fair');
        expect(html).toContain('General photo evidence');
    });
    it('does not publish pending findings', () => {
        const report = fixture().report!;
        report.content!.sections[0].findings[0] = {
            id: 'pending',
            title: 'Engine',
            outcome: 'pending',
            photoIds: [],
            measurements: [],
        };
        expect(() =>
            prepareReportWrite(
                {
                    formatVersion: 2,
                    mileage: '100',
                    fuelLevel: 'half',
                    passedInspection: true,
                    content: report.content,
                },
                false,
            ),
        ).toThrow('Complete every assessment');
    });
    it('publishes complete structured reports without fake legacy ratings', () => {
        const report = fixture().report!;
        const prepared = prepareReportWrite(
            {
                formatVersion: 2,
                mileage: '100',
                fuelLevel: 'half',
                passedInspection: false,
                content: report.content,
            },
            false,
        );
        expect(prepared.status).toBe('completed');
        expect(prepared.brakesCondition).toBeUndefined();
    });
    it('produces a real PDF despite missing private assets', async () => {
        jest.mocked(loadReportPhoto).mockRejectedValue(new Error('Asset unavailable'));
        const inspection = fixture();
        inspection.report!.additionalNotes = 'Long observation with readable wrapping. '.repeat(
            200,
        );
        const buffer = await generateInspectionPDF(inspection);
        expect(buffer.subarray(0, 5).toString()).toBe('%PDF-');
        expect(buffer.length).toBeGreaterThan(5000);
        expect((buffer.toString('latin1').match(/\/Type \/Page\b/g) ?? []).length).toBeGreaterThan(
            1,
        );
    }, 30_000);
});
