import { describe, it, expect } from '@jest/globals';
import { cabinParts } from '../domain/reporting/cabin-template';
import { reportContentSchema } from '../domain/reporting/report-content';
import { reportDiagrams } from '../domain/reporting/diagram-template';
import { prepareReportWrite } from '../domain/reporting/report-write';
import { renderDiagram } from '../domain/reporting/diagram-html';
const base = { photos: [{ id: 'photo', publicId: 'test/door' }], sections: [] };
const mark = {
    part: 'door-trims',
    condition: 'attention',
    issues: ['Worn'],
    note: 'Right side',
    photoIds: ['photo'],
};
const cabin = { template: 'cabin-v1', marks: [mark] };
describe('cabin assessment', () => {
    it('numbers independent areas in order and prints captioned evidence', () => {
        const data = reportContentSchema.parse({
            ...base,
            cabin: { ...cabin, marks: cabinParts.map((p) => ({ ...mark, part: p.id })).reverse() },
        });
        const [scene] = reportDiagrams(data);
        expect(scene.rows).toHaveLength(10);
        const html = renderDiagram(
            scene,
            (id) => 'Image ' + id,
            (text) => text,
        );
        expect(html).toContain('1. Driver seat · Attention');
        expect(html).toContain('10. AC vents & controls');
        expect(html).toContain('Image photo');
    });
    it('protects links on older saves and preserves the photo after an explicit clear', () => {
        const saved = prepareReportWrite({ content: { ...base, cabin } }, true);
        expect(prepareReportWrite({ content: base }, true, saved).content?.cabin).toEqual(cabin);
        expect(() => prepareReportWrite({ content: { ...base, photos: [] } }, true, saved)).toThrow(
            'preserve cabin',
        );
        expect(
            prepareReportWrite(
                { content: { ...base, cabin: { ...cabin, marks: [] } } },
                true,
                saved,
            ).content?.photos,
        ).toEqual(base.photos);
    });
    it.each([
        { part: 'radiator' },
        { condition: 'bad' },
        { issues: ['Noise'] },
        { issues: ['Worn', 'Worn'] },
        { photoIds: ['missing'] },
    ])('rejects invalid cabin data %p', (fields) => {
        expect(
            reportContentSchema.safeParse({
                ...base,
                cabin: { ...cabin, marks: [{ ...mark, ...fields }] },
            }).success,
        ).toBe(false);
    });
});
