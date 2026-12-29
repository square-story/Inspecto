import type { IInspectionDocument } from '../../models/inspection.model';
/** Customer responses never expose a working draft, including list/dashboard responses. */
export function customerInspection(inspection: IInspectionDocument): IInspectionDocument {
    const result = inspection.$clone();
    if (result.report?.status !== 'completed') result.set('report', result.publishedReport);
    result.set('publishedReport', undefined);
    return result;
}
