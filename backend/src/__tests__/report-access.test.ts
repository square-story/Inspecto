import 'reflect-metadata';
import { describe, it, expect, jest } from '@jest/globals';
import { Types } from 'mongoose';
import { InspectionService } from '../services/inspection.service';
import inspectionModel, { ReportStatus } from '../models/inspection.model';

function setup() {
    const inspector = new Types.ObjectId();
    const user = new Types.ObjectId();
    const inspection = new inspectionModel({ inspector, user });
    const service = Object.create(InspectionService.prototype) as InspectionService;
    jest.spyOn(service, 'getInspectionById').mockResolvedValue(inspection);
    return { service, inspection, inspector: String(inspector), user: String(user) };
}

describe('report access', () => {
    it('allows the assigned inspector to prepare a draft', async () => {
        const { service, inspector } = setup();
        await expect(service.prepareReport('inspection', inspector, {}, true)).resolves.toMatchObject({ status: 'draft' });
    });
    it('rejects another inspector before preparing report content', async () => {
        const { service } = setup();
        await expect(service.prepareReport('inspection', 'other', {}, true)).rejects.toThrow('assigned inspector');
    });
    it('protects completed reports', async () => {
        const { service, inspection, inspector } = setup();
        inspection.set('report', { status: ReportStatus.COMPLETED });
        await expect(service.prepareReport('inspection', inspector, {}, true)).rejects.toThrow('already submitted');
    });
    it('allows only the owning user and assigned inspector to read', async () => {
        const { service, inspection, user, inspector } = setup();
        await expect(service.getInspectionForViewer('inspection', user, 'user')).resolves.toBe(inspection);
        await expect(service.getInspectionForViewer('inspection', inspector, 'inspector')).resolves.toBe(inspection);
        await expect(service.getInspectionForViewer('inspection', 'other', 'user')).rejects.toThrow('access denied');
        await expect(service.getInspectionForViewer('inspection', user, 'inspector')).rejects.toThrow('access denied');
    });
    it('handles a missing inspection', async () => {
        const { service, inspector } = setup();
        jest.spyOn(service, 'getInspectionById').mockResolvedValue(null);
        await expect(service.getInspectionForViewer('inspection', inspector, 'inspector')).resolves.toBeNull();
        await expect(service.prepareReport('inspection', inspector, {}, true)).rejects.toThrow('not found');
    });
});
