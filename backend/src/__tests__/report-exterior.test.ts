import { diagramScene, exteriorTemplate } from '../domain/reporting/diagram-template';
import { describe, expect, it } from '@jest/globals';
import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';
import { exteriorParts, ExteriorMark } from '../domain/reporting/exterior-template';
import { reportContentSchema } from '../domain/reporting/report-content';
import { prepareReportWrite } from '../domain/reporting/report-write';

const mark: ExteriorMark = {
    part: 'front-left-door',
    condition: 'damaged',
    issues: ['Dent'],
    note: 'Below the handle',
    photoIds: ['photo'],
};
const content = {
    photos: [{ id: 'photo', publicId: 'test/vehicle' }],
    sections: [],
    exterior: { template: 'exterior-v1', marks: [mark] },
};

describe('exterior assessment', () => {
    const frontend = resolve(
        __dirname,
        '../../../frontend/src/features/inspection/exterior-template.ts',
    );
    // The backend Docker build only contains backend sources.
    (existsSync(resolve(__dirname, '../../../frontend/src')) ? it : it.skip)(
        'keeps both template builds identical',
        () => {
            const backend = resolve(__dirname, '../domain/reporting/exterior-template.ts');
            const body = (file: string) => readFileSync(file, 'utf8').split('\n').slice(1);
            expect(body(frontend)).toEqual(body(backend));
        },
    );
    it('accepts all 13 distinct panels and numbers them in template order', () => {
        const marks = exteriorParts.map(({ id }) => ({ ...mark, part: id })).reverse();
        const valid = reportContentSchema.parse({
            ...content,
            exterior: { ...content.exterior, marks },
        });
        expect(
            diagramScene(exteriorTemplate, valid.exterior!.marks).rows.map((row) => row.part.id),
        ).toEqual(exteriorParts.map((part) => part.id));
        expect(new Set(marks.map((item) => item.part)).size).toBe(13);
    });
    it.each([
        { part: 'door' },
        { condition: 'pass' },
        { issues: ['Other'] },
        { issues: ['Dent', 'Dent'] },
        { photoIds: ['missing'] },
        { photoIds: ['photo', 'photo'] },
        { note: 'x'.repeat(2001) },
        { path: '<script>' },
    ])('rejects invalid mark fields %p', (invalid) => {
        expect(
            reportContentSchema.safeParse({
                ...content,
                exterior: { ...content.exterior, marks: [{ ...mark, ...invalid }] },
            }).success,
        ).toBe(false);
    });
    it('rejects unknown templates and repeated panels', () => {
        for (const invalid of [{ template: 'other' }, { marks: [mark, mark] }])
            expect(
                reportContentSchema.safeParse({
                    ...content,
                    exterior: { ...content.exterior, ...invalid },
                }).success,
            ).toBe(false);
    });
    it('preserves marks across old-client writes and requires explicit clearing', () => {
        const existing = prepareReportWrite({ content }, true);
        const legacy = { sections: [], photos: content.photos };
        expect(prepareReportWrite({ content: legacy }, true, existing).content?.exterior).toEqual(
            content.exterior,
        );
        expect(() =>
            prepareReportWrite({ content: { ...legacy, photos: [] } }, true, existing),
        ).toThrow('preserve exterior evidence');
        expect(
            prepareReportWrite(
                { content: { ...legacy, exterior: { ...content.exterior, marks: [] } } },
                true,
                existing,
            ).content?.exterior?.marks,
        ).toEqual([]);
    });
});
