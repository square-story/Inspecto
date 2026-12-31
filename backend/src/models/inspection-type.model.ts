import { ReportChecklist, reportChecklistSchema } from "../domain/reporting/report-checklist";
import mongoose, { Document, Schema } from "mongoose";

export interface IInspectionTypeFeature{
    text:string
}

export interface IInspectionTypeInput {
    reportChecklist?: ReportChecklist;
    name: string;
    price: number;
    platformFee: number;
    duration: string;
    features: string[];
    isActive: boolean;
}

export interface IInspectionTypeDocument extends IInspectionTypeInput, Document { updatedAt: Date }

const InspectionTypeSchema: Schema = new Schema<IInspectionTypeDocument>(
    {
        reportChecklist: { type: Schema.Types.Mixed, validate: { validator: (value: unknown) => value === undefined || reportChecklistSchema.safeParse(value).success, message: 'Invalid report checklist' } },
        name: { type: String, required: true, unique: true },
        price: { type: Number, required: true },
        platformFee: { type: Number, required: true },
        duration: { type: String, required: true },
        features: { type: [String], required: true },
        isActive: { type: Boolean, required: true, default: true },
    },
    { timestamps: true }
)

export const InspectionTypeModel = mongoose.model<IInspectionTypeDocument>(
    "InspectionType",
    InspectionTypeSchema
)