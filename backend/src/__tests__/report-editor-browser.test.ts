import { packageSchema, type ReportChecklist } from '../domain/reporting/package-schema';
import { standardChecklist } from '../domain/reporting/standard-checklist';
import { cabinParts } from '../domain/reporting/cabin-template';
import { engineParts, engineIssues } from '../domain/reporting/engine-template';
import { tyreParts } from '../domain/reporting/tyres-template';
import { tmpdir } from 'os';
import { mkdtemp, rm } from 'fs/promises';
import { exteriorParts } from '../domain/reporting/exterior-template';
import { afterAll, beforeAll, describe, it, expect } from '@jest/globals';
import { createServer, Server } from 'http';
import { existsSync } from 'fs';
import { readFile } from 'fs/promises';
import { resolve, extname } from 'path';
import puppeteer, { Browser, Page } from 'puppeteer';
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
            args: [
                '--no-sandbox',
                '--disable-setuid-sandbox',
                '--use-fake-device-for-media-stream',
                '--use-fake-ui-for-media-stream',
            ],
        });
    });
    afterAll(async () => {
        await browser?.close();
        if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
    });
    async function openEditor(
        hold: {
            tyreChecklist?: boolean;
            startWithPendingChecks?: boolean;
            checklist?: ReportChecklist;
            upload?: Promise<void>;
            draft?: Promise<void>;
            video?: { url: string; pending: Promise<void> };
        } = {},
    ) {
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
                        id: hold.tyreChecklist ? 'section-tires' : 'brakes',
                        title: hold.tyreChecklist ? 'Tyres and wheels' : 'Brakes',
                        findings: [
                            {
                                id: hold.tyreChecklist ? 'check-tires-5' : 'pads',
                                title: hold.tyreChecklist ? 'Spare tyre and tools' : 'Brake pads',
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
        if (hold.startWithPendingChecks && hold.checklist) {
            Object.assign(report.content, {
                sections: hold.checklist.sections.map(({ id, title, items }) => ({
                    id,
                    title,
                    findings: items.map((item) => ({
                        id: item.id,
                        title: item.title,
                        outcome: 'pending',
                        photoIds: [],
                        measurements: [],
                    })),
                })),
            });
        }
        const inspection = {
            _id: '507f1f77bcf86cd799439011',
            bookingReference: 'BROWSER-TEST',
            status: 'confirmed',
            vehicle: { make: 'Test', vehicleModel: 'Car', registrationNumber: 'TEST' },
            inspectionType: { name: 'Basic' },
            reportChecklist: hold.checklist,
            report,
        };
        const writes: { expectedVersion: number; reportData: typeof report }[] = [];
        await page.setRequestInterception(true);
        let uploads = 0;
        page.on('request', async (request) => {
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
                    await hold.draft;
                    Object.assign(report, payload.reportData, { version: report.version + 1 });
                    data = { report, pdfUrl: '' };
                } else if (url.includes('/image/upload')) {
                    uploads++;
                    await hold.upload;
                    data = { public_id: 'test/upload-' + uploads };
                } else if (url.includes('/report-videos') && hold.video) {
                    if (request.method() === 'POST') {
                        await hold.video.pending;
                        data = { id: '621dda3e-30cd-4cd8-b185-01b3b3bea511' };
                    } else data = { url: hold.video.url };
                } else if (url.includes('/report-revisions'))
                    data = {
                        revisions: [
                            {
                                version: 2,
                                report: { ...report, version: 2 },
                                createdAt: '2026-01-02',
                                reason: 'Update',
                            },
                        ],
                    };
                else if (url.includes('/inspections/')) data = { inspection };
                else if (url.includes('/signed-url'))
                    data = {
                        signedUrl:
                            'data:image/svg+xml,' +
                            encodeURIComponent(
                                '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400"><rect width="640" height="400" fill="white"/></svg>',
                            ),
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
        return { page, writes, errors, inspection };
    }

    async function click(page: Page, label: string) {
        await page.waitForFunction(
            (text) =>
                Array.from(document.querySelectorAll('button')).some(
                    (button) => button.textContent?.trim() === text && !button.matches(':disabled'),
                ),
            {},
            label,
        );
        await page.evaluate(
            (text) =>
                Array.from(document.querySelectorAll('button'))
                    .find((button) => button.textContent?.trim() === text)!
                    .click(),
            label,
        );
    }
    async function next(page: Page, target: string) {
        await click(page, 'Next');
        await page.waitForSelector(target);
    }
    async function reviewDiagrams(page: Page) {
        await next(page, '#edit-section-0');
        await next(page, '#passedInspection');
        await click(page, 'Review report');
        await page.waitForSelector('nav[aria-label="Report sections"]');
    }
    async function returnToDiagrams(page: Page) {
        await click(page, 'Continue editing');
        await click(page, 'Diagrams');
        await page.waitForSelector('#exterior-condition');
    }
    it('builds a package at phone width, validates sections, and keeps copies inactive', async () => {
        const page = await browser.newPage();
        page.setDefaultTimeout(6000);
        await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
        await page.evaluateOnNewDocument(() => {
            Object.defineProperty(window, 'Stripe', {
                value: () => ({ _registerWrapper: () => undefined }),
                configurable: true,
            });
            localStorage.setItem('accessToken', 'test-only');
            localStorage.setItem(
                'role',
                location.pathname.startsWith('/admin/') ? 'admin' : 'user',
            );
        });
        const writes: unknown[] = [];
        await page.setRequestInterception(true);
        page.on('request', (request) => {
            if (request.method() === 'OPTIONS')
                return void request.respond({
                    status: 204,
                    headers: {
                        'Access-Control-Allow-Origin': origin,
                        'Access-Control-Allow-Credentials': 'true',
                        'Access-Control-Allow-Headers': 'authorization,content-type',
                        'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
                    },
                });
            if (['fetch', 'xhr'].includes(request.resourceType())) {
                let data: unknown = request.url().endsWith('/inspection-types') ? { data: [] } : [];
                if (request.url().includes('/inspection-types') && request.method() === 'POST') {
                    const payload = JSON.parse(request.postData() || '{}');
                    writes.push(payload);
                    data = { data: { ...payload, _id: String(writes.length) } };
                }
                if (request.url().includes('/inspection-types/active')) {
                    data = {
                        data: writes
                            .map((item, index) => ({
                                ...packageSchema.parse(item),
                                _id: String(index + 1),
                            }))
                            .filter((type) => type.isActive),
                    };
                }
                if (request.url().endsWith('/inspections')) data = { inspections: [] };
                return void request.respond({
                    status: 200,
                    contentType: 'application/json',
                    headers: {
                        'Access-Control-Allow-Origin': origin,
                        'Access-Control-Allow-Credentials': 'true',
                    },
                    body: JSON.stringify(data),
                });
            }
            if (request.url().startsWith(origin)) return void request.continue();
            void request.respond({ status: 204, body: '' });
        });
        const fits = async () =>
            expect(
                await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
            ).toBe(true);
        const locked = async () =>
            page.$$eval('button', (buttons) =>
                buttons.some((b) => b.textContent === 'Next' && b.disabled),
            );
        await page.goto(origin + '/admin/dashboard/inspection-types', {
            waitUntil: 'networkidle0',
        });
        await page.tap('[data-sidebar="trigger"]');
        await page.locator('[data-mobile="true"] button ::-p-text(Inspection Types)').click();
        await page.waitForSelector('[data-mobile="true"]', { hidden: true });
        await click(page, 'New inspection type');
        await page.waitForSelector('#type-name');
        expect(await locked()).toBe(true);
        await page.locator('#type-name').fill('Used car');
        await click(page, '30 min');
        await page.locator('#features').fill('Cabin and body');
        await page.locator('#coverage-notes').fill('Visual inspection only');
        await fits();
        await next(page, '#section-title');
        await fits();
        await click(page, 'Add check');
        await page.waitForSelector('[aria-label="Check 6 name"]');
        expect(await locked()).toBe(true);
        await page.locator('[aria-label="Check 6 name"]').fill('Paint gauge');
        await page.locator('[aria-label="Require check 6"]').click();
        await page.locator('[aria-label="Move check 6 up"]').click();
        await next(page, '#minimum-photos');
        await fits();
        await page.locator('#minimum-photos').fill('3');
        await page.locator('[aria-label="Require photo 1"]').click();
        await next(page, '#active');
        await fits();
        await page.locator('#active').click();
        await click(page, 'Create type');
        await page.waitForSelector('[aria-label="Accept bookings for Used car"]');
        const saved = packageSchema.parse(writes[0]);
        expect(saved.isActive).toBe(true);
        expect(saved.reportChecklist).toMatchObject({
            minimumPhotos: 3,
            requiredPhotos: ['Front'],
            coverageNotes: 'Visual inspection only',
        });
        expect(saved.reportChecklist?.sections[0].items[4]).toMatchObject({
            title: 'Paint gauge',
            required: false,
        });
        await click(page, 'Duplicate');
        await click(page, '4. Review');
        await click(page, 'Create type');
        await page.waitForSelector('[aria-label="Accept bookings for Used car copy"]');
        expect(writes[1]).toMatchObject({
            name: 'Used car copy',
            isActive: false,
            reportChecklist: saved.reportChecklist,
        });
        await page.goto(origin + '/user/dashboard/inspection', { waitUntil: 'networkidle0' });
        await page.waitForSelector('[aria-label="Select Used car"]');
        expect(await page.$('[aria-label="Select Used car copy"]')).toBeNull();
        await page.locator('summary').click();
        const coverage = await page.evaluate(() => document.body.innerText);
        expect(coverage).toContain('Paint gauge (optional)');
        expect(coverage).toContain('3+ photos');
        expect(coverage).toContain('Visual inspection only');
        await page.locator('[aria-label="Select Used car"]').click();
        await page.waitForSelector('[aria-label="Select Used car"][aria-pressed="true"]');
        await fits();
        await page.close();
    }, 30000);

    it('gates review on the booked photo count and mandatory view labels', async () => {
        const checklist: ReportChecklist = {
            version: 1,
            sections: [
                {
                    id: 'brakes',
                    title: 'Brakes',
                    items: [{ id: 'pads', title: 'Brake pads', required: true }],
                },
            ],
            suggestedPhotos: ['Front', 'Rear'],
            requiredPhotos: ['Front'],
            minimumPhotos: 2,
            coverageNotes: 'Visual inspection only',
        };
        const { page, errors } = await openEditor({ checklist });
        page.setDefaultTimeout(6000);
        expect(await page.evaluate(() => document.body.textContent)).toContain(
            'Visual inspection only',
        );
        await next(page, '#engine-bay');
        await next(page, '#edit-section-0');
        await next(page, '#passedInspection');
        await page.waitForSelector('#step-issues');
        const messages = () => page.$eval('#step-issues', (node) => node.textContent);
        expect(await messages()).toContain('2 photos');
        expect(await messages()).toContain('Front');
        await page.locator('[id$=".shot"]').click();
        await page.locator('[role="option"] ::-p-text(Front)').click();
        expect(await messages()).not.toContain('Front');
        await page.locator('#report-camera').click();
        await click(page, 'Capture photo');
        await click(page, 'Use photo');
        await page.waitForSelector('#step-issues', { hidden: true });
        await click(page, 'Review report');
        await page.waitForSelector('nav[aria-label="Report sections"]');
        expect(errors).toEqual([]);
        await page.close();
    }, 25000);

    it('loads, saves a versioned draft, links evidence, and validates pending findings', async () => {
        const { page, writes, errors } = await openEditor();
        await page.locator('input[id="mileage"]').fill('150');
        await click(page, 'Save draft');
        await page.waitForFunction(() => document.body.textContent?.includes('Saved at'));
        expect(writes[0].expectedVersion).toBe(0);
        expect(writes[0].reportData.mileage).toBe('150');
        expect(writes[0].reportData.content.sections[0].findings[0].photoIds).toEqual(['photo']);
        await next(page, '#engine-bay');
        await next(page, '#edit-section-0');
        await click(page, 'Add finding');
        expect(
            await page.$$eval('button', (buttons) =>
                buttons.some((button) => button.textContent === 'Next' && button.disabled),
            ),
        ).toBe(true);
        await page.waitForFunction(() =>
            document.body.textContent?.includes('record an assessment or limitation'),
        );
        expect(errors).toEqual([]);
        await page.close();
    }, 30_000);

    it('closes the mobile menu after navigation and after selecting the current page', async () => {
        const { page, errors } = await openEditor();
        page.setDefaultTimeout(6000);
        await page.setViewport({ width: 375, height: 740, hasTouch: true, isMobile: true });
        for (let i = 0; i < 2; i++) {
            await page.tap('[data-sidebar="trigger"]');
            await page.waitForSelector('[data-mobile="true"]');
            await page.locator('[data-mobile="true"] button ::-p-text(Settings)').click();
            await page.waitForFunction(() => location.pathname === '/inspector/dashboard/settings');
            await page.waitForSelector('[data-mobile="true"]', { hidden: true });
        }
        expect(errors).toEqual([]);
        await page.close();
    }, 25000);

    it('rates a standard section without duplicating diagram notes or bypassing limitations', async () => {
        const { page, writes, errors } = await openEditor({
            checklist: standardChecklist(),
            startWithPendingChecks: true,
        });
        page.setDefaultTimeout(6000);
        await page.setViewport({ width: 360, height: 640, hasTouch: true, isMobile: true });
        await next(page, '#exterior-condition');
        await page.tap('a[href="#exterior-condition"]');
        await page.waitForFunction(
            () => document.getElementById('exterior-condition')!.getBoundingClientRect().top < 45,
        );
        await page.tap('[data-panel="front-left-door"]');
        await page.locator('[role="dialog"] input[value="damaged"]').click();
        await page.type('[role="dialog"] textarea', 'Small crease');
        await click(page, 'Save panel');
        await next(page, '#edit-section-0');
        const root = '#edit-section-0';
        expect(await page.$eval(root, (el) => el.textContent)).toContain('0 / 5 checked');
        expect(await page.$eval(root, (el) => el.textContent?.split('Small crease').length)).toBe(
            2,
        );
        expect(await page.$$eval(root + ' input[id$=".title"]', (nodes) => nodes.length)).toBe(0);
        expect(
            await page.$$eval(
                root + ' article textarea',
                (nodes) => nodes.filter((n) => !n.closest('[hidden]')).length,
            ),
        ).toBe(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
            360,
        );
        for (const [i, label] of ['Fair', 'Good', 'Excellent', 'N/A', 'Not inspected'].entries()) {
            const group = `[id="content.sections.0.findings.${i}.outcome"]`;
            await page.$eval(group, (el) => el.scrollIntoView({ block: 'center' }));
            await page.locator(group + ` button ::-p-text(${label})`).click();
        }
        expect(await page.$eval(root, (el) => el.textContent)).toContain('4 / 5 checked');
        await page.$eval('#step-issues a', (el) => el.scrollIntoView({ block: 'center' }));
        await page.locator('#step-issues a').click();
        await page.waitForFunction(() => document.activeElement?.tagName === 'TEXTAREA');
        expect(await page.evaluate(() => document.activeElement?.id)).toMatch(/\.reason$/);
        await page.keyboard.type('No water');
        await next(page, '#edit-section-1');
        const data = writes[writes.length - 1].reportData.content;
        expect(data.sections[0].findings).toMatchObject([
            { condition: 'fair' },
            { condition: 'good' },
            { condition: 'excellent' },
            { outcome: 'not_applicable' },
            { outcome: 'not_inspected', reason: 'No water' },
        ]);
        expect(data).toMatchObject({ exterior: { marks: [{ note: 'Small crease' }] } });
        expect(errors).toEqual([]);
        await page.close();
    }, 30000);

    it('stages camera and file evidence in a phone sheet and links only saved photos', async () => {
        const { page, writes, errors } = await openEditor();
        const dir = await mkdtemp(resolve(tmpdir(), 'inspecto-panel-'));
        try {
            page.setDefaultTimeout(6500);
            await page.setViewport({ width: 360, height: 640, hasTouch: true, isMobile: true });
            await next(page, '#exterior-condition');
            const file = `${dir}/detail.png` as const;
            await page.screenshot({ path: file });
            const open = async () => {
                await page.select('#exterior-condition select', 'front-left-door');
                await page.locator('[role="dialog"] input[value="damaged"]').click();
            };
            const attach = async () => {
                const [chooser] = await Promise.all([
                    page.waitForFileChooser(),
                    page.locator('[role="dialog"] button ::-p-text(Attach photos)').click(),
                ]);
                await chooser.accept([file]);
                await page.waitForSelector('[aria-label="Remove new photo 1"]');
            };
            await open();
            await page.focus('[role="dialog"] textarea');
            // Simulate a keyboard that only resizes the visual viewport.
            await page.evaluate(() => {
                Object.defineProperty(window.visualViewport!, 'height', {
                    value: 340,
                    configurable: true,
                });
                window.visualViewport!.dispatchEvent(new Event('resize'));
            });
            await page.waitForFunction(() => {
                const dialog = document.querySelector('[role="dialog"]')!;
                const bounds = dialog.getBoundingClientRect();
                return bounds.top >= 0 && bounds.bottom <= 341;
            });
            await page.evaluate(() => {
                Reflect.deleteProperty(window.visualViewport!, 'height');
                window.visualViewport!.dispatchEvent(new Event('resize'));
            });
            await attach();
            await click(page, 'Cancel');
            await page.waitForSelector('[role="dialog"]', { hidden: true });
            await open();
            expect(await page.$('[aria-label="Remove new photo 1"]')).toBeNull();
            await page.locator('[role="dialog"] button ::-p-text(Take photo)').click();
            await click(page, 'Capture photo');
            await click(page, 'Use photo');
            await page.waitForSelector('[aria-label="Remove new photo 1"]');
            await attach();
            await page.waitForSelector('[aria-label="Remove new photo 2"]');
            await page.locator('[role="dialog"] input[type="checkbox"]').click();
            expect(
                await page.$eval('[role="dialog"]', (node) => {
                    const save = Array.from(node.querySelectorAll('button')).find(
                        (b) => b.textContent === 'Save panel',
                    )!;
                    return (
                        node.scrollWidth <= node.clientWidth &&
                        save.getBoundingClientRect().bottom <= innerHeight
                    );
                }),
            ).toBe(true);
            await click(page, 'Save panel');
            await page.waitForFunction(() =>
                document.querySelector('[data-recorded-panel]')?.textContent?.includes('Photo 3'),
            );
            await click(page, 'Save draft');
            await page.waitForFunction(() => document.body.textContent?.includes('Saved at'));
            const content = writes[writes.length - 1].reportData.content;
            expect(content.photos.map((p) => p.publicId)).toEqual([
                'test/photo',
                'test/upload-1',
                'test/upload-2',
            ]);
            expect(content).toMatchObject({
                exterior: {
                    marks: [{ part: 'front-left-door', photoIds: content.photos.map((p) => p.id) }],
                },
            });
            expect(errors).toEqual([]);
        } finally {
            await rm(dir, { recursive: true, force: true });
            await page.close();
        }
    }, 30000);

    it('edits exterior panels by touch and keyboard and persists photo links', async () => {
        const { page, writes, errors } = await openEditor();
        page.setDefaultTimeout(6000);
        await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
        await next(page, '#engine-bay');
        const diagram = '#exterior-condition';
        const door = '[data-panel="front-left-door"]';
        const row = '[data-recorded-panel="front-left-door"]';
        await page.waitForSelector(door);
        await page.tap('a[href="#exterior-condition"]');
        await page.waitForFunction(
            () =>
                window.location.hash === '#exterior-condition' &&
                document.getElementById('exterior-condition')!.getBoundingClientRect().top < 40,
        );
        const targets = await page.$eval(
            '#exterior-condition svg',
            (svg, parts) => {
                const matrix = (svg as SVGSVGElement).getScreenCTM()!;
                return parts.map(({ x, y }) => {
                    const p = new DOMPoint(x, y).matrixTransform(matrix);
                    return document.elementFromPoint(p.x, p.y)?.getAttribute('data-panel');
                });
            },
            exteriorParts,
        );
        expect(targets).toEqual(exteriorParts.map((part) => part.id));
        expect(
            await page.$eval(diagram, (card) => card.getBoundingClientRect().right <= innerWidth),
        ).toBe(true);
        expect(await page.$$eval('[data-panel]', (nodes) => nodes.length)).toBe(13);
        await page.tap(door);
        await page.waitForSelector('[role="dialog"] input[value="damaged"]');
        expect(await page.$eval('[role="dialog"]', (node) => node.textContent)).toContain(
            'Front-left door',
        );
        await page.locator('[role="dialog"] input[value="damaged"]').click();
        await click(page, 'Dent');
        await page.type('[role="dialog"] textarea', 'Crease near handle');
        await page.locator('[role="dialog"] input[type="checkbox"]').click();
        await click(page, 'Save panel');
        await page.waitForSelector(row);
        await page.waitForSelector('[role="dialog"]', { hidden: true });
        expect(await page.$eval(row, (node) => node.textContent)).toContain('Crease near handle');
        await page.$eval(door, (node) => (node as SVGElement).focus());
        await page.keyboard.press('Enter');
        await page.waitForSelector('[role="dialog"] textarea');
        await page.type('[role="dialog"] textarea', ' discarded');
        await click(page, 'Cancel');
        expect(await page.$eval(row, (node) => node.textContent)).not.toContain('discarded');
        await page.locator('[aria-label="Take photo for Front-left door"]').click();
        await click(page, 'Capture photo');
        await click(page, 'Use photo');
        await page.waitForFunction(() =>
            document.querySelector('[data-recorded-panel]')?.textContent?.includes('Photo 2'),
        );
        await click(page, 'Save draft');
        await page.waitForFunction(() => document.body.textContent?.includes('Saved at'));
        const { content } = writes[1].reportData;
        expect(content).toMatchObject({
            exterior: {
                template: 'exterior-v1',
                marks: [
                    {
                        part: 'front-left-door',
                        condition: 'damaged',
                        issues: ['Dent'],
                        note: 'Crease near handle',
                        photoIds: ['photo', content.photos[1].id],
                    },
                ],
            },
        });
        expect(content.sections[0].findings[0].photoIds).toEqual(['photo']);
        await page.reload();
        await page.waitForSelector(row);
        await reviewDiagrams(page);
        await page.waitForFunction(() => document.body.textContent?.includes('1. Front-left door'));
        expect(await page.$$('[data-panel="front-left-door"]')).toHaveLength(1);
        await page.tap('a[href="#report-5-panel-front-left-door"] path');
        await page.waitForFunction(() =>
            document.querySelector(':target')?.textContent?.includes('Crease near handle'),
        );
        await returnToDiagrams(page);
        await page.locator('#evidence-photo > details > summary').click();
        await click(page, 'Remove photo');
        await page.waitForFunction(
            () => document.querySelectorAll('[data-recorded-panel] a').length === 1,
        );
        await page.select('[aria-label="Choose an exterior panel"]', 'front-left-door');
        await click(page, 'Scratch');
        await click(page, 'Save panel');
        await page.waitForFunction(() =>
            document.querySelector('[data-recorded-panel]')?.textContent?.includes('Scratch'),
        );
        await page.select('[aria-label="Choose an exterior panel"]', 'front-left-door');
        await click(page, 'Clear panel');
        await page.waitForSelector(row, { hidden: true });
        await click(page, 'Save draft');
        await page.waitForFunction(() => document.body.textContent?.includes('Saved at'));
        expect(writes[6].reportData.content).toMatchObject({
            exterior: { marks: [] },
            photos: [{ id: content.photos[1].id }],
        });
        expect(errors).toEqual([]);
        await page.close();
    }, 30000);

    it('edits the spare year from the tyre checklist and shares it with the diagram', async () => {
        const { page, errors } = await openEditor({ tyreChecklist: true });
        page.setDefaultTimeout(7000);
        await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
        await next(page, '#tyres-wheels');
        await next(page, '#edit-section-0');
        expect(
            await page.$$eval(
                '[aria-label^="Manufacture year for"]',
                (buttons) =>
                    buttons.filter((button) => button.getBoundingClientRect().right <= innerWidth)
                        .length,
            ),
        ).toBe(5);
        await page.locator('[aria-label="Manufacture year for Spare tyre: Add"]').click();
        await page.locator('input[value="ok"]').click();
        await page.locator('input[name="manufactureYear"]').fill('2021');
        await click(page, 'Save position');
        await page.waitForSelector('[aria-label="Manufacture year for Spare tyre: 2021"]');
        await page.waitForSelector('[aria-label="Attach photos for Spare tyre"]');
        await page.locator('[aria-label="Take photo for Spare tyre"]').click();
        await click(page, 'Capture photo');
        await click(page, 'Use photo');
        await click(page, 'Previous');
        await page.waitForSelector('[data-recorded-tyre="spare"] a');
        await page.waitForSelector('[data-recorded-tyre="spare"]');
        expect(
            await page.$eval('[data-recorded-tyre="spare"]', (row) => row.textContent),
        ).toContain('Manufacture year 2021');
        await next(page, '#edit-section-0');
        await page.reload();
        await page.waitForSelector('[aria-label="Manufacture year for Spare tyre: 2021"]');
        expect(errors).toEqual([]);
        await page.close();
    }, 25000);

    it('records tyre readings and rim damage, reviews badges and removes shared evidence', async () => {
        const { page, writes, errors } = await openEditor();
        page.setDefaultTimeout(7000);
        await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
        await next(page, '#engine-bay');
        const tyre = '[data-tyre="front-left"]';
        const row = '[data-recorded-tyre="front-left"]';
        const dialog = '[role="dialog"]';
        const depth = 'input[name="treadDepthMm"]';
        const pressure = 'input[name="pressurePsi"]';
        const year = 'input[name="manufactureYear"]';
        await page.waitForSelector(tyre);
        await page.tap('a[href="#tyres-wheels"]');
        await page.waitForFunction(
            () =>
                window.location.hash === '#tyres-wheels' &&
                document.getElementById('tyres-wheels')!.getBoundingClientRect().top < 40,
        );
        const targets = await page.$eval(
            '#tyres-wheels svg',
            (svg, parts) => {
                const matrix = (svg as SVGSVGElement).getScreenCTM()!;
                return parts.map(({ x, y }) => {
                    const point = new DOMPoint(x, y).matrixTransform(matrix);
                    return document.elementFromPoint(point.x, point.y)?.getAttribute('data-tyre');
                });
            },
            tyreParts,
        );
        expect(targets).toEqual(tyreParts.map(({ id }) => id));
        expect(
            await page.$eval(
                '#tyres-wheels',
                (card) => card.getBoundingClientRect().right <= innerWidth,
            ),
        ).toBe(true);
        await page.tap(tyre);
        await page.locator('input[value="attention"]').click();
        await click(page, 'Uneven wear');
        await page.locator(depth).fill('-2');
        await page.waitForSelector('input[name="treadDepthMm"][aria-invalid="true"]');
        expect(
            await page.$eval(dialog, (node) =>
                Array.from(node.querySelectorAll('button')).some(
                    (button) => button.textContent === 'Save position' && button.disabled,
                ),
            ),
        ).toBe(true);
        await page.locator(depth).fill('3,2');
        await page.locator(pressure).fill('0');
        await page.locator(year).fill('2099');
        await page.waitForSelector('#tyre-year-error');
        expect(
            await page.$$eval('[role="dialog"] button:disabled', (buttons) =>
                buttons.some((button) => button.textContent === 'Save position'),
            ),
        ).toBe(true);
        await page.locator(year).fill('2023');
        await page.waitForSelector('#tyre-year-error', { hidden: true });
        await page.type('[role="dialog"] textarea', 'Inner edge');
        await page.locator('[role="dialog"] input[type="checkbox"]').click();
        await click(page, 'Save position');
        await page.waitForSelector(row);
        expect(await page.$eval(row, (node) => node.textContent)).toContain(
            'Tread depth 3.2 mm · Pressure 0 PSI · Manufacture year 2023',
        );
        await page.$eval('[data-tyre="rims"]', (node) => (node as SVGElement).focus());
        await page.keyboard.press('Enter');
        await page.locator('input[value="repair_needed"]').click();
        expect(await page.$(depth)).toBeNull();
        expect(await page.$(pressure)).toBeNull();
        expect(await page.$(year)).toBeNull();
        expect(await page.$eval(dialog, (node) => node.textContent)).not.toContain('Low tread');
        await click(page, 'Rim bent');
        await click(page, 'Save position');
        await page.waitForSelector('[data-recorded-tyre="rims"]');
        await page.select('[aria-label="Choose an exterior panel"]', 'bonnet');
        await page.locator('input[value="original"]').click();
        await page.locator('[role="dialog"] input[type="checkbox"]').click();
        await click(page, 'Save panel');
        await page.waitForSelector('[data-recorded-panel="bonnet"] a');
        await page.locator('[aria-label="Take photo for Front-left tyre"]').click();
        await click(page, 'Capture photo');
        await click(page, 'Use photo');
        await page.waitForFunction(() =>
            document.querySelector('[data-recorded-tyre]')?.textContent?.includes('Photo 2'),
        );
        const dir = await mkdtemp(resolve(tmpdir(), 'inspecto-tyres-'));
        try {
            const file = `${dir}/rim.png` as const;
            await page.screenshot({ path: file });
            const [chooser] = await Promise.all([
                page.waitForFileChooser(),
                page.locator('[aria-label="Attach photos for Wheel rims"]').click(),
            ]);
            await chooser.accept([file]);
            await page.waitForFunction(() =>
                document
                    .querySelector('[data-recorded-tyre="rims"]')
                    ?.textContent?.includes('Photo 3'),
            );
        } finally {
            await rm(dir, { recursive: true, force: true });
        }
        await click(page, 'Save draft');
        await page.waitForFunction(() => document.body.textContent?.includes('Saved at'));
        const { content } = writes[1].reportData;
        expect(content).toMatchObject({
            exterior: { marks: [{ part: 'bonnet', photoIds: ['photo'] }] },
            tyres: {
                template: 'tyres-v1',
                marks: [
                    {
                        part: 'front-left',
                        condition: 'attention',
                        issues: ['Uneven wear'],
                        treadDepthMm: 3.2,
                        pressurePsi: 0,
                        manufactureYear: 2023,
                        note: 'Inner edge',
                        photoIds: ['photo', content.photos[1].id],
                    },
                    {
                        part: 'rims',
                        condition: 'repair_needed',
                        issues: ['Rim bent'],
                        photoIds: [content.photos[2].id],
                    },
                ],
            },
        });
        await page.reload();
        await page.waitForSelector(row);
        await reviewDiagrams(page);
        await page.waitForSelector('#report-5-position-rims');
        expect(await page.$eval('#report-5-position-rims', (node) => node.textContent)).toContain(
            '2. Wheel rims',
        );
        await page.tap('a[href="#report-5-position-front-left"] path');
        await page.waitForFunction(() =>
            document
                .querySelector(':target')
                ?.textContent?.includes(
                    'Tread depth 3.2 mm · Pressure 0 PSI · Manufacture year 2023',
                ),
        );
        await returnToDiagrams(page);
        await page.locator('#evidence-photo > details > summary').click();
        await click(page, 'Remove photo');
        await page.waitForFunction(
            () =>
                document.querySelectorAll('[data-recorded-panel] a').length === 0 &&
                document.querySelectorAll('[data-recorded-tyre="front-left"] a').length === 1,
        );
        await page.select('[aria-label="Choose a tyre or wheel"]', 'front-left');
        await page.waitForSelector(pressure);
        expect(await page.$eval(pressure, (node) => (node as HTMLInputElement).value)).toBe('0');
        expect(await page.$eval(year, (node) => (node as HTMLInputElement).value)).toBe('2023');
        await page.locator(pressure).fill('35');
        await page.locator(year).fill('2024');
        await click(page, 'Cancel');
        await page.waitForSelector(dialog, { hidden: true });
        expect(await page.$eval(row, (node) => node.textContent)).toContain('Pressure 0 PSI');
        expect(await page.$eval(row, (node) => node.textContent)).toContain(
            'Manufacture year 2023',
        );
        await page.select('[aria-label="Choose a tyre or wheel"]', 'front-left');
        await page.locator(year).click();
        await page.keyboard.press('End');
        await page.keyboard.down('Shift');
        await page.keyboard.press('Home');
        await page.keyboard.up('Shift');
        await page.keyboard.press('Backspace');
        await page.waitForSelector('input[name="manufactureYear"]:placeholder-shown');
        await click(page, 'Save position');
        await page.waitForFunction(() => {
            const tyre = document.querySelector('[data-recorded-tyre="front-left"]');
            return tyre && !tyre.textContent?.includes('Manufacture year');
        });
        await page.select('[aria-label="Choose a tyre or wheel"]', 'rims');
        await click(page, 'Clear position');
        await page.waitForSelector('[data-recorded-tyre="rims"]', { hidden: true });
        await click(page, 'Save draft');
        await page.waitForFunction(() => document.body.textContent?.includes('Saved at'));
        expect(writes[6].reportData.content).toMatchObject({
            sections: [{ findings: [{ photoIds: [] }] }],
            exterior: { marks: [{ part: 'bonnet', photoIds: [] }] },
            tyres: {
                marks: [
                    {
                        part: 'front-left',
                        pressurePsi: 0,
                        manufactureYear: null,
                        photoIds: [content.photos[1].id],
                    },
                ],
            },
            photos: [{ id: content.photos[1].id }, { id: content.photos[2].id }],
        });
        expect(errors).toEqual([]);
        await page.close();
    }, 30000);

    it('edits engine components at phone width, captures leak evidence and reopens a numbered report', async () => {
        const { page, writes, errors } = await openEditor();
        page.setDefaultTimeout(7000);
        await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
        await next(page, '#engine-bay');
        const picker = '[aria-label="Choose an engine component"]';
        const hoseRow = '[data-recorded-component="hoses"]';
        const modal = '[role="dialog"]';
        await page.waitForSelector(picker);
        await page.tap('a[href="#engine-bay"]');
        await page.waitForFunction(
            () =>
                window.location.hash === '#engine-bay' &&
                document.getElementById('engine-bay')!.getBoundingClientRect().top < 40,
        );
        const targets = await page.$eval(
            '#engine-bay svg',
            (svg, parts) => {
                const matrix = (svg as SVGSVGElement).getScreenCTM()!;
                const targetAt = (x: number, y: number) => {
                    const point = new DOMPoint(x, y).matrixTransform(matrix);
                    return document
                        .elementFromPoint(point.x, point.y)
                        ?.getAttribute('data-component');
                };
                return parts.map(({ x, y, caption }) => [
                    targetAt(x, y),
                    targetAt(caption.x, caption.y - 5),
                ]);
            },
            engineParts,
        );
        expect(targets).toEqual(engineParts.map(({ id }) => [id, id]));
        expect(
            await page.$$eval('#engine-bay [data-component]', (nodes) =>
                nodes.every((node) => {
                    const box = node.getBoundingClientRect();
                    return (
                        box.width >= 44 &&
                        box.height >= 44 &&
                        box.left >= 0 &&
                        box.right <= innerWidth
                    );
                }),
            ),
        ).toBe(true);
        await page.tap('[data-component="hoses"]');
        await page.waitForSelector('[role="dialog"] textarea');
        expect(await page.$eval(modal, (node) => node.textContent)).toContain('Hoses');
        expect(await page.$('input[name="treadDepthMm"]')).toBeNull();
        expect(
            await page.$eval(
                modal,
                (node, issues) => issues.every((issue) => node.textContent?.includes(issue)),
                engineIssues,
            ),
        ).toBe(true);
        expect(
            await page.$eval(modal, (node) =>
                Array.from(node.querySelectorAll('button')).some(
                    (b) => b.textContent === 'Save component' && b.disabled,
                ),
            ),
        ).toBe(true);
        await page.locator('input[value="repair_needed"]').click();
        await click(page, 'Coolant leak');
        await click(page, 'Cracked hose');
        await page.type('[role="dialog"] textarea', 'Upper radiator joint');
        await page.locator('[role="dialog"] input[type="checkbox"]').click();
        await click(page, 'Save component');
        await page.waitForSelector(hoseRow);
        await page.locator('[aria-label="Take photo for Hoses"]').click();
        await click(page, 'Capture photo');
        await click(page, 'Use photo');
        await page.waitForFunction(() =>
            document
                .querySelector('[data-recorded-component="hoses"]')
                ?.textContent?.includes('Photo 2'),
        );
        await page.waitForSelector('[data-component="engine-block"][role="button"]');
        await page.$eval('[data-component="engine-block"]', (node) => (node as SVGElement).focus());
        await page.keyboard.press('Enter');
        await page.locator('input[value="attention"]').click();
        await click(page, 'Oil leak');
        await click(page, 'Save component');
        await page.waitForSelector('[data-recorded-component="engine-block"]');
        await click(page, 'Save draft');
        await page.waitForFunction(() => document.body.textContent?.includes('Saved at'));
        const { content } = writes[1].reportData;
        expect(content).toMatchObject({
            engine: {
                template: 'engine-v1',
                marks: [
                    {
                        part: 'hoses',
                        condition: 'repair_needed',
                        issues: ['Coolant leak', 'Cracked hose'],
                        note: 'Upper radiator joint',
                        photoIds: ['photo', content.photos[1].id],
                    },
                    {
                        part: 'engine-block',
                        condition: 'attention',
                        issues: ['Oil leak'],
                        photoIds: [],
                    },
                ],
            },
        });
        await page.reload();
        await page.waitForSelector(hoseRow);
        await reviewDiagrams(page);
        await page.waitForSelector('#report-5-component-hoses');
        expect(await page.$eval('#report-5-component-hoses', (node) => node.textContent)).toContain(
            '2. Hoses',
        );
        await page.tap('a[href="#report-5-component-hoses"] [data-component="hoses"]');
        await page.waitForFunction(() =>
            document.querySelector(':target')?.textContent?.includes('Upper radiator joint'),
        );
        await returnToDiagrams(page);
        await page.select(picker, 'hoses');
        await page.locator('input[value="ok"]').click();
        await click(page, 'Cancel');
        expect(await page.$eval(hoseRow, (node) => node.textContent)).toContain('Repair needed');
        await page.locator('#evidence-photo > details > summary').click();
        await click(page, 'Remove photo');
        await page.waitForFunction(
            () => document.querySelectorAll('[data-recorded-component="hoses"] a').length === 1,
        );
        await page.select(picker, 'engine-block');
        await click(page, 'Clear component');
        await page.waitForSelector('[data-recorded-component="engine-block"]', { hidden: true });
        await click(page, 'Save draft');
        await page.waitForFunction(() => document.body.textContent?.includes('Saved at'));
        expect(writes[6].reportData.content).toMatchObject({
            sections: [{ findings: [{ photoIds: [] }] }],
            engine: {
                marks: [
                    { part: 'hoses', condition: 'repair_needed', photoIds: [content.photos[1].id] },
                ],
            },
            photos: [{ id: content.photos[1].id }],
        });
        expect(errors).toEqual([]);
        await page.close();
    }, 30000);

    it('gates Next, restores a cabin draft and revisits completed steps', async () => {
        const { page, writes, errors } = await openEditor();
        page.setDefaultTimeout(6000);
        await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
        await page.locator('#mileage').fill('0');
        const disabled = () =>
            page.$$eval('button', (buttons) =>
                buttons.some((button) => button.textContent === 'Next' && button.disabled),
            );
        expect(await disabled()).toBe(true);
        expect(writes).toHaveLength(0);
        await page.locator('#mileage').fill('124');
        await next(page, '#interior-cabin');
        await page.tap('a[href="#interior-cabin"]');
        await page.waitForFunction(
            () => document.getElementById('interior-cabin')!.getBoundingClientRect().top < 45,
        );
        const targets = await page.$eval(
            '#interior-cabin svg',
            (svg, parts) => {
                const matrix = (svg as SVGSVGElement).getScreenCTM()!;
                return parts.map(({ x, y }) => {
                    const point = new DOMPoint(x, y).matrixTransform(matrix);
                    return document.elementFromPoint(point.x, point.y)?.getAttribute('data-part');
                });
            },
            cabinParts,
        );
        expect(targets).toEqual(cabinParts.map((part) => part.id));
        await page.tap('[data-part="driver-seat"]');
        await page.locator('input[value="attention"]').click();
        await click(page, 'Torn');
        await page.type('[role="dialog"] textarea', 'Outer edge');
        await click(page, 'Save area');
        await page.waitForSelector('[aria-label="Attach photos for Driver seat"]');
        await page.locator('[aria-label="Take photo for Driver seat"]').click();
        await click(page, 'Capture photo');
        await click(page, 'Use photo');
        await page.waitForSelector('[data-recorded-part="driver-seat"] a');
        await next(page, '#edit-section-0');
        expect(writes[1].reportData.content).toMatchObject({
            progress: { current: 'section:brakes', completed: ['details', 'diagrams'] },
            cabin: {
                marks: [
                    {
                        part: 'driver-seat',
                        issues: ['Torn'],
                        note: 'Outer edge',
                        photoIds: [writes[1].reportData.content.photos[1].id],
                    },
                ],
            },
        });
        await page.reload();
        await page.waitForSelector('#edit-section-0');
        await page.locator('#edit-section-0 article button[aria-controls$=".details"]').click();
        await click(page, 'Add measurement');
        await page.waitForSelector('input[type="number"]');
        expect(await disabled()).toBe(true);
        await page.locator('input[type="number"]').fill('2.5');
        await click(page, 'Previous');
        await page.waitForSelector('[data-recorded-part="driver-seat"]');
        await reviewDiagrams(page);
        await page.waitForSelector('[id$="-area-driver-seat"]');
        expect(await page.$eval('[id$="-area-driver-seat"]', (node) => node.textContent)).toContain(
            'Outer edge',
        );
        expect(errors).toEqual([]);
        await page.close();
    }, 30000);

    it('links the inspector to each missing urgent field and clears outdated save feedback', async () => {
        const { page, errors } = await openEditor();
        page.setDefaultTimeout(6000);
        await next(page, '#interior-cabin');
        await next(page, '#edit-section-0');
        const details = '#edit-section-0 article button[aria-controls$=".details"]';
        await page.locator(details).click();
        await page.$eval('[id$=".severity"]', (el) => el.scrollIntoView({ block: 'center' }));
        await page.locator('[id$=".severity"]').click();
        await page.locator('[role="option"] ::-p-text(Urgent)').click();
        await page.waitForSelector('a[href="#step-issues"]');
        const missing = () =>
            page.$$eval('#step-issues a', (links) =>
                links.map((link) => link.getAttribute('href')?.split('.').pop()),
            );
        expect(await missing()).toEqual(['observation', 'recommendedAction']);
        expect(await page.evaluate(() => document.body.textContent)).toContain('Unsaved changes');
        await page.locator('textarea[id$=".observation"]').fill('Pads worn');
        expect(await missing()).toEqual(['recommendedAction']);
        await page.locator(details).click();
        await page.$eval('#step-issues a', (el) => el.scrollIntoView({ block: 'center' }));
        await page.locator('#step-issues a').click();
        await page.waitForFunction(() => document.activeElement?.tagName === 'TEXTAREA');
        expect(await page.evaluate(() => document.activeElement?.id)).toMatch(
            /\.recommendedAction$/,
        );
        await page.keyboard.type('Replace pads');
        await page.waitForSelector('#step-issues', { hidden: true });
        await next(page, '#passedInspection');
        expect(errors).toEqual([]);
        await page.close();
    }, 20000);

    it('keeps both photo actions during video capture, saves metadata and plays a real clip on review', async () => {
        let release!: () => void;
        const video = {
            url: '',
            pending: new Promise<void>((resolve) => {
                release = resolve;
            }),
        };
        const { page, writes, errors } = await openEditor({ video });
        page.setDefaultTimeout(7000);
        await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
        await page.waitForSelector('#video-evidence input[capture="environment"]');
        // Produce a small silent test clip locally. Only transport and storage are simulated.
        video.url = await page.evaluate(() => {
            const canvas = document.createElement('canvas');
            canvas.width = 120;
            canvas.height = 80;
            const stream = canvas.captureStream(12);
            const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
            const blob = new Promise<Blob>((resolve) => {
                recorder.ondataavailable = (e) => resolve(e.data);
            });
            recorder.start();
            ['red', 'blue', 'green'].forEach((color, index) =>
                setTimeout(() => {
                    const ctx = canvas.getContext('2d')!;
                    ctx.fillStyle = color;
                    ctx.fillRect(0, 0, 120, 80);
                }, 120 * index),
            );
            setTimeout(() => recorder.stop(), 400);
            return blob.then((clip) => {
                stream.getTracks().forEach((track) => track.stop());
                const input = document.querySelector<HTMLInputElement>(
                    '#video-evidence input[type="file"]:not([capture])',
                )!;
                const transfer = new DataTransfer();
                transfer.items.add(new File([clip], 'start.webm', { type: 'video/webm' }));
                input.files = transfer.files;
                input.dispatchEvent(new Event('change', { bubbles: true }));
                return new Promise<string>((resolve) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(String(reader.result));
                    reader.readAsDataURL(clip);
                });
            });
        });
        expect(await page.$('#report-camera')).toBeTruthy();
        expect(await page.$('#report-attach')).toBeTruthy();
        expect(
            await page.$$eval('button', (buttons) =>
                buttons.some((b) => b.disabled && b.textContent === 'Next'),
            ),
        ).toBe(true);
        release();
        await page.locator('#video-evidence input[maxlength="240"]').fill('Cold start');
        await next(page, '#engine-bay');
        expect(writes[0].reportData.content).toMatchObject({
            videos: [{ id: '621dda3e-30cd-4cd8-b185-01b3b3bea511', caption: 'Cold start' }],
        });
        await page.reload();
        await page.waitForSelector('#engine-bay');
        await reviewDiagrams(page);
        await click(page, 'Open video');
        await page.waitForFunction(() => document.querySelector('video')?.videoWidth === 120);
        await page.$eval('video', (player) => player.play());
        await page.waitForFunction(() => Number(document.querySelector('video')?.currentTime) > 0);
        expect(await page.$eval('video', (player) => player.getAttribute('aria-label'))).toBe(
            'Cold start',
        );
        await click(page, 'Continue editing');
        await click(page, 'Remove video');
        await page.locator('#evidence-photo > details > summary').click();
        await click(page, 'Remove photo');
        await page.waitForFunction(() =>
            document.body.textContent?.includes('Attach at least one evidence photo'),
        );
        expect(
            await page.$$eval('button', (buttons) =>
                buttons.some((b) => b.disabled && b.textContent === 'Review report'),
            ),
        ).toBe(true);
        expect(errors).toEqual([]);
        await page.close();
    }, 30000);

    it('opens the customer checklist, gallery, repair priorities and archived cabin links at phone width', async () => {
        const { page, errors, inspection } = await openEditor();
        page.setDefaultTimeout(6500);
        const standard = standardChecklist();
        const sections = standard.sections.map((group) => ({
            id: group.id,
            title: group.title,
            findings: group.items.map((item) => ({
                id: item.id,
                title: item.title,
                outcome: 'assessed',
                condition: 'good',
                measurements: [],
                photoIds: [],
            })),
        }));
        Object.assign(sections[5].findings[0], {
            condition: 'poor',
            severity: 'urgent',
            observation: 'Soft pedal',
            recommendedAction: 'Check brakes',
        });
        Object.assign(sections[7].findings[1], { condition: 'fair' });
        Object.assign(sections[8].findings[0], {
            condition: undefined,
            outcome: 'not_inspected',
            reason: 'Road unavailable',
        });
        Object.assign(sections[8].findings[1], { condition: undefined, outcome: 'not_applicable' });
        Object.assign(inspection.report, {
            status: 'completed',
            version: 3,
            passedInspection: false,
            reportPdfUrl: 'test.pdf',
            submittedAt: '2026-02-03',
            recommendations: 'Review the brake finding before use.',
        });
        Object.assign(inspection.vehicle, {
            year: 2021,
            make: 'Example',
            vehicleModel: 'Sedan',
            registrationNumber: 'TEST-311',
        });
        Object.assign(inspection.report.content, {
            sections,
            cabin: {
                template: 'cabin-v1',
                marks: [
                    {
                        part: 'driver-seat',
                        condition: 'attention',
                        issues: ['Torn'],
                        photoIds: ['photo'],
                        note: 'Outer edge',
                    },
                ],
            },
            photos: [
                { id: 'photo', publicId: 'test/seat', caption: 'Driver seat' },
                { id: 'extra', publicId: 'test/extra', caption: 'Side trim' },
            ],
            videos: [{ id: '621dda3e-30cd-4cd8-b185-01b3b3bea511', caption: 'Cold start' }],
        });
        await page.evaluateOnNewDocument(() => localStorage.setItem('role', 'user'));
        await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
        await page.goto(`${origin}/user/dashboard/report/${inspection._id}`, {
            waitUntil: 'networkidle0',
        });
        await page.waitForSelector('#report-3-overview');
        expect(
            await page.$eval('[aria-label="Inspection summary"]', (node) => node.textContent),
        ).toContain('43/45');
        expect(await page.$$('[href^="#report-3-section-"]')).toHaveLength(9);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
            true,
        );
        await click(page, '2 photos');
        await click(page, 'Next photo');
        expect(await page.$eval('[role="dialog"]', (node) => node.textContent)).toContain(
            'Side trim',
        );
        await page.keyboard.press('Escape');
        await page.waitForSelector('[role="dialog"]', { hidden: true });
        await page.tap('a[href="#report-3-actions"]');
        await page.waitForFunction(() =>
            document.querySelector(':target')?.textContent?.includes('Check brakes'),
        );
        await page.tap('a[href="#report-3-section-section-interior"]');
        await page.waitForFunction(() =>
            document.querySelector(':target')?.textContent?.includes('Seats and seatbelts'),
        );
        await click(page, 'View revision 2');
        await page.waitForSelector('#archive-2-overview');
        await page.tap('a[href="#archive-2-area-driver-seat"] [data-part="driver-seat"]');
        await page.waitForFunction(() => window.location.hash === '#archive-2-area-driver-seat');
        expect(errors).toEqual([]);
        await page.close();
    }, 30000);

    it('draws visible marks, undoes them and preserves the original on save', async () => {
        const { page, writes, errors } = await openEditor();
        await page.locator('#evidence-photo > details > summary').click();
        await click(page, 'Annotate photo');
        const selector = 'canvas[aria-label^="Photo annotation"]';
        await page.waitForSelector(selector, { visible: true });
        const painted = () =>
            page.evaluate(
                () =>
                    new Promise((resolve) =>
                        requestAnimationFrame(() => requestAnimationFrame(resolve)),
                    ),
            );
        const redPixels = () =>
            page.$eval(selector, (node) => {
                const canvas = node as HTMLCanvasElement;
                const pixels = canvas
                    .getContext('2d')!
                    .getImageData(0, 0, canvas.width, canvas.height).data;
                let count = 0;
                for (let i = 0; i < pixels.length; i += 4)
                    if (pixels[i] > 180 && pixels[i + 1] < 90 && pixels[i + 2] < 90) count++;
                return count;
            });
        for (const tool of ['arrow', 'rectangle', 'circle', 'text']) {
            if (tool !== 'arrow') await click(page, tool);
            if (tool === 'text') await page.type('#annotation-label', 'Wear');
            const box = await page.$eval(selector, (canvas) => {
                canvas.scrollIntoView({ block: 'center', behavior: 'instant' });
                const { x, y, width, height } = canvas.getBoundingClientRect();
                return { x, y, width, height };
            });
            await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.4);
            await page.mouse.down();
            await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.8, { steps: 3 });
            await page.mouse.up();
            await painted();
            expect(await redPixels()).toBeGreaterThan(100);
            if (tool !== 'text') {
                await click(page, 'Undo');
                await painted();
                expect(await redPixels()).toBe(0);
            }
        }
        await click(page, 'Save annotation');
        await page.waitForFunction(() =>
            document.body.textContent?.includes('View original evidence'),
        );
        await click(page, 'Save draft');
        await page.waitForFunction(() => document.body.textContent?.includes('Saved at'));
        expect(writes[0].reportData.content.photos[0]).toMatchObject({
            publicId: 'test/upload-1',
            originalPublicId: 'test/photo',
        });
        expect(errors).toEqual([]);
        await page.close();
    }, 30000);

    it('explains a denied camera permission and restores file attachment on cancel', async () => {
        const { page, errors } = await openEditor();
        await page.evaluate(() => {
            navigator.mediaDevices.getUserMedia = () =>
                Promise.reject(new DOMException('Denied', 'NotAllowedError'));
        });
        await click(page, 'Take photo');
        await page.waitForFunction(() =>
            document.body.textContent?.includes('Camera access denied'),
        );
        await click(page, 'Cancel');
        await page.waitForSelector('#report-attach:enabled');
        expect(errors).toEqual([]);
        await page.close();
    }, 15000);

    it('captures and retakes without uploading until accepted, then links the finding', async () => {
        let release!: () => void;
        const upload = new Promise<void>((resolve) => {
            release = resolve;
        });
        const { page, writes, errors } = await openEditor({ upload });
        await click(page, 'Take photo');
        await click(page, 'Capture photo');
        await click(page, 'Retake');
        await click(page, 'Capture photo');
        await click(page, 'Cancel');
        await next(page, '#engine-bay');
        await next(page, '#edit-section-0');
        writes.splice(0);
        await click(page, 'Take evidence photo');
        await click(page, 'Capture photo');
        await click(page, 'Use photo');
        await page.locator('input[id="content.sections.0.title"]').fill('Brakes updated');
        await new Promise((resolve) => setTimeout(resolve, 15500));
        expect(writes).toHaveLength(0);
        release();
        await page.waitForFunction(() =>
            document.body.textContent?.includes('Photo evidence (2/100)'),
        );
        expect(await page.evaluate(() => document.activeElement?.id)).toBe(
            'content.sections.0.title',
        );
        await click(page, 'Save draft');
        await page.waitForFunction(() => document.body.textContent?.includes('Saved at'));
        const { photos, sections } = writes[0].reportData.content;
        expect(photos[1].publicId).toBe('test/upload-1');
        expect(sections[0].findings[0].photoIds).toEqual(['photo', photos[1].id]);
        expect(errors).toEqual([]);
        await page.close();
    }, 45000);

    it('waits for idle and retains edits made during a pending autosave', async () => {
        let release!: () => void;
        const draft = new Promise<void>((resolve) => {
            release = resolve;
        });
        const { page, writes, errors } = await openEditor({ draft });
        await page.locator('#mileage').fill('200');
        await new Promise((resolve) => setTimeout(resolve, 8000));
        await page.locator('#mileage').fill('201');
        await new Promise((resolve) => setTimeout(resolve, 8000));
        expect(writes).toHaveLength(0);
        await page.waitForFunction(() => document.body.textContent?.includes('Saving…'));
        await page.locator('#mileage').fill('202');
        release();
        await page.waitForFunction(() => document.body.textContent?.includes('Unsaved changes'));
        await click(page, 'Save draft');
        await page.waitForFunction(() => document.body.textContent?.includes('Saved at'));
        expect(writes.map((w) => [w.expectedVersion, w.reportData.mileage])).toEqual([
            [0, '201'],
            [1, '202'],
        ]);
        expect(errors).toEqual([]);
        await page.close();
    }, 50000);
});
