import { describe, expect, it } from '@jest/globals';
import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';
import { reportDiagrams } from '../domain/reporting/diagram-template';
import { engineParts, type EngineMark } from '../domain/reporting/engine-template';
import { reportContentSchema } from '../domain/reporting/report-content';
import { prepareReportWrite } from '../domain/reporting/report-write';

const mark: EngineMark = {
    part: 'hoses',
    condition: 'repair_needed',
    issues: ['Coolant leak', 'Cracked hose'],
    note: 'Upper joint',
    photoIds: ['detail'],
};
const base = { sections: [], photos: [{ id: 'detail', publicId: 'test/engine' }] };
const engine = { template: 'engine-v1', marks: [mark] };
const content = { ...base, engine };

describe('engine bay assessment', () => {
    const frontend = resolve(__dirname, '../../../frontend/src');
    (existsSync(frontend) ? it : it.skip)(
        'ships the same engine geometry, conditions and validation in both builds',
        () => {
            for (const file of [
                'cabin-template.ts',
                'engine-template.ts',
                'mechanical-template.ts',
                'report-engine.ts',
            ]) {
                const body = (path: string) => readFileSync(path, 'utf8').split('\n').slice(1);
                expect(body(resolve(frontend, 'features/inspection', file))).toEqual(
                    body(resolve(__dirname, '../domain/reporting', file)),
                );
            }
        },
    );
    it('assigns eleven badges in component order and restarts numbering for each diagram', () => {
        const marks = engineParts.map(({ id }) => ({ ...mark, part: id })).reverse();
        const saved = reportContentSchema.parse({
            ...content,
            engine: { ...engine, marks },
            tyres: {
                template: 'tyres-v1',
                marks: [{ part: 'rims', condition: 'ok', issues: [], photoIds: ['detail'] }],
            },
        });
        const [tyres, bay] = reportDiagrams(saved);
        expect(tyres.rows[0].part.number).toBe(1);
        expect(bay.rows).toHaveLength(11);
        expect(bay.rows.map((row) => [row.part.id, row.part.number])).toEqual(
            engineParts.map(({ id }, index) => [id, index + 1]),
        );
        expect(bay.rows.every((row) => !row.readings)).toBe(true);
    });
    it.each([
        { part: 'engine' },
        { condition: 'damaged' },
        { issues: ['Dent'] },
        { issues: ['Smoke', 'Smoke'] },
        { photoIds: ['detail', 'detail'] },
        { photoIds: ['unknown'] },
        { note: 'a'.repeat(2001) },
        { pressurePsi: 12 },
        { path: '<svg>' },
    ])('rejects invalid engine observations %p', (invalid) => {
        expect(
            reportContentSchema.safeParse({
                ...base,
                engine: { ...engine, marks: [{ ...mark, ...invalid }] },
            }).success,
        ).toBe(false);
    });
    it('rejects duplicate components and unsupported template versions', () => {
        for (const invalid of [{ template: 'engine-v2' }, { marks: [mark, mark] }])
            expect(
                reportContentSchema.safeParse({ ...base, engine: { ...engine, ...invalid } })
                    .success,
            ).toBe(false);
    });
    it('preserves omitted marks, refuses dangling evidence and accepts explicit clears', () => {
        const saved = prepareReportWrite({ content }, true);
        expect(prepareReportWrite({ content: base }, true, saved).content).toEqual(content);
        expect(() => prepareReportWrite({ content: { ...base, photos: [] } }, true, saved)).toThrow(
            'preserve engine evidence',
        );
        const cleared = prepareReportWrite(
            { content: { ...base, engine: { ...engine, marks: [] } } },
            true,
            saved,
        );
        expect(cleared.content?.engine?.marks).toEqual([]);
        expect(cleared.content?.photos).toEqual(base.photos);
        expect(reportDiagrams(cleared.content!)).toEqual([]);
    });
});
