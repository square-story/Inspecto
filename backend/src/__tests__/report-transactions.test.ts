import 'reflect-metadata';
import { InspectionTypeService } from '../services/inspection-type.service';
import { InspectionTypeRepository } from '../repositories/inspection-type.repository';
import { afterAll, beforeAll, describe, it, expect } from '@jest/globals';
import mongoose, { Types } from 'mongoose';
import { spawn, spawnSync, ChildProcess } from 'child_process';
import { mkdtemp, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { createServer } from 'net';
import inspectionModel, { IInspectionReport, ReportStatus } from '../models/inspection.model';
import { InspectionRepository } from '../repositories/inspection.repository';
import { WalletRepository } from '../repositories/wallet.repository';
import { IInspectorRepository } from '../core/interfaces/repositories/inspector.repository.interface';
import { IWithdrawalRepository } from '../core/interfaces/repositories/withdrawal.repository.interface';
import { Wallet, WalletOwnerType } from '../models/wallet.model';
import { ReportRevision } from '../models/report-revision.model';
import { defaultReportChecklist } from '../domain/reporting/report-checklist';

const available = spawnSync('mongod', ['--version'], { stdio: 'ignore' }).status === 0;
const integration = available ? describe : describe.skip;
integration('report MongoDB transactions (isolated local replica set)', () => {
    let directory: string;
    let process: ChildProcess;
    const inspections = new InspectionRepository({} as IInspectorRepository);
    const wallets = new WalletRepository({} as IWithdrawalRepository);
    beforeAll(async () => {
        directory = await mkdtemp(join(tmpdir(), 'inspecto-report-tests-'));
        const server = createServer();
        await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
        const address = server.address();
        if (!address || typeof address === 'string') throw new Error('No test port');
        const port = address.port;
        await new Promise<void>((resolve) => server.close(() => resolve()));
        process = spawn(
            'mongod',
            [
                '--dbpath',
                directory,
                '--port',
                String(port),
                '--bind_ip',
                '127.0.0.1',
                '--replSet',
                'inspectoTest',
                '--logpath',
                join(directory, 'mongod.log'),
            ],
            { stdio: 'ignore' },
        );
        let connected = false;
        for (let attempt = 0; attempt < 60; attempt++) {
            try {
                await mongoose.connect(
                    `mongodb://127.0.0.1:${port}/reporting_test?directConnection=true`,
                    { serverSelectionTimeoutMS: 250 },
                );
                connected = true;
                break;
            } catch {
                await new Promise((resolve) => setTimeout(resolve, 100));
            }
        }
        if (!connected) throw new Error('Isolated MongoDB did not start');
        await mongoose.connection
            .db!.admin()
            .command({
                replSetInitiate: {
                    _id: 'inspectoTest',
                    members: [{ _id: 0, host: `127.0.0.1:${port}` }],
                },
            });
        await mongoose.disconnect();
        await mongoose.connect(
            `mongodb://127.0.0.1:${port}/reporting_test?replicaSet=inspectoTest`,
            { serverSelectionTimeoutMS: 20_000 },
        );
        await Wallet.init();
        await ReportRevision.init();
    }, 40_000);
    afterAll(async () => {
        await mongoose.disconnect();
        if (process && process.exitCode === null) {
            const stopped = new Promise<void>((resolve) => process.once('exit', () => resolve()));
            process.kill('SIGTERM');
            await stopped;
        }
        if (directory) await rm(directory, { recursive: true, force: true });
    }, 15_000);
    async function fixture(report: Partial<IInspectionReport> = {}) {
        return inspectionModel.create({
            user: new Types.ObjectId(),
            inspector: new Types.ObjectId(),
            vehicle: new Types.ObjectId(),
            inspectionType: new Types.ObjectId(),
            location: 'Test',
            latitude: '0',
            longitude: '0',
            phone: '000',
            date: new Date(),
            timeSlot: { startTime: '10:00', endTime: '11:00' },
            bookingReference: new Types.ObjectId().toString(),
            confirmAgreement: true,
            status: 'confirmed',
            reportChecklist: defaultReportChecklist(),
            report: { status: 'draft', version: 0, ...report },
        });
    }
    it('versions package scope independently of price and protects booked types', async () => {
        const service = new InspectionTypeService(new InspectionTypeRepository());
        const checklist = { ...defaultReportChecklist(), requiredPhotos: ['Front'], minimumPhotos: 2 };
        const type = await service.createInspectionType({
            name: 'Used car', price: 200, platformFee: 50, duration: '60 min',
            features: [' Test drive '], isActive: false, reportChecklist: checklist,
        });
        expect(type.reportChecklist?.version).toBe(1);
        expect(type.features).toEqual(['Test drive']);
        const id = String(type._id);
        const booking = await fixture();
        await inspectionModel.updateOne({ _id: booking._id }, { inspectionType: type._id, reportChecklist: type.reportChecklist });
        const price = await service.updateInspectionType(id, { price: 250, reportChecklist: checklist });
        expect(price?.reportChecklist?.version).toBe(1);
        const changed = await service.updateInspectionType(id, { isActive: true, reportChecklist: { ...checklist, minimumPhotos: 4 } });
        expect(changed?.reportChecklist?.version).toBe(2);
        expect((await service.getActiveInspectionTypes())[0]?.reportChecklist?.minimumPhotos).toBe(4);
        expect((await inspectionModel.findById(booking._id))?.reportChecklist?.minimumPhotos).toBe(2);
        const stale = {expectedUpdatedAt: new Date(0).toISOString(), price: 350};
        await expect(service.updateInspectionType(id, stale)).rejects.toThrow('Another admin');
        await expect(service.updateInspectionType(id, {features: ['  ']})).rejects.toThrow();
        await expect(service.deleteInspectionType(new Types.ObjectId(id))).rejects.toThrow('bookings');
    });
    it('persists all four diagrams and preserves video and shared evidence in the published copy and archive', async () => {
        const inspection = await fixture();
        const id = String(inspection._id);
        const actor = String(inspection.inspector);
        const content: NonNullable<IInspectionReport['content']> = {
            sections: [],
            photos: [{ id: 'detail', publicId: 'test/photo' }],
            videos: [{ id: '621dda3e-30cd-4cd8-b185-01b3b3bea511', caption: 'Cold start' }],
            cabin: {
                template: 'cabin-v1',
                marks: [{ part: 'door-trims', condition: 'attention', issues: ['Loose'], photoIds: ['detail'] }],
            },
            engine: {
                template: 'engine-v1',
                marks: [{
                    part: 'hoses', condition: 'repair_needed', issues: ['Coolant leak'],
                    note: 'Upper joint', photoIds: ['detail'],
                }],
            },
            tyres: {
                template: 'tyres-v1',
                marks: [{
                    part: 'rear-left', condition: 'attention', issues: ['Low tread'],
                    pressurePsi: 30.5, treadDepthMm: 2, manufactureYear: 2024, photoIds: ['detail'],
                }],
            },
            exterior: {
                template: 'exterior-v1',
                marks: [{ part: 'bonnet', condition: 'damaged', issues: ['Dent'], photoIds: ['detail'] }],
            },
        };
        await inspections.saveReport(id, actor, 0, {
            version: 0, formatVersion: 2, status: ReportStatus.DRAFT, content,
        });
        expect((await inspectionModel.findById(id))?.report?.content).toEqual(content);
        await inspectionModel.updateOne({ _id: id }, { status: 'completed', 'report.status': 'completed' });
        const edited = await inspections.beginReportRevision(id, actor, 1, 'Clear diagrams');
        await inspections.saveReport(id, actor, 2, {
            ...edited!.report!,
            content: {
                ...content,
                exterior: { template: 'exterior-v1', marks: [] },
                tyres: { template: 'tyres-v1', marks: [] },
                engine: { template: 'engine-v1', marks: [] },
                cabin: { template: 'cabin-v1', marks: [] },
                videos: [],
                progress: { current: 'diagrams', completed: ['details'] },
            },
        });
        const current = await inspectionModel.findById(id);
        expect(current?.report?.content?.exterior?.marks).toEqual([]);
        expect(current?.report?.content?.tyres?.marks).toEqual([]);
        expect(current?.report?.content?.engine?.marks).toEqual([]);
        expect(current?.report?.content?.cabin?.marks).toEqual([]);
        expect(current?.report?.content?.progress).toEqual({ current: 'diagrams', completed: ['details'] });
        expect(current?.report?.content?.videos).toEqual([]);
        expect(await inspections.hasArchivedVideo(id, content.videos![0].id)).toBe(true);
        expect(current?.publishedReport?.content).toEqual(content);
        expect((await inspections.listReportRevisions(id))[0].report.content).toEqual(content);
    });
    it('allows exactly one competing save for a revision', async () => {
        const inspection = await fixture();
        const report: IInspectionReport = {
            status: ReportStatus.DRAFT,
            version: 0,
            additionalNotes: 'saved',
        };
        const results = await Promise.all([
            inspections.saveReport(String(inspection._id), String(inspection.inspector), 0, report),
            inspections.saveReport(String(inspection._id), String(inspection.inspector), 0, report),
        ]);
        expect(results.filter(Boolean)).toHaveLength(1);
        expect((await inspectionModel.findById(inspection._id))?.report?.version).toBe(1);
    });
    it('credits earnings exactly once across retries and concurrent attempts', async () => {
        const inspection = await fixture();
        const id = String(inspection._id);
        const owner = String(inspection.inspector);
        await Promise.all([
            wallets.settleInspectionEarnings(id, owner, 200, 50),
            wallets.settleInspectionEarnings(id, owner, 200, 50),
        ]);
        await wallets.settleInspectionEarnings(id, owner, 200, 50);
        const wallet = await Wallet.findOne({ owner, ownerType: WalletOwnerType.INSPECTOR });
        expect(wallet?.balance).toBe(200);
        expect(
            wallet?.transactions.filter((transaction) => transaction.reference === id),
        ).toHaveLength(1);
        expect((await inspectionModel.findById(id))?.payoutSettled).toBe(true);
    });
    it('rolls back both wallet writes and the payout marker when either credit fails', async () => {
        const inspection = await fixture();
        const owner = String(inspection.inspector);
        await mongoose.connection.db!.command({
            collMod: Wallet.collection.name,
            validator: { ownerType: { $ne: WalletOwnerType.ADMIN } },
            validationLevel: 'strict',
        });
        try {
            await expect(
                wallets.settleInspectionEarnings(String(inspection._id), owner, 200, 50),
            ).rejects.toThrow();
            expect(await Wallet.findOne({ owner })).toBeNull();
            expect((await inspectionModel.findById(inspection._id))?.payoutSettled).toBe(false);
        } finally {
            await mongoose.connection.db!.command({
                collMod: Wallet.collection.name,
                validator: {},
            });
        }
    });
    it('reconciles a legacy partial payout without crediting an existing earning twice', async () => {
        const inspection = await fixture();
        const id = String(inspection._id);
        const owner = inspection.inspector;
        await Wallet.create({
            owner,
            ownerType: WalletOwnerType.INSPECTOR,
            balance: 200,
            totalEarned: 200,
            transactions: [{ amount: 200, type: 'EARNED', status: 'COMPLETED', reference: id }],
        });
        await wallets.settleInspectionEarnings(id, String(owner), 200, 50);
        const wallet = await Wallet.findOne({ owner });
        expect(wallet?.balance).toBe(200);
        expect(wallet?.transactions).toHaveLength(1);
        const admin = await Wallet.findOne({ ownerType: WalletOwnerType.ADMIN });
        expect(
            admin?.transactions.filter((transaction) => transaction.reference === id),
        ).toHaveLength(1);
    });
    it('recovers legacy completed-without-PDF reports still on confirmed inspections', async () => {
        const inspection = await fixture({ status: ReportStatus.COMPLETED });
        const saved = await inspections.saveReport(
            String(inspection._id),
            String(inspection.inspector),
            0,
            {
                status: ReportStatus.DRAFT,
                version: 0,
                pdfStatus: 'generating',
                processingToken: 'repair',
            },
        );
        expect(saved?.report?.status).toBe('draft');
    });
    it('fences obsolete publication attempts', async () => {
        const inspection = await fixture({ processingToken: 'current', pdfStatus: 'generating' });
        expect(
            await inspections.finishReport(
                String(inspection._id),
                'obsolete',
                'https://example.com/old.pdf',
            ),
        ).toBeNull();
        await inspections.failReport(String(inspection._id), 'obsolete');
        expect((await inspectionModel.findById(inspection._id))?.report?.pdfStatus).toBe(
            'generating',
        );
    });
    it('can revise a legacy report whose version was never stored', async () => {
        const inspection = await fixture({ status: ReportStatus.COMPLETED });
        await inspectionModel.updateOne({ _id: inspection._id }, { $set: { status: 'completed' }, $unset: { 'report.version': 1 } });
        const revised = await inspections.beginReportRevision(String(inspection._id), String(inspection.inspector), 0, 'Legacy correction');
        expect(revised?.report?.version).toBe(1);
        expect(await inspections.listReportRevisions(String(inspection._id))).toHaveLength(1);
    });
    it('archives a completed report atomically and prevents duplicate correction starts', async () => {
        const inspection = await fixture({
            status: ReportStatus.COMPLETED,
            version: 3,
            reportPdfUrl: 'https://example.com/v3.pdf',
        });
        await inspectionModel.updateOne({ _id: inspection._id }, { status: 'completed' });
        const revised = await inspections.beginReportRevision(
            String(inspection._id),
            String(inspection.inspector),
            3,
            'Correct mileage',
        );
        expect(revised?.report?.version).toBe(4);
        expect(revised?.report?.status).toBe('draft');
        expect(revised?.publishedReport?.reportPdfUrl).toContain('v3.pdf');
        expect(
            await inspections.beginReportRevision(
                String(inspection._id),
                String(inspection.inspector),
                3,
                'Duplicate',
            ),
        ).toBeNull();
        expect(await inspections.listReportRevisions(String(inspection._id))).toHaveLength(1);
    });
});
