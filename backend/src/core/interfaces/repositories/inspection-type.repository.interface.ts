import { Types } from 'mongoose';
import {
    IInspectionTypeDocument,
    IInspectionTypeInput,
} from '../../../models/inspection-type.model';
import { BaseRepository } from '../../abstracts/base.repository';

export interface IInspectionTypeRepository extends BaseRepository<IInspectionTypeDocument> {
    findActiveTypes(): Promise<IInspectionTypeDocument[]>;
    saveChanges(
        id: Types.ObjectId,
        updatedAt: Date,
        changes: Partial<IInspectionTypeInput>,
    ): Promise<IInspectionTypeDocument | null>;
    hasBookings(id: Types.ObjectId): Promise<boolean>;
}
