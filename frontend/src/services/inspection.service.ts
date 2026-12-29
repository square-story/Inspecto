import axiosInstance from "@/api/axios"
import { TimeSlot } from "@/components/minimal-availability-picker";
import { Inspection, IInspectionReport } from "@/features/inspection/types";
import type { ReportFormValues } from "@/features/inspection/report-form";

export interface ReportRevision { version: number; report: IInspectionReport; reason: string; createdAt: string; }
export const InspectionService = {
    startReportRevision: async (id: string, expectedVersion: number, reason: string): Promise<IInspectionReport> => {
        const response = await axiosInstance.post(`/inspections/${id}/report-revisions`, { expectedVersion, reason });
        return response.data.report;
    },
    reportHistory: async (id: string, page = 1): Promise<ReportRevision[]> => {
        const response = await axiosInstance.get(`/inspections/${id}/report-revisions`, { params: { page, limit: 10 } });
        return response.data.revisions;
    },
    getAvailableSlots: async (selectedInspector: string, selectedDate: Date): Promise<TimeSlot[]> => {
        const response = await axiosInstance.get(`/inspections/available-slots/${selectedInspector}/${selectedDate}`)
        return response.data.slots;
    },
    getInspections: async (): Promise<Inspection[] | null> => {
        const response = await axiosInstance.get('/inspections')
        return response.data.inspections
    },
    submitInspectionReport: async (reportData: ReportFormValues, id: string, isDraft: boolean, expectedVersion = 0): Promise<{ pdfUrl: string; report: IInspectionReport }> => {
        const response = await axiosInstance.post('/inspections/submit-report', { reportData, id, isDraft, expectedVersion })
        return response.data
    },
    getInspectionById: async (id: string): Promise<Inspection | null> => {
        const response = await axiosInstance.get(`/inspections/${id}`)
        return response.data.inspection
    }
}

