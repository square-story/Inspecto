import { IInspectionDocument, IInspectionInput, IInspectionReport } from "../../../models/inspection.model";
import { TimeSlot } from "../../../models/inspector.model";
import { IInspectionStats } from "../../types/inspection.stats.type";

export interface IInspectionService {
    getInspectionForViewer(id: string, viewerId: string, role: string): Promise<IInspectionDocument | null>;
    prepareReport(id: string, inspectorId: string, data: unknown, isDraft: boolean): Promise<IInspectionReport>;
    createInspection(data: IInspectionInput): Promise<{
        booking: IInspectionDocument;
        amount: number;
        walletDeduction: number;
        remainingAmount: number;
    }>;
    updateInspection(id: string, data: Partial<IInspectionInput>): Promise<IInspectionDocument | null>;
    getInspectionById(id: string): Promise<IInspectionDocument | null>;
    getUserInspections(userId: string): Promise<IInspectionDocument[]>;
    getInspectorInspections(inspectorId: string): Promise<IInspectionDocument[]>;
    getAvailableSlots(inspectorId: string, date: Date): Promise<TimeSlot[]>;
    findInspections(userId: string): Promise<IInspectionDocument[]>;
    findInspectionsByInspector(inspectorId: string): Promise<IInspectionDocument[]>;
    cancelInspection(inspectionId: string): Promise<void>;
    getStatsAboutInspector(inspectorId: string): Promise<IInspectionStats>
}