import { describe, expect, it } from '@jest/globals';
import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';
import { tyreParts, type TyreMark } from '../domain/reporting/tyres-template';
import { reportDiagrams } from '../domain/reporting/diagram-template';
import { reportContentSchema } from '../domain/reporting/report-content';
import { prepareReportWrite } from '../domain/reporting/report-write';

const mark: TyreMark = {
    part: 'front-left',
    condition: 'attention',
    issues: ['Uneven wear'],
    treadDepthMm: 3.2,
    pressurePsi: 0,
    photoIds: ['photo'],
};
const base = { photos: [{ id: 'photo', publicId: 'test/tyre' }], sections: [] };
const tyres = { template: 'tyres-v1', marks: [mark] };
const content = {
    ...base,
    tyres,
    exterior: {
        template: 'exterior-v1',
        marks: [{ part: 'bonnet', condition: 'original', photoIds: [], issues: [] }],
    },
};

describe('tyres and wheels contract', () => {
    const frontend = resolve(__dirname, '../../../frontend/src');
    (existsSync(frontend) ? it : it.skip)(
        'ships identical tyre geometry and diagram settings in both builds',
        () => {
            for (const file of ['tyres-template.ts', 'report-tyres.ts', 'diagram-template.ts']) {
                const body = (path: string) => readFileSync(path, 'utf8').split('\n').slice(1);
                expect(body(resolve(frontend, 'features/inspection', file))).toEqual(
                    body(resolve(__dirname, '../domain/reporting', file)),
                );
            }
        },
    );
    it('orders all six positions independently of the exterior and preserves zero and blank readings', () => {
        const marks = tyreParts
            .map(({ id }) =>
                id === 'front-left'
                    ? mark
                    : { part: id, condition: 'ok', issues: [], photoIds: [] },
            )
            .reverse();
        const valid = reportContentSchema.parse({ ...content, tyres: { ...tyres, marks } });
        const [panels, wheels] = reportDiagrams(valid);
        expect(panels.rows[0].part.number).toBe(1);
        expect(wheels.rows.map((row) => row.part.id)).toEqual(tyreParts.map((part) => part.id));
        expect(wheels.rows[0].part.number).toBe(1);
        expect(wheels.rows[0].readings).toBe('Tread depth 3.2 mm · Pressure 0 PSI');
        expect(wheels.rows[1].readings).toBe('');
    });
    it('shows the manufacture year independently on each tyre including the spare', () => {
        const marks = tyreParts
            .filter(({ id }) => id !== 'rims')
            .map(({ id }, i) => ({
                part: id,
                condition: 'ok',
                issues: [],
                photoIds: [],
                manufactureYear: 2020 + i,
            }));
        const valid = reportContentSchema.parse({ ...base, tyres: { ...tyres, marks } });
        expect(reportDiagrams(valid)[0].rows.map((row) => row.readings)).toEqual([
            'Manufacture year 2020',
            'Manufacture year 2021',
            'Manufacture year 2022',
            'Manufacture year 2023',
            'Manufacture year 2024',
        ]);
    });
    it('preserves years omitted by older editors and allows an explicit clear', () => {
        const withYear = (manufactureYear: number | null) => ({
            content: { ...content, tyres: { ...tyres, marks: [{ ...mark, manufactureYear }] } },
        });
        const year = new Date().getUTCFullYear();
        const saved = prepareReportWrite(withYear(year), true);
        const retained = prepareReportWrite({ content }, true, saved);
        expect(retained.content?.tyres?.marks[0].manufactureYear).toBe(year);
        const cleared = prepareReportWrite(withYear(null), true, retained);
        expect(cleared.content?.tyres?.marks[0].manufactureYear).toBeNull();
    });
    it.each([
        { manufactureYear: '2023' },
        { manufactureYear: 24 },
        { manufactureYear: 2023.5 },
        { manufactureYear: new Date().getUTCFullYear() + 1 },
        {
            part: 'rims',
            treadDepthMm: undefined,
            pressurePsi: undefined,
            issues: [],
            manufactureYear: 2024,
        },
        { part: 'unknown' },
        { condition: 'pass' },
        { issues: ['Dent'] },
        { issues: ['Cracked', 'Cracked'] },
        { pressurePsi: -1 },
        { pressurePsi: Infinity },
        { treadDepthMm: NaN },
        { treadDepthMm: -1 },
        { treadDepthMm: '3' },
        { pressurePsi: null },
        { photoIds: ['missing'] },
        { photoIds: ['photo', 'photo'] },
        { note: 'x'.repeat(2001) },
        { path: 'html' },
        { part: 'rims', issues: ['Rim bent'] },
        { part: 'rims', treadDepthMm: undefined, pressurePsi: undefined, issues: ['Low tread'] },
    ])('rejects invalid position data %#', (invalid) => {
        expect(
            reportContentSchema.safeParse({
                ...content,
                tyres: { ...tyres, marks: [{ ...mark, ...invalid }] },
            }).success,
        ).toBe(false);
    });
    it('allows a rim observation but rejects duplicate parts and unknown versions', () => {
        const rim = {
            part: 'rims',
            condition: 'repair_needed',
            issues: ['Rim bent'],
            photoIds: [],
        };
        expect(
            reportContentSchema.safeParse({ ...base, tyres: { ...tyres, marks: [rim] } }).success,
        ).toBe(true);
        for (const invalid of [{ marks: [rim, rim] }, { template: 'tyres-v9' }])
            expect(
                reportContentSchema.safeParse({ ...content, tyres: { ...tyres, ...invalid } })
                    .success,
            ).toBe(false);
    });
    it('preserves omitted diagrams and lets inspectors clear just one explicitly', () => {
        const existing = prepareReportWrite({ content }, true);
        expect(prepareReportWrite({ content: base }, true, existing).content).toEqual(content);
        expect(() =>
            prepareReportWrite(
                { content: { ...base, exterior: content.exterior, photos: [] } },
                true,
                existing,
            ),
        ).toThrow('preserve tyres evidence');
        expect(
            prepareReportWrite(
                { content: { ...base, tyres: { ...tyres, marks: [] } } },
                true,
                existing,
            ).content,
        ).toEqual({ ...content, tyres: { ...tyres, marks: [] } });
    });
});
