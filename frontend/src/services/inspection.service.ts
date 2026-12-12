import axiosInstance from "@/api/axios"
import { TimeSlot } from "@/components/minimal-availability-picker";
import { Inspection, IInspectionReport } from "@/features/inspection/types";
import { InspectionFormValues } from "@/pages/inspector/InspectionReport";

export const InspectionService = {
    getAvailableSlots: async (selectedInspector: string, selectedDate: Date): Promise<TimeSlot[]> => {
        const response = await axiosInstance.get(`/inspections/available-slots/${selectedInspector}/${selectedDate}`)
        return response.data.slots;
    },
    getInspections: async (): Promise<Inspection[] | null> => {
        const response = await axiosInstance.get('/inspections')
        return response.data.inspections
    },
    submitInspectionReport: async (reportData: InspectionFormValues, id: string, isDraft: boolean, expectedVersion = 0): Promise<{ pdfUrl: string; report: IInspectionReport }> => {
        const response = await axiosInstance.post('/inspections/submit-report', { reportData, id, isDraft, expectedVersion })
        return response.data
    },
    getInspectionById: async (id: string): Promise<Inspection | null> => {
        const response = await axiosInstance.get(`/inspections/${id}`)
        return response.data.inspection
    }
}

