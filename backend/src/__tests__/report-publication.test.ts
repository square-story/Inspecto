import 'reflect-metadata';
import { describe, it, expect, jest } from '@jest/globals';
import { Types } from 'mongoose';
import { ReportService } from '../services/report.service';
import { IInspectionRepository } from '../core/interfaces/repositories/inspection.repository.interface';
import { IPaymentService } from '../core/interfaces/services/payment.service.interface';
import inspectionModel from '../models/inspection.model';
import { generateInspectionPDF } from '../utils/pdf.utils';
import { uploadToCloudinary, storeReportVideo, signedReportVideo } from '../utils/cloudinary.utils';
jest.mock('../utils/pdf.utils', () => ({ generateInspectionPDF: jest.fn() }));
jest.mock('../utils/cloudinary.utils', () => ({
    uploadToCloudinary: jest.fn(),
    storeReportVideo: jest.fn(),
    signedReportVideo: jest.fn(),
}));
const input = {
    mileage: '100',
    exteriorCondition: 'good',
    interiorCondition: 'good',
    engineCondition: 'good',
    tiresCondition: 'good',
    lightsCondition: 'good',
    brakesCondition: 'good',
    suspensionCondition: 'good',
    fuelLevel: 'half',
    passedInspection: true,
    photos: ['photo'],
};
function setup() {
    jest.mocked(generateInspectionPDF).mockReset().mockResolvedValue(Buffer.from('pdf'));
    jest.mocked(uploadToCloudinary).mockReset().mockResolvedValue('https://example.com/report.pdf');
    const inspector = new Types.ObjectId();
    const inspection = new inspectionModel({ inspector });
    const saved = new inspectionModel({ report: { status: 'draft', version: 1 } });
    const repo = {
        findById: jest.fn<IInspectionRepository['findById']>().mockResolvedValue(inspection),
        hasArchivedVideo: jest
            .fn<IInspectionRepository['hasArchivedVideo']>()
            .mockResolvedValue(false),
        saveReport: jest.fn<IInspectionRepository['saveReport']>().mockResolvedValue(saved),
        finishReport: jest.fn<IInspectionRepository['finishReport']>().mockResolvedValue(saved),
        failReport: jest.fn<IInspectionRepository['failReport']>().mockResolvedValue(undefined),
    };
    const payments = {
        processInspectionPayment: jest
            .fn<IPaymentService['processInspectionPayment']>()
            .mockResolvedValue({ platformFee: 50, inspectorEarnings: 100 }),
    };
    const service = new ReportService(
        repo as unknown as IInspectionRepository,
        payments as unknown as IPaymentService,
    );
    return {
        service,
        repo,
        payments,
        inspection,
        inspector: String(inspector),
        id: String(inspection._id),
    };
}
describe('report publication', () => {
    it('scopes uploaded clips and signs only assigned or published evidence', async () => {
        const { service, repo, id, inspector, inspection } = setup();
        const user = new Types.ObjectId();
        inspection.set({ user, status: 'confirmed' });
        jest.mocked(signedReportVideo).mockReturnValue('signed');
        await expect(
            service.uploadVideo(id, String(user), Buffer.from('video')),
        ).rejects.toMatchObject({ statusCode: 403 });
        const key = await service.uploadVideo(id, inspector, Buffer.from('video'));
        expect(storeReportVideo).toHaveBeenCalledWith(
            `inspection_video/${id}/${key}`,
            Buffer.from('video'),
        );
        expect(await service.playVideo(id, inspector, 'inspector', key)).toBe('signed');
        const content = { sections: [], photos: [], videos: [{ id: key, caption: 'Start' }] };
        inspection.set('report', { status: 'draft', content });
        await expect(service.playVideo(id, String(user), 'user', key)).rejects.toMatchObject({
            statusCode: 403,
        });
        inspection.set('publishedReport', { status: 'completed', content });
        expect(await service.playVideo(id, String(user), 'user', key)).toBe('signed');
        await expect(service.playVideo(id, inspector, 'user', key)).rejects.toMatchObject({
            statusCode: 403,
        });
        inspection.set('publishedReport', undefined);
        repo.hasArchivedVideo.mockResolvedValue(true);
        expect(await service.playVideo(id, String(user), 'user', key)).toBe('signed');
        await expect(service.playVideo(id, inspector, 'inspector', '../other')).rejects.toThrow(
            'Invalid clip',
        );
    });
    it('saves drafts without generating PDFs or paying', async () => {
        const { service, payments, id, inspector } = setup();
        await service.write(id, inspector, {}, true, 0);
        expect(generateInspectionPDF).not.toHaveBeenCalled();
        expect(payments.processInspectionPayment).not.toHaveBeenCalled();
    });
    it('rejects stale saves before PDF generation', async () => {
        const { service, repo, id, inspector } = setup();
        repo.saveReport.mockResolvedValue(null);
        await expect(service.write(id, inspector, input, false, 0)).rejects.toMatchObject({
            statusCode: 409,
        });
        expect(generateInspectionPDF).not.toHaveBeenCalled();
    });
    it('completes only after upload and payout succeed', async () => {
        const { service, repo, payments, id, inspector } = setup();
        await service.write(id, inspector, input, false, 0);
        expect(payments.processInspectionPayment).toHaveBeenCalledWith(id);
        expect(repo.finishReport).toHaveBeenCalledWith(
            id,
            expect.any(String),
            'https://example.com/report.pdf',
        );
        expect(repo.failReport).not.toHaveBeenCalled();
    });
    it('retains a retryable draft and skips payout after PDF failure', async () => {
        const { service, repo, payments, id, inspector } = setup();
        jest.mocked(generateInspectionPDF).mockRejectedValue(new Error('browser failed'));
        await expect(service.write(id, inspector, input, false, 0)).rejects.toMatchObject({
            statusCode: 503,
        });
        expect(repo.failReport).toHaveBeenCalledWith(id, expect.any(String));
        expect(repo.finishReport).not.toHaveBeenCalled();
        expect(payments.processInspectionPayment).not.toHaveBeenCalled();
    });
    it('does not finalize after payment failure', async () => {
        const { service, repo, payments, id, inspector } = setup();
        payments.processInspectionPayment.mockRejectedValue(new Error('unavailable'));
        await expect(service.write(id, inspector, input, false, 0)).rejects.toThrow('saved');
        expect(repo.finishReport).not.toHaveBeenCalled();
    });
    it('rejects rewriting a published report without an explicit correction', async () => {
        const { service, repo, inspection, id, inspector } = setup();
        inspection.set('report', {
            status: 'completed',
            reportPdfUrl: 'https://example.com/published.pdf',
        });
        await expect(service.write(id, inspector, input, false, 0)).rejects.toMatchObject({
            statusCode: 409,
        });
        expect(repo.saveReport).not.toHaveBeenCalled();
    });
    it('does not settle earnings again when publishing a correction', async () => {
        const { service, inspection, payments, id, inspector } = setup();
        inspection.set('payoutSettled', true);
        await service.write(id, inspector, input, false, 0);
        expect(payments.processInspectionPayment).not.toHaveBeenCalled();
    });
    it('rejects unauthorized requests and invalid versions', async () => {
        const { service, repo, id, inspector } = setup();
        await expect(service.write(id, 'other', {}, true, 0)).rejects.toMatchObject({
            statusCode: 403,
        });
        await expect(service.write(id, inspector, {}, true, -1)).rejects.toThrow('version');
        expect(repo.saveReport).not.toHaveBeenCalled();
    });
});
