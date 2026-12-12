import { IReportRevision } from '../../../models/report-revision.model';
import { IInspectionReport } from '../../../models/inspection.model';

export interface IReportWriteResult {
    report: IInspectionReport;
    pdfUrl?: string;
}

export interface IReportService {
    startRevision(
        id: string,
        inspectorId: string,
        expectedVersion: number,
        reason: string,
    ): Promise<IInspectionReport>;
    history(
        id: string,
        viewerId: string,
        role: string,
        page?: number,
        limit?: number,
    ): Promise<IReportRevision[]>;
    write(
        id: string,
        inspectorId: string,
        input: unknown,
        isDraft: boolean,
        expectedVersion: number,
    ): Promise<IReportWriteResult>;
}
