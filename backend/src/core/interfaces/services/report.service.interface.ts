import { IInspectionReport } from '../../../models/inspection.model';

export interface IReportWriteResult {
    report: IInspectionReport;
    pdfUrl?: string;
}

export interface IReportService {
    write(id: string, inspectorId: string, input: unknown, isDraft: boolean, expectedVersion: number): Promise<IReportWriteResult>;
}
