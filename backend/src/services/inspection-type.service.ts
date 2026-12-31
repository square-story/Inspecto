import { packageSchema } from '../domain/reporting/package-schema';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { inject, injectable } from 'inversify';
import { IInspectionTypeDocument, IInspectionTypeInput } from '../models/inspection-type.model';
import { IInspectionTypeService } from '../core/interfaces/services/inspection-type.service.interface';
import { TYPES } from '../di/types';
import { IInspectionTypeRepository } from '../core/interfaces/repositories/inspection-type.repository.interface';
import { ServiceError } from '../core/errors/service.error';
import { Types } from 'mongoose';

const updateSchema = packageSchema
    .partial()
    .extend({ expectedUpdatedAt: z.string().datetime().optional() })
    .strict();

function writeFailure(error: unknown): never {
    if (error instanceof ServiceError) throw error;
    if (error instanceof z.ZodError) {
        const issue = error.issues[0];
        throw new ServiceError(issue.message, issue.path.join('.'));
    }
    if (error && typeof error === 'object' && 'code' in error && error.code === 11000)
        throw new ServiceError('This inspection name is already in use.', 'name', 409);
    throw error;
}

@injectable()
export class InspectionTypeService implements IInspectionTypeService {
    constructor(
        @inject(TYPES.InspectionTypeRepository)
        private _inspectionTypeRepository: IInspectionTypeRepository,
    ) {}

    async createInspectionType(input: IInspectionTypeInput) {
        try {
            const data = packageSchema.parse(input);
            if (data.reportChecklist) data.reportChecklist.version = 1;
            return await this._inspectionTypeRepository.create(data);
        } catch (error) {
            return writeFailure(error);
        }
    }

    async updateInspectionType(id: string, input: Partial<IInspectionTypeInput>) {
        try {
            if (!Types.ObjectId.isValid(id))
                throw new ServiceError('Invalid inspection type', 'id');
            const { expectedUpdatedAt, ...data } = updateSchema.parse(input);
            if (!Object.keys(data).length) throw new ServiceError('No changes provided.');
            const key = new Types.ObjectId(id);
            const current = await this._inspectionTypeRepository.findById(key);
            if (!current) return null;
            const conflict = () =>
                new ServiceError(
                    'Another admin changed this type. Reload before editing.',
                    'updatedAt',
                    409,
                );
            if (
                expectedUpdatedAt &&
                new Date(expectedUpdatedAt).getTime() !== current.updatedAt?.getTime()
            )
                throw conflict();
            if (data.reportChecklist) {
                const previous = current.reportChecklist;
                data.reportChecklist.version = previous?.version ?? 0;
                if (!isDeepStrictEqual(previous, data.reportChecklist))
                    data.reportChecklist.version++;
            }
            const saved = await this._inspectionTypeRepository.saveChanges(
                key,
                current.updatedAt,
                data,
            );
            if (!saved) throw conflict();
            return saved;
        } catch (error) {
            return writeFailure(error);
        }
    }

    async getActiveInspectionTypes(): Promise<IInspectionTypeDocument[]> {
        try {
            return await this._inspectionTypeRepository.findActiveTypes();
        } catch (error) {
            if (error instanceof Error) {
                throw new ServiceError(`Error getting active inspection types: ${error.message}`);
            }
            throw error;
        }
    }

    async toggleInspectionTypeStatus(id: string): Promise<IInspectionTypeDocument | null> {
        try {
            const inspectionType = await this._inspectionTypeRepository.findById(
                new Types.ObjectId(id),
            );
            if (!inspectionType) {
                throw new ServiceError(`Inspection type with id ${id} not found`);
            }
            return await this._inspectionTypeRepository.update(new Types.ObjectId(id), {
                isActive: !inspectionType.isActive,
            });
        } catch (error) {
            if (error instanceof Error) {
                throw new ServiceError(`Error toggling inspection type status: ${error.message}`);
            }
            throw error;
        }
    }

    async getInspectionTypeById(id: Types.ObjectId): Promise<IInspectionTypeDocument | null> {
        try {
            return await this._inspectionTypeRepository.findById(id);
        } catch (error) {
            if (error instanceof Error) {
                throw new ServiceError(`Error getting inspection type by ID: ${error.message}`);
            }
            throw error;
        }
    }

    async deleteInspectionType(id: Types.ObjectId) {
        if (await this._inspectionTypeRepository.hasBookings(id))
            throw new ServiceError(
                'This type has bookings. Deactivate it to keep booking history intact.',
                'id',
                409,
            );
        return this._inspectionTypeRepository.delete(id);
    }

    async findAll(): Promise<IInspectionTypeDocument[]> {
        try {
            return await this._inspectionTypeRepository.findAll();
        } catch (error) {
            if (error instanceof Error) {
                throw new ServiceError(`Error finding all inspection types: ${error.message}`);
            }
            throw error;
        }
    }

    async findById(id: Types.ObjectId): Promise<IInspectionTypeDocument | null> {
        try {
            return await this._inspectionTypeRepository.findById(id);
        } catch (error) {
            if (error instanceof Error) {
                throw new ServiceError(`Error finding inspection type by ID: ${error.message}`);
            }
            throw error;
        }
    }
}
