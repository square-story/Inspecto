import { afterAll, beforeAll, describe, it, expect } from '@jest/globals';
import { createServer, Server } from 'http';
import { existsSync } from 'fs';
import { readFile } from 'fs/promises';
import { resolve, extname } from 'path';
import puppeteer, { Browser } from 'puppeteer';
const root = resolve(__dirname, '../../../frontend/dist');
const browserTests = existsSync(resolve(root, 'index.html')) ? describe : describe.skip;
browserTests('built report editor with stubbed API', () => {
    let server: Server;
    let browser: Browser;
    let origin: string;
    beforeAll(async () => {
        server = createServer(async (request, response) => {
            const path = new URL(request.url || '/', 'http://localhost').pathname;
            const target = path.startsWith('/assets/')
                ? resolve(root, `.${path}`)
                : resolve(root, 'index.html');
            if (!target.startsWith(`${root}/`)) {
                response.writeHead(404).end();
                return;
            }
            try {
                const data = await readFile(target);
                response.setHeader(
                    'Content-Type',
                    (
                        {
                            '.js': 'application/javascript',
                            '.css': 'text/css',
                            '.html': 'text/html',
                        } as Record<string, string>
                    )[extname(target)] || 'application/octet-stream',
                );
                response.end(data);
            } catch {
                response.writeHead(404).end();
            }
        });
        await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
        const address = server.address();
        if (!address || typeof address === 'string') throw new Error('No browser test port');
        origin = `http://127.0.0.1:${address.port}`;
        browser = await puppeteer.launch({
            headless: true,
            args: ['--no-sandbox', '--disable-setuid-sandbox'],
        });
    });
    afterAll(async () => {
        await browser?.close();
        if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    });
    it('loads, saves a versioned draft, links evidence, and validates pending findings', async () => {
        const page = await browser.newPage();
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(String(error)));
        await page.evaluateOnNewDocument(() => {
            Object.defineProperty(window, 'Stripe', {
                value: () => ({ _registerWrapper: () => undefined }),
                configurable: true,
            });
            localStorage.setItem('accessToken', 'browser-test-only');
            localStorage.setItem('role', 'inspector');
            localStorage.setItem('userStatus', 'active');
        });
        const report = {
            formatVersion: 2,
            status: 'draft',
            version: 0,
            mileage: '100',
            fuelLevel: 'half',
            passedInspection: true,
            content: {
                sections: [
                    {
                        id: 'brakes',
                        title: 'Brakes',
                        findings: [
                            {
                                id: 'pads',
                                title: 'Brake pads',
                                outcome: 'assessed',
                                condition: 'good',
                                photoIds: ['photo'],
                                measurements: [],
                            },
                        ],
                    },
                ],
                photos: [{ id: 'photo', publicId: 'test/photo', caption: 'Brake evidence' }],
            },
        };
        const inspection = {
            _id: '507f1f77bcf86cd799439011',
            bookingReference: 'BROWSER-TEST',
            status: 'confirmed',
            vehicle: { make: 'Test', vehicleModel: 'Car', registrationNumber: 'TEST' },
            inspectionType: { name: 'Basic' },
            report,
        };
        const writes: { expectedVersion: number; reportData: typeof report }[] = [];
        await page.setRequestInterception(true);
        page.on('request', (request) => {
            const url = request.url();
            if (request.method() === 'OPTIONS') {
                void request.respond({
                    status: 204,
                    headers: {
                        'Access-Control-Allow-Origin': origin,
                        'Access-Control-Allow-Credentials': 'true',
                        'Access-Control-Allow-Headers': 'authorization,content-type',
                        'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
                    },
                });
                return;
            }
            if (request.resourceType() === 'fetch' || request.resourceType() === 'xhr') {
                let data: unknown = {};
                if (url.includes('/inspector/details'))
                    data = {
                        _id: 'inspector',
                        firstName: 'Test',
                        lastName: 'Inspector',
                        isCompleted: true,
                        isListed: true,
                        profile_image: '',
                        status: 'APPROVED',
                    };
                else if (url.includes('/submit-report')) {
                    const payload = JSON.parse(
                        request.postData() || '{}',
                    ) as (typeof writes)[number];
                    writes.push(payload);
                    Object.assign(report, payload.reportData, { version: report.version + 1 });
                    data = { report, pdfUrl: '' };
                } else if (url.includes('/inspections/')) data = { inspection };
                else if (url.includes('/signed-url'))
                    data = {
                        signedUrl:
                            'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==',
                    };
                else if (url.includes('/inspections')) data = { inspections: [inspection] };
                void request.respond({
                    status: 200,
                    contentType: 'application/json',
                    headers: {
                        'Access-Control-Allow-Origin': origin,
                        'Access-Control-Allow-Credentials': 'true',
                    },
                    body: JSON.stringify(data),
                });
            } else if (url.startsWith(origin) || url.startsWith('data:')) void request.continue();
            else void request.respond({ status: 204, body: '' });
        });
        await page.goto(`${origin}/inspector/dashboard/inspection/${inspection._id}`, {
            waitUntil: 'networkidle0',
        });
        await page.waitForSelector('input[id="mileage"]');
        await page.locator('input[id="mileage"]').fill('150');
        await page.evaluate(() => {
            Array.from(document.querySelectorAll('button'))
                .find((button) => button.textContent === 'Save draft')
                ?.click();
        });
        await page.waitForFunction(() => document.body.textContent?.includes('Saved at'));
        expect(writes[0].expectedVersion).toBe(0);
        expect(writes[0].reportData.mileage).toBe('150');
        expect(writes[0].reportData.content.sections[0].findings[0].photoIds).toEqual(['photo']);
        await page.evaluate(() => {
            Array.from(document.querySelectorAll('button'))
                .find((button) => button.textContent === 'Add finding')
                ?.click();
        });
        await page.evaluate(() => {
            Array.from(document.querySelectorAll('button'))
                .find((button) => button.textContent === 'Review report')
                ?.click();
        });
        await page.waitForFunction(() =>
            document.body.textContent?.includes('record an assessment or limitation'),
        );
        expect(errors).toEqual([]);
        await page.close();
    }, 30_000);
});
