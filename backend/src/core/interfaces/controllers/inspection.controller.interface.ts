import { Request, Response } from "express";

export interface IInspectionController {
    uploadVideo: (req: Request, res: Response) => Promise<void>;
    playVideo: (req: Request, res: Response) => Promise<void>;
    startReportRevision: (req: Request, res: Response) => Promise<void>;
    reportHistory: (req: Request, res: Response) => Promise<void>;
    createInspection: (req: Request, res: Response) => Promise<void>;
    updateInspection: (req: Request, res: Response) => Promise<void>;
    getInspectionById: (req: Request, res: Response) => Promise<void>;
    getAvailableSlots: (req: Request, res: Response) => Promise<void>;
    findInspections: (req: Request, res: Response) => Promise<void>;
    getInspectorStates: (req: Request, res: Response) => Promise<void>;
    submitInspectionReport: (req: Request, res: Response) => Promise<void>;
}