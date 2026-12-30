import { IReportService } from "../core/interfaces/services/report.service.interface";
import { Request, Response } from "express";
import { IInspectionInput, InspectionStatus } from "../models/inspection.model";
import { ObjectId } from "mongoose";
import { IInspectionController } from "../core/interfaces/controllers/inspection.controller.interface";
import { inject, injectable } from "inversify";
import { TYPES } from "../di/types";
import { IInspectionService } from "../core/interfaces/services/inspection.service.interface";
import { ServiceError } from "../core/errors/service.error";
import { HTTP_STATUS } from "../constants/http/status-codes";
import { RESPONSE_MESSAGES } from "../constants/http/response-messages";


@injectable()
export class InspectionController implements IInspectionController {
    constructor(
        @inject(TYPES.InspectionService) private _inspectionService: IInspectionService,
        @inject(TYPES.ReportService) private _reportService: IReportService,
    ) { }

    createInspection = async (req: Request, res: Response): Promise<void> => {
        try {
            const user = req.user?.userId
            if (!user) {
                res.status(HTTP_STATUS.NOT_FOUND).json({
                    success: false,
                    message: RESPONSE_MESSAGES.ERROR.USER_NOT_FOUND,
                });
            }
            const inspectionData: IInspectionInput = req.body;
            const { inspectorId, vehicleId } = req.body
            inspectionData.user = user as unknown as ObjectId
            inspectionData.inspector = inspectorId as unknown as ObjectId
            inspectionData.vehicle = vehicleId as unknown as ObjectId
            const { booking, amount, remainingAmount, walletDeduction } = await this._inspectionService.createInspection(inspectionData);
            res.status(HTTP_STATUS.CREATED).json({
                success: true,
                data: booking,
                amount: amount,
                remainingAmount: remainingAmount,
                walletDeduction: walletDeduction,
                message: RESPONSE_MESSAGES.SUCCESS.CREATED,
            });
        } catch (error) {
            if (error instanceof ServiceError) {
                res.status(HTTP_STATUS.BAD_REQUEST).json({
                    success: false,
                    message: error.message,
                    field: error.field
                });
            } else {
                res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
                    success: false,
                    message: RESPONSE_MESSAGES.ERROR.INTERNAL_SERVER_ERROR,
                });
            }
        }
    }

    updateInspection = async (req: Request, res: Response): Promise<void> => {
        try {
            const id = req.user?.userId;

            if (!id) {
                res.status(HTTP_STATUS.NOT_FOUND).json({
                    success: false,
                    message: RESPONSE_MESSAGES.ERROR.USER_NOT_FOUND,
                });
            }

            if (Object.keys(req.body).some(key => key.startsWith('report') || key.startsWith('publishedReport') || key === 'payoutSettled' || key.startsWith('$'))) {
                throw new ServiceError('Use the report endpoint to write report data', 'report');
            }
            const updateData: Partial<IInspectionInput> = req.body;
            const updatedInspection = await this._inspectionService.updateInspection(id as string, updateData);
            if (!updatedInspection) {
                res.status(HTTP_STATUS.NOT_FOUND).json({
                    success: false,
                    message: RESPONSE_MESSAGES.ERROR.INSPECTION_NOT_FOUND,
                });
            }
            res.status(HTTP_STATUS.OK).json({
                success: true,
                inspection: updatedInspection,
                message: RESPONSE_MESSAGES.SUCCESS.UPDATED,
            });
        } catch (error) {
            if (error instanceof ServiceError) {
                res.status(HTTP_STATUS.BAD_REQUEST).json({
                    success: false,
                    message: error.message,
                    field: error.field
                });
            } else {
                res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
                    success: false,
                    message: RESPONSE_MESSAGES.ERROR.INTERNAL_SERVER_ERROR,
                });
            }
        }
    }

    getInspectionById = async (req: Request, res: Response): Promise<void> => {
        try {
            const { inspectionId } = req.params

            if (!inspectionId) {
                res.status(HTTP_STATUS.NOT_FOUND).json({
                    success: false,
                    message: RESPONSE_MESSAGES.ERROR.INSPECTION_NOT_FOUND,
                });
                return;
            }
            const inspection = await this._inspectionService.getInspectionForViewer(
                inspectionId, req.user?.userId ?? '', req.user?.role ?? ''
            );
            if (!inspection) {
                res.status(HTTP_STATUS.NOT_FOUND).json({
                    success: false,
                    message: RESPONSE_MESSAGES.ERROR.INSPECTION_NOT_FOUND,
                });
                return;
            }
            res.status(HTTP_STATUS.OK).json({
                success: true,
                inspection,
            });
        } catch (error) {
            if (error instanceof ServiceError) {
                res.status(HTTP_STATUS.BAD_REQUEST).json({
                    success: false,
                    message: error.message,
                    field: error.field
                });
            } else {
                res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
                    success: false,
                    message: RESPONSE_MESSAGES.ERROR.INTERNAL_SERVER_ERROR,
                });
            }
        }
    }

    getAvailableSlots = async (req: Request, res: Response): Promise<void> => {
        try {
            const { inspectorId, date } = req.params;
            const slots = await this._inspectionService.getAvailableSlots(inspectorId, new Date(date));
            res.status(HTTP_STATUS.OK).json({
                success: true,
                slots,
            });
        } catch (error) {
            if (error instanceof ServiceError) {
                res.status(HTTP_STATUS.BAD_REQUEST).json({
                    success: false,
                    message: error.message,
                    field: error.field
                });
            } else {
                res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
                    success: false,
                    message: RESPONSE_MESSAGES.ERROR.INTERNAL_SERVER_ERROR,
                });
            }
        }
    }

    findInspections = async (req: Request, res: Response): Promise<void> => {
        try {
            const userId = req.user?.userId
            const role = req.user?.role
            if (!userId || !role) {
                res.status(HTTP_STATUS.NOT_FOUND).json({
                    success: false,
                    message: RESPONSE_MESSAGES.ERROR.USER_NOT_FOUND,
                });
            }
            let inspections;
            if (role == 'user') {
                inspections = await this._inspectionService.findInspections(userId as string);
            } else {
                inspections = await this._inspectionService.findInspectionsByInspector(userId as string)
            }
            if (!inspections) {
                res.status(HTTP_STATUS.NOT_FOUND).json({
                    success: false,
                    message: RESPONSE_MESSAGES.ERROR.INSPECTION_NOT_FOUND,
                });
            }
            res.status(HTTP_STATUS.OK).json({
                success: true,
                inspections,
            });
        } catch (error) {
            if (error instanceof ServiceError) {
                res.status(HTTP_STATUS.BAD_REQUEST).json({
                    success: false,
                    message: error.message,
                    field: error.field
                });
            } else {
                res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
                    success: false,
                    message: RESPONSE_MESSAGES.ERROR.INTERNAL_SERVER_ERROR,
                });
            }
        }
    }

    getInspectorStates = async (req: Request, res: Response): Promise<void> => {
        try {
            const inspectorId = req.user?.userId

            const role = req.user?.role
            if (!inspectorId || !role) {
                res.status(HTTP_STATUS.NOT_FOUND).json({
                    success: false,
                    message: RESPONSE_MESSAGES.ERROR.USER_NOT_FOUND,
                });
                return;
            }
            const response = await this._inspectionService.getStatsAboutInspector(inspectorId);
            res.status(HTTP_STATUS.OK).json({
                success: true,
                response,
            });

        } catch (error) {
            if (error instanceof ServiceError) {
                res.status(HTTP_STATUS.BAD_REQUEST).json({
                    success: false,
                    message: error.message,
                    field: error.field
                });
            } else {
                res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
                    success: false,
                    message: RESPONSE_MESSAGES.ERROR.INTERNAL_SERVER_ERROR,
                });
            }
        }
    }

    uploadVideo = async (req: Request, res: Response): Promise<void> => {
        try {
            const id = await this._reportService.uploadVideo(req.params.inspectionId, req.user?.userId ?? '', req.body);
            res.status(201).json({ id });
        } catch (error) {
            res.status(error instanceof ServiceError ? error.statusCode : 500).json({ message: error instanceof ServiceError ? error.message : 'Video upload failed' });
        }
    }

    playVideo = async (req: Request, res: Response): Promise<void> => {
        try {
            const url = await this._reportService.playVideo(req.params.inspectionId, req.user?.userId ?? '', req.user?.role ?? '', req.params.clipId);
            res.set('Cache-Control', 'private, no-store').json({ url });
        } catch (error) {
            res.status(error instanceof ServiceError ? error.statusCode : 500).json({ message: error instanceof ServiceError ? error.message : 'Video unavailable' });
        }
    }

    startReportRevision = async (req: Request, res: Response): Promise<void> => {
        try {
            const report = await this._reportService.startRevision(req.params.inspectionId, req.user?.userId ?? '', req.body.expectedVersion, req.body.reason);
            res.status(HTTP_STATUS.OK).json({ success: true, report });
        } catch (error) {
            res.status(error instanceof ServiceError ? error.statusCode : 500).json({ success: false, message: error instanceof ServiceError ? error.message : 'Unable to start report correction' });
        }
    }

    reportHistory = async (req: Request, res: Response): Promise<void> => {
        try {
            const revisions = await this._reportService.history(req.params.inspectionId, req.user?.userId ?? '', req.user?.role ?? '', Number(req.query.page ?? 1), Number(req.query.limit ?? 10));
            res.status(HTTP_STATUS.OK).json({ success: true, revisions });
        } catch (error) {
            res.status(error instanceof ServiceError ? error.statusCode : 500).json({ success: false, message: error instanceof ServiceError ? error.message : 'Unable to load report history' });
        }
    }

    submitInspectionReport = async (req: Request, res: Response): Promise<void> => {
        try {
            const { reportData, id, isDraft, expectedVersion } = req.body;
            if (typeof isDraft !== 'boolean' || typeof id !== 'string') {
                throw new ServiceError('Inspection ID and boolean isDraft are required');
            }
            const result = await this._reportService.write(id, req.user?.userId ?? '', reportData, isDraft, expectedVersion);
            res.status(HTTP_STATUS.OK).json({
                success: true,
                message: isDraft ? 'Report saved as draft' : 'Report submitted successfully',
                ...result,
            });
        } catch (error) {
            if (error instanceof ServiceError) {
                res.status(error.statusCode).json({
                    success: false,
                    message: error.message,
                    field: error.field
                });
            } else {
                res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
                    success: false,
                    message: error instanceof Error ? error.message : RESPONSE_MESSAGES.ERROR.INTERNAL_SERVER_ERROR,
                });
            }
        }
    }
}