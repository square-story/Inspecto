import puppeteer from 'puppeteer';
import type { IInspectionDocument } from '../models/inspection.model';
import { readReportContent } from '../domain/reporting/report-read';
import { renderReportHtml, escapeHtml, ReportPdfPhoto } from '../domain/reporting/report-html';
import { loadReportPhoto } from './cloudinary.utils';

export const generateInspectionPDF = async (inspection: IInspectionDocument): Promise<Buffer> => {
    if (!inspection.report || !inspection.vehicle || !inspection.inspector)
        throw new Error('Inspection data is incomplete');
    const photos = readReportContent(inspection.report).photos;
    const images: ReportPdfPhoto[] = [];
    let totalBytes = 0;
    // Bounded batches avoid starting 100 simultaneous requests or browser downloads.
    for (let index = 0; index < photos.length; index += 4) {
        const batch = await Promise.all(
            photos.slice(index, index + 4).map(async (photo) => {
                try {
                    return { id: photo.id, bytes: await loadReportPhoto(photo.publicId) };
                } catch {
                    return { id: photo.id, bytes: undefined };
                }
            }),
        );
        for (const photo of batch) {
            if (photo.bytes && totalBytes + photo.bytes.length <= 40 * 1024 * 1024) {
                totalBytes += photo.bytes.length;
                images.push({
                    id: photo.id,
                    dataUrl: `data:image/jpeg;base64,${photo.bytes.toString('base64')}`,
                });
            } else images.push({ id: photo.id });
        }
    }
    const browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    });
    try {
        const page = await browser.newPage();
        await page.setJavaScriptEnabled(false);
        await page.setRequestInterception(true);
        page.on('request', (request) => {
            if (request.url().startsWith('data:') || request.url() === 'about:blank')
                void request.continue();
            else void request.abort();
        });
        await page.setContent(renderReportHtml(inspection, images), {
            waitUntil: 'load',
            timeout: 30_000,
        });
        return Buffer.from(
            await page.pdf({
                format: 'A4',
                printBackground: true,
                preferCSSPageSize: true,
                displayHeaderFooter: true,
                headerTemplate: '<span></span>',
                footerTemplate: `<div style="font-size:9px;width:100%;padding:0 12mm;display:flex;justify-content:space-between"><span>${escapeHtml(inspection.bookingReference)} · Revision ${inspection.report.version}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`,
                margin: { top: '16mm', bottom: '20mm', left: '12mm', right: '12mm' },
                timeout: 60_000,
            }),
        );
    } finally {
        await browser.close();
    }
};
