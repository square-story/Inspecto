import { ReportRevision, IReportRevision } from "../models/report-revision.model";
import vehicleModel from "../models/vehicle.model";
import { inject, injectable } from "inversify";
import { BaseRepository } from "../core/abstracts/base.repository";
import inspectionModel, { IInspectionDocument, IInspectionInput, IInspectionReport, InspectionStatus } from "../models/inspection.model";
import { IDayAvailability, TimeSlot, } from "../models/inspector.model";
import { IInspectionRepository } from "../core/interfaces/repositories/inspection.repository.interface";
import { ClientSession } from "mongoose";
import { IInspectionStatsFromInspectionDB } from "../core/types/inspection.stats.type";
import { TYPES } from "../di/types";
import { IInspectorRepository } from "../core/interfaces/repositories/inspector.repository.interface";



@injectable()
export class InspectionRepository extends BaseRepository<IInspectionDocument> implements IInspectionRepository {
  constructor(
    @inject(TYPES.InspectorRepository) private _inspectorRepository: IInspectorRepository
  ) {
    super(inspectionModel);
  }
  async beginReportRevision(id: string, inspectorId: string, expectedVersion: number, reason: string): Promise<IInspectionDocument | null> {
    return this.model.db.transaction(async session => {
      const inspection = await this.model.findOne({ _id: id, inspector: inspectorId, status: InspectionStatus.COMPLETED, 'report.status': 'completed', ...(expectedVersion === 0 ? { $or: [{ 'report.version': 0 }, { 'report.version': { $exists: false } }] } : { 'report.version': expectedVersion }) }).session(session);
      if (!inspection?.report) return null;
      const previous = inspection.toObject().report!;
      await ReportRevision.create([{ inspection: inspection._id, version: previous.version, report: previous, reason, createdBy: inspectorId }], { session });
      const draft = { ...previous };
      delete draft.reportPdfUrl;
      delete draft.submittedAt;
      return this.model.findOneAndUpdate({ _id: id, 'report.status': 'completed' }, {
        $set: { publishedReport: previous, payoutSettled: true, report: { ...draft, status: 'draft', pdfStatus: 'pending', version: expectedVersion + 1 } },
      }, { new: true, session }).exec();
    });
  }

  async hasArchivedVideo(id: string, clipId: string): Promise<boolean> {
    return !!(await ReportRevision.exists({ inspection: id, 'report.content.videos.id': clipId }));
  }

  async listReportRevisions(id: string, page = 1, limit = 10): Promise<IReportRevision[]> {
    return ReportRevision.find({ inspection: id }).sort({ version: -1 }).skip((page - 1) * limit).limit(limit).lean().exec();
  }

  async saveReport(id: string, inspectorId: string, expectedVersion: number, report: IInspectionReport): Promise<IInspectionDocument | null> {
    return this.model.findOneAndUpdate({
      _id: id,
      inspector: inspectorId,
      status: { $in: [InspectionStatus.CONFIRMED, InspectionStatus.COMPLETED] },
      $or: [{ 'report.status': { $ne: 'completed' } }, { status: InspectionStatus.CONFIRMED, 'report.reportPdfUrl': { $in: [null, ''] } }],
      $and: [
        expectedVersion === 0 ? { $or: [{ 'report.version': 0 }, { 'report.version': { $exists: false } }] } : { 'report.version': expectedVersion },
        { $or: [{ 'report.pdfStatus': { $ne: 'generating' } }, { 'report.processingStartedAt': { $lt: new Date(Date.now() - 10 * 60_000) } }] },
      ],
    }, { $set: { report: { ...report, version: expectedVersion + 1 } } }, { new: true, runValidators: true }).exec();
  }

  async finishReport(id: string, token: string, pdfUrl: string): Promise<IInspectionDocument | null> {
    return this.model.db.transaction(async session => {
      const inspection = await this.model.findOneAndUpdate({ _id: id, status: { $in: [InspectionStatus.CONFIRMED, InspectionStatus.COMPLETED] }, 'report.processingToken': token }, {
        $set: { status: InspectionStatus.COMPLETED, 'report.status': 'completed', 'report.pdfStatus': 'ready', 'report.reportPdfUrl': pdfUrl, 'report.submittedAt': new Date() },
        $unset: { 'report.processingToken': 1, 'report.processingStartedAt': 1 },
      }, { new: true, session }).exec();
      if (inspection) await vehicleModel.updateOne({ _id: inspection.vehicle }, { $set: { lastInspectionId: id } }, { session });
      return inspection;
    });
  }

  async failReport(id: string, token: string): Promise<void> {
    await this.model.updateOne({ _id: id, 'report.processingToken': token }, {
      $set: { 'report.pdfStatus': 'failed', 'report.status': 'draft' },
      $unset: { 'report.processingToken': 1, 'report.processingStartedAt': 1 },
    }).exec();
  }

  async getInspectionStats(inspectorId: string): Promise<IInspectionStatsFromInspectionDB> {
    try {
      const totalInspections = await this.model.countDocuments({
        inspector: inspectorId,
        status: { $ne: InspectionStatus.CANCELLED }
      })
      const pendingInspections = await this.model.countDocuments({
        inspector: inspectorId,
        status: InspectionStatus.CONFIRMED
      })
      const completedInspections = await this.model.countDocuments({
        inspector: inspectorId,
        status: InspectionStatus.COMPLETED
      })
      return {
        completedInspections,
        pendingInspections,
        totalInspections
      }
    } catch (error) {
      console.log('The error from stats checking:', error)
      throw error
    }
  }
  async checkSlotAvailability(inspectorId: string, date: Date, timeSlot: TimeSlot, session: ClientSession): Promise<boolean> {

    const existingBooking = await this.model.findOne({
      inspector: inspectorId,
      date: {
        $gte: new Date(date.setHours(0, 0, 0, 0)),
        $lt: new Date(date.setHours(23, 59, 59, 999)),
      },
      'timeSlot.startTime': timeSlot.startTime,
      'timeSlot.endTime': timeSlot.endTime,
      status: { $ne: InspectionStatus.CANCELLED },
    }).session(session).exec();

    return !existingBooking;
  }

  async getAvailableSlots(inspectorId: string, date: Date, dayAvailability: IDayAvailability): Promise<TimeSlot[]> {
    const existingBookings = await this.model.find({
      inspector: inspectorId,
      date: {
        $gte: new Date(date.setHours(0, 0, 0, 0)),
        $lt: new Date(date.setHours(23, 59, 59, 999)),
      },
      status: { $ne: InspectionStatus.CANCELLED },
    }).select('timeSlot');

    // Create a set of booked time slots for quick lookup
    const bookedTimeSlots = new Set(
      existingBookings.map((booking) => `${booking.timeSlot.startTime}-${booking.timeSlot.endTime}`)
    );

    // Filter out time slots that are already booked
    const availableTimeSlots = dayAvailability.timeSlots.filter((slot) => {
      const slotKey = `${slot.startTime}-${slot.endTime}`;
      return slot.isAvailable && !bookedTimeSlots.has(slotKey);
    });

    return availableTimeSlots;
  }
  async findUserInspections(userId: string): Promise<IInspectionDocument[]> {
    return await this.model.find({ user: userId }).populate('vehicle').populate('inspector').populate('inspectionType').sort({ date: -1 });
  }
  async findInspectorInspections(inspectorId: string): Promise<IInspectionDocument[]> {
    return await this.model.find({ inspector: inspectorId, status: { $in: [InspectionStatus.CONFIRMED, InspectionStatus.COMPLETED] } }).populate('vehicle').populate('user').populate('inspectionType').sort({ date: -1 });
  }
  async existingInspection(data: { date: Date, inspector: string, timeSlot: TimeSlot }, session: ClientSession): Promise<IInspectionDocument | null> {
    return await this.model.findOne({
      inspector: data.inspector,
      date: data.date,
      'timeSlot.startTime': data.timeSlot.startTime,
      'timeSlot.endTime': data.timeSlot.endTime,
      status: { $ne: InspectionStatus.CANCELLED },
    }).session(session).exec();
  }
  async createInspection(data: Partial<IInspectionInput>, session: ClientSession): Promise<IInspectionDocument> {
    const inspection = new this.model(data);
    return await inspection.save({ session });
  }
  async updateInspection(id: string, updateData: Partial<IInspectionInput>, session: ClientSession): Promise<IInspectionDocument | null> {
    return await this.model.findByIdAndUpdate(id, updateData, { new: true }).session(session).exec();
  }

  async getUpcomingInspectionsByUser(userId: string): Promise<IInspectionDocument[]> {
    return await this.model.find({
      user: userId,
      date: { $gte: new Date() },
      status: { $ne: InspectionStatus.CANCELLED },
    }).populate('vehicle').populate('inspector').populate('inspectionType').sort({ date: 1 });
  }

  async getCompletedInspectionsByUser(userId: string): Promise<IInspectionDocument[]> {
    return await this.model.find({
      user: userId,
      date: { $lt: new Date() },
      status: InspectionStatus.COMPLETED,
    }).populate('vehicle').populate('inspector').populate('inspectionType').sort({ date: -1 });
  }

  async getRecentInspectionsByInspector(inspectorId: string): Promise<IInspectionDocument[]> {
    return await this.model.find({
      inspector: inspectorId,
      date: { $lt: new Date() },
      status: { $ne: InspectionStatus.CANCELLED },
    })
  }
}
