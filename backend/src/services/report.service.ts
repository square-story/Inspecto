import { INotificationService } from '../core/interfaces/services/notification.service.interface';
import { NotificationType } from '../models/notification.model';
import { IReportRevision } from '../models/report-revision.model';
import { assertRequiredChecklist } from '../domain/reporting/report-checklist';
import { randomUUID } from 'crypto';
import { inject, injectable } from 'inversify';
import { Types } from 'mongoose';
import { TYPES } from '../di/types';
import {
    IReportService,
    IReportWriteResult,
} from '../core/interfaces/services/report.service.interface';
import { IInspectionRepository } from '../core/interfaces/repositories/inspection.repository.interface';
import { IPaymentService } from '../core/interfaces/services/payment.service.interface';
import { ServiceError } from '../core/errors/service.error';
import { prepareReportWrite } from '../domain/reporting/report-write';
import { generateInspectionPDF } from '../utils/pdf.utils';
import { z } from 'zod';
import { uploadToCloudinary, storeReportVideo, signedReportVideo } from '../utils/cloudinary.utils';
import { ReportStatus, InspectionStatus } from '../models/inspection.model';

@injectable()
export class ReportService implements IReportService {
    constructor(
        @inject(TYPES.InspectionRepository) private inspections: IInspectionRepository,
        @inject(TYPES.PaymentService) private payments: IPaymentService,
        @inject(TYPES.NotificationService) private notifications?: INotificationService,
    ) {}

    async uploadVideo(id: string, inspectorId: string, bytes: Buffer) {
        if (
            !Types.ObjectId.isValid(id) ||
            !Buffer.isBuffer(bytes) ||
            !bytes.length ||
            bytes.length > 25 * 1024 * 1024
        )
            throw new ServiceError('Choose an MP4, MOV or WebM up to 25 MB');
        const inspection = await this.inspections.findById(new Types.ObjectId(id));
        if (
            !inspection ||
            String(inspection.inspector) !== inspectorId ||
            inspection.report?.status === ReportStatus.COMPLETED ||
            !(
                inspection.status === InspectionStatus.CONFIRMED ||
                (inspection.status === InspectionStatus.COMPLETED &&
                    inspection.report?.status === ReportStatus.DRAFT)
            )
        )
            throw new ServiceError('Inspection access denied', undefined, 403);
        const key = randomUUID();
        await storeReportVideo(`inspection_video/${inspection._id}/${key}`, bytes);
        return key;
    }

    async playVideo(id: string, viewerId: string, role: string, clipId: string) {
        if (!Types.ObjectId.isValid(id) || !z.string().uuid().safeParse(clipId).success)
            throw new ServiceError('Invalid clip');
        const inspection = await this.inspections.findById(new Types.ObjectId(id));
        if (!inspection) throw new ServiceError('Inspection not found', undefined, 404);
        const assigned = role === 'inspector' && String(inspection.inspector) === viewerId;
        const owner = role === 'user' && String(inspection.user) === viewerId;
        const published =
            inspection.report?.status === ReportStatus.COMPLETED
                ? inspection.report
                : inspection.publishedReport;
        if (
            !assigned &&
            !(
                owner &&
                (published?.content?.videos?.some((clip) => clip.id === clipId) ||
                    (await this.inspections.hasArchivedVideo(id, clipId)))
            )
        )
            throw new ServiceError('Video access denied', undefined, 403);
        return signedReportVideo(`inspection_video/${inspection._id}/${clipId}`);
    }

    async startRevision(id: string, inspectorId: string, expectedVersion: number, reason: string) {
        if (
            !Types.ObjectId.isValid(id) ||
            !Number.isSafeInteger(expectedVersion) ||
            expectedVersion < 0 ||
            typeof reason !== 'string' ||
            !reason.trim() ||
            reason.length > 2000
        )
            throw new ServiceError('Provide a valid report version and correction reason');
        const inspection = await this.inspections.beginReportRevision(
            id,
            inspectorId,
            expectedVersion,
            reason.trim(),
        );
        if (!inspection?.report)
            throw new ServiceError(
                'Report changed or cannot be revised. Reload and try again.',
                undefined,
                409,
            );
        return inspection.report;
    }

    async history(
        id: string,
        viewerId: string,
        role: string,
        page = 1,
        limit = 10,
    ): Promise<IReportRevision[]> {
        if (
            !Types.ObjectId.isValid(id) ||
            !Number.isSafeInteger(page) ||
            page < 1 ||
            !Number.isSafeInteger(limit) ||
            limit < 1 ||
            limit > 50
        )
            throw new ServiceError('Invalid inspection ID or history pagination');
        const inspection = await this.inspections.findById(new Types.ObjectId(id));
        const owner =
            role === 'inspector'
                ? inspection?.inspector
                : role === 'user'
                  ? inspection?.user
                  : undefined;
        if (!owner || String((owner as unknown as { _id: Types.ObjectId })._id) !== viewerId)
            throw new ServiceError('Inspection access denied', undefined, 403);
        return this.inspections.listReportRevisions(id, page, limit);
    }

    async write(
        id: string,
        inspectorId: string,
        input: unknown,
        isDraft: boolean,
        expectedVersion: number,
    ): Promise<IReportWriteResult> {
        if (
            !Types.ObjectId.isValid(id) ||
            !Number.isSafeInteger(expectedVersion) ||
            expectedVersion < 0
        ) {
            throw new ServiceError('A valid inspection ID and report version are required');
        }
        const inspection = await this.inspections.findById(new Types.ObjectId(id), [
            'vehicle',
            'user',
            'inspector',
        ]);
        if (
            !inspection ||
            String((inspection.inspector as unknown as { _id: Types.ObjectId } | null)?._id) !==
                inspectorId
        ) {
            throw new ServiceError('Inspection not found or access denied', undefined, 403);
        }
        const recoverableLegacy =
            inspection.status === InspectionStatus.CONFIRMED && !inspection.report?.reportPdfUrl;
        if (inspection.report?.status === ReportStatus.COMPLETED && !recoverableLegacy)
            throw new ServiceError('Report already submitted', undefined, 409);
        const prepared = prepareReportWrite(input, isDraft, inspection.report);
        if (!isDraft && inspection.reportChecklist) {
            if (!prepared.content)
                throw new ServiceError('Complete the booked checklist before submitting', 'reportData.content');
            assertRequiredChecklist(prepared.content, inspection.reportChecklist);
        }
        const token = randomUUID();
        const claimed = await this.inspections.saveReport(id, inspectorId, expectedVersion, {
            ...prepared,
            status: ReportStatus.DRAFT,
            submittedAt: undefined,
            pdfStatus: isDraft ? 'pending' : 'generating',
            ...(isDraft ? {} : { processingToken: token, processingStartedAt: new Date() }),
        });
        if (!claimed?.report)
            throw new ServiceError(
                'Report changed or is processing. Reload before trying again.',
                'version',
                409,
            );
        if (isDraft) return { report: claimed.report };
        try {
            inspection.report = claimed.report;
            const buffer = await generateInspectionPDF(inspection);
            const pdfUrl = await uploadToCloudinary(
                buffer,
                `inspection_reports/${id}_v${claimed.report.version}_${token}`,
                'pdf',
            );
            if (!pdfUrl) throw new Error('PDF upload failed');
            if (!inspection.payoutSettled) await this.payments.processInspectionPayment(id);
            const completed = await this.inspections.finishReport(id, token, pdfUrl);
            if (!completed?.report)
                throw new ServiceError(
                    'Publication was replaced by a newer request',
                    undefined,
                    409,
                );
            if (this.notifications) {
                // Delivery must not roll back a published report or repeat a financial settlement.
                await Promise.allSettled([
                    this.notifications.createAndSendNotification(
                        inspectorId,
                        'Inspector',
                        NotificationType.INSPECTION_COMPLETED,
                        'Report published',
                        `Report ${inspection.bookingReference} is ready`,
                        { inspectionId: id },
                    ),
                    this.notifications.createAndSendNotification(
                        String((inspection.user as unknown as { _id: Types.ObjectId })._id),
                        'User',
                        NotificationType.INSPECTION_COMPLETED,
                        'Inspection report ready',
                        `Your report ${inspection.bookingReference} is ready to view`,
                        { inspectionId: id },
                    ),
                ]);
            }
            return { report: completed.report, pdfUrl };
        } catch (error) {
            await this.inspections.failReport(id, token);
            if (error instanceof ServiceError && error.statusCode === 409) throw error;
            throw new ServiceError(
                'Publication failed. Your report is saved; reload and retry.',
                undefined,
                503,
            );
        }
    }
}
