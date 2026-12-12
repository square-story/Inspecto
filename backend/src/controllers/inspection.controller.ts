import { Request, Response } from "express";
import { IInspectionInput, InspectionStatus } from "../models/inspection.model";
import { ObjectId } from "mongoose";
import { IInspectionController } from "../core/interfaces/controllers/inspection.controller.interface";
import { inject, injectable } from "inversify";
import { TYPES } from "../di/types";
import { IInspectionService } from "../core/interfaces/services/inspection.service.interface";
import { ServiceError } from "../core/errors/service.error";
import { generateInspectionPDF } from "../utils/pdf.utils";
import { uploadToCloudinary } from "../utils/cloudinary.utils";
import { IPaymentService } from "../core/interfaces/services/payment.service.interface";
import { IVehicleService } from "../core/interfaces/services/vehicle.service.interface";
import { IVehicleDocument } from "../models/vehicle.model";
import { HTTP_STATUS } from "../constants/http/status-codes";
import { RESPONSE_MESSAGES } from "../constants/http/response-messages";


@injectable()
export class InspectionController implements IInspectionController {
    constructor(
        @inject(TYPES.InspectionService) private _inspectionService: IInspectionService,
        @inject(TYPES.PaymentService) private _paymentService: IPaymentService,
        @inject(TYPES.VehicleService) private _vehicleService: IVehicleService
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

            if (Object.keys(req.body).some(key => key === 'report' || key.startsWith('report.') || key.startsWith('$'))) {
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

    submitInspectionReport = async (req: Request, res: Response): Promise<void> => {
        try {
            const { reportData, id, isDraft } = req.body;
            if (typeof isDraft !== 'boolean') {
                throw new ServiceError('isDraft must be a boolean', 'isDraft');
            }
            if (!id) {
                res.status(HTTP_STATUS.BAD_REQUEST).json({ message: 'Inspection ID is required' });
                return;
            }
            const report = await this._inspectionService.getInspectionById(id)
            if (!report) {
                res.status(HTTP_STATUS.NOT_FOUND).json({ message: RESPONSE_MESSAGES.ERROR.INSPECTION_NOT_FOUND });
                return;
            }
            const preparedReport = await this._inspectionService.prepareReport(id, req.user?.userId ?? '', reportData, isDraft);
            if (report.report?.status == 'completed') {
                res.status(HTTP_STATUS.BAD_REQUEST).json({ message: RESPONSE_MESSAGES.ERROR.INSPECTION_ALREADY_SUBMITTED });
                return;
            }
            await this._inspectionService.updateInspection(id, {
                report: preparedReport
            });
            let pdfUrl = ''
            if (!isDraft) {
                const populatedInspection = await this._inspectionService.getInspectionById(
                    id,
                );
                if (!populatedInspection) {
                    res.status(HTTP_STATUS.NOT_FOUND).json({ message: RESPONSE_MESSAGES.ERROR.POPULATED_INSPECTION_DATA_NOT_FOUND });
                    return;
                }
                const pdfBuffer = await generateInspectionPDF(populatedInspection);
                const publicId = `inspection_reports/${report.bookingReference}_${Date.now()}`;
                pdfUrl = await uploadToCloudinary(pdfBuffer, publicId, 'pdf');

                if (!pdfUrl) {
                    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({ message: RESPONSE_MESSAGES.ERROR.FAILED_TO_UPLOAD_PDF_TO_CLOUDINARY });
                    return;
                }

                await this._paymentService.processInspectionPayment(id)

                await this._inspectionService.updateInspection(id, {
                    status: InspectionStatus.COMPLETED,
                    report: {
                        ...preparedReport,
                        reportPdfUrl: pdfUrl
                    }
                });

                await this._vehicleService.updateVehicle(String((report.vehicle as unknown as IVehicleDocument)._id), {
                    lastInspectionId: id,
                });
            }
            res.status(HTTP_STATUS.OK).json({
                message: isDraft ? 'Report saved as draft' : 'Report submitted successfully',
                pdfUrl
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
                    message: error instanceof Error ? error.message : RESPONSE_MESSAGES.ERROR.INTERNAL_SERVER_ERROR,
                });
            }
        }
    }
}