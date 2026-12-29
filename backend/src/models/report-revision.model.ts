import { Schema, model, Types } from 'mongoose';
import type { IInspectionReport } from './inspection.model';
export interface IReportRevision {
    inspection: Types.ObjectId;
    version: number;
    report: IInspectionReport;
    reason: string;
    createdBy: Types.ObjectId;
    createdAt: Date;
}
const schema = new Schema<IReportRevision>(
    {
        inspection: { type: Schema.Types.ObjectId, ref: 'Inspection', required: true },
        version: { type: Number, required: true },
        report: { type: Schema.Types.Mixed, required: true },
        reason: { type: String, required: true, maxlength: 2000 },
        createdBy: { type: Schema.Types.ObjectId, ref: 'Inspector', required: true },
        createdAt: { type: Date, default: Date.now },
    },
    { strict: true },
);
schema.index({ inspection: 1, version: 1 }, { unique: true });
export const ReportRevision = model<IReportRevision>('ReportRevision', schema);
