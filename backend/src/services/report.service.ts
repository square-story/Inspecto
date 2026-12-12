import { randomUUID } from 'crypto';
import { inject, injectable } from 'inversify';
import { Types } from 'mongoose';
import { TYPES } from '../di/types';
import { IReportService, IReportWriteResult } from '../core/interfaces/services/report.service.interface';
import { IInspectionRepository } from '../core/interfaces/repositories/inspection.repository.interface';
import { IPaymentService } from '../core/interfaces/services/payment.service.interface';
import { ServiceError } from '../core/errors/service.error';
import { prepareReportWrite } from '../domain/reporting/report-write';
import { generateInspectionPDF } from '../utils/pdf.utils';
import { uploadToCloudinary } from '../utils/cloudinary.utils';
import { ReportStatus } from '../models/inspection.model';

@injectable()
export class ReportService implements IReportService {
    constructor(
        @inject(TYPES.InspectionRepository) private inspections: IInspectionRepository,
        @inject(TYPES.PaymentService) private payments: IPaymentService,
    ) {}

    async write(id: string, inspectorId: string, input: unknown, isDraft: boolean, expectedVersion: number): Promise<IReportWriteResult> {
        if (!Types.ObjectId.isValid(id) || !Number.isSafeInteger(expectedVersion) || expectedVersion < 0) {
            throw new ServiceError('A valid inspection ID and report version are required');
        }
        const inspection = await this.inspections.findById(new Types.ObjectId(id), ['vehicle', 'user', 'inspector']);
        if (!inspection || String((inspection.inspector as unknown as { _id: Types.ObjectId } | null)?._id) !== inspectorId) {
            throw new ServiceError('Inspection not found or access denied', undefined, 403);
        }
        if (inspection.report?.status === ReportStatus.COMPLETED) throw new ServiceError('Report already submitted', undefined, 409);
        const prepared = prepareReportWrite(input, isDraft, inspection.report);
        const token = randomUUID();
        const claimed = await this.inspections.saveReport(id, inspectorId, expectedVersion, {
            ...prepared,
            status: ReportStatus.DRAFT,
            submittedAt: undefined,
            pdfStatus: isDraft ? 'pending' : 'generating',
            ...(isDraft ? {} : { processingToken: token, processingStartedAt: new Date() }),
        });
        if (!claimed?.report) throw new ServiceError('Report changed or is processing. Reload before trying again.', 'version', 409);
        if (isDraft) return { report: claimed.report };
        try {
            inspection.report = claimed.report;
            const buffer = await generateInspectionPDF(inspection);
            const pdfUrl = await uploadToCloudinary(buffer, `inspection_reports/${id}_v${claimed.report.version}_${token}`, 'pdf');
            if (!pdfUrl) throw new Error('PDF upload failed');
            await this.payments.processInspectionPayment(id);
            const completed = await this.inspections.finishReport(id, token, pdfUrl);
            if (!completed?.report) throw new ServiceError('Publication was replaced by a newer request', undefined, 409);
            return { report: completed.report, pdfUrl };
        } catch (error) {
            await this.inspections.failReport(id, token);
            if (error instanceof ServiceError) throw error;
            throw new ServiceError('Publication failed. Your report is saved; reload and retry.', undefined, 503);
        }
    }
}
