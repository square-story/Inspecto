import { Types } from 'mongoose';
import inspectionModel from '../models/inspection.model';
import { injectable } from 'inversify';
import { BaseRepository } from '../core/abstracts/base.repository';
import {
    IInspectionTypeDocument,
    IInspectionTypeInput,
    InspectionTypeModel,
} from '../models/inspection-type.model';
import { IInspectionTypeRepository } from '../core/interfaces/repositories/inspection-type.repository.interface';

@injectable()
export class InspectionTypeRepository
    extends BaseRepository<IInspectionTypeDocument>
    implements IInspectionTypeRepository
{
    constructor() {
        super(InspectionTypeModel);
    }

    async findActiveTypes(): Promise<IInspectionTypeDocument[]> {
        return await this.model.find({ isActive: true }).sort({ price: 1 }).exec();
    }

    async saveChanges(id: Types.ObjectId, updatedAt: Date, changes: Partial<IInspectionTypeInput>) {
        return this.model
            .findOneAndUpdate(
                { _id: id, updatedAt },
                { $set: changes },
                { new: true, runValidators: true },
            )
            .exec();
    }

    async hasBookings(id: Types.ObjectId) {
        return !!(await inspectionModel.exists({ inspectionType: id }));
    }
}
