import { afterEach, describe, it, expect, jest } from '@jest/globals';
import { loadReportPhoto } from '../utils/cloudinary.utils';
jest.mock('../config/app.config', () => ({
    __esModule: true,
    default: { cloud_name: 'report-tests', api_key: 'test-key', api_secret: 'test-secret' },
}));
afterEach(() => {
    jest.restoreAllMocks();
});
describe('PDF media boundary', () => {
    it('fetches only a generated Cloudinary URL with redirects disabled', async () => {
        const fetch = jest.spyOn(global, 'fetch').mockResolvedValue(
            new Response(new Uint8Array([1, 2, 3]), {
                headers: { 'content-type': 'image/jpeg' },
            }),
        );
        expect(await loadReportPhoto('inspections/photo')).toEqual(Buffer.from([1, 2, 3]));
        expect(fetch).toHaveBeenCalledWith(
            expect.stringMatching(/^https:\/\/res.cloudinary.com\/report-tests\//),
            expect.objectContaining({ redirect: 'error' }),
        );
    });
    it('rejects external URLs and traversal before making a request', async () => {
        const fetch = jest.spyOn(global, 'fetch');
        await expect(loadReportPhoto('http://127.0.0.1/private')).rejects.toThrow('Invalid image');
        await expect(loadReportPhoto('folder/../private')).rejects.toThrow('Invalid image');
        expect(fetch).not.toHaveBeenCalled();
    });
    it('rejects non-image and oversized responses', async () => {
        const fetch = jest
            .spyOn(global, 'fetch')
            .mockResolvedValue(new Response('html', { headers: { 'content-type': 'text/html' } }));
        await expect(loadReportPhoto('image')).rejects.toThrow('unavailable');
        fetch.mockResolvedValue(
            new Response(new Uint8Array(4 * 1024 * 1024 + 1), {
                headers: { 'content-type': 'image/jpeg' },
            }),
        );
        await expect(loadReportPhoto('image')).rejects.toThrow('size limit');
    });
});
