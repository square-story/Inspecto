import { Router, raw } from "express";
import { authorizeRole } from "../middlewares/role.middleware";
import { container } from "../di/container";
import { TYPES } from "../di/types";
import { AuthMiddleware } from "../middlewares/auth.middleware";
import { IInspectionController } from "../core/interfaces/controllers/inspection.controller.interface";

const router = Router();

const inspectionController = container.get<IInspectionController>(TYPES.InspectionController)
const authMiddleware = container.get<AuthMiddleware>(TYPES.AuthMiddleware)
const authenticateToken = authMiddleware.authenticateToken


//get all inspections
router.get('/', authenticateToken, authorizeRole('user', 'inspector'), inspectionController.findInspections)

router.get('/get-stats', authenticateToken, authorizeRole('inspector'), inspectionController.getInspectorStates);


router.post("/book", authenticateToken, authorizeRole('user'), inspectionController.createInspection);

router.put('/update', authenticateToken, authorizeRole('user'), inspectionController.updateInspection)

router.get('/available-slots/:inspectorId/:date', authenticateToken, authorizeRole('user'), inspectionController.getAvailableSlots);

router.post('/:inspectionId/report-videos', authenticateToken, authorizeRole('inspector'),
    raw({ type: ['video/mp4', 'video/quicktime', 'video/webm'], limit: '25mb', inflate: false }),
    inspectionController.uploadVideo);
router.get('/:inspectionId/report-videos/:clipId', authenticateToken, authorizeRole('inspector', 'user'), inspectionController.playVideo);

router.post('/submit-report', authenticateToken, authorizeRole('inspector'), inspectionController.submitInspectionReport);

router.post('/:inspectionId/report-revisions', authenticateToken, authorizeRole('inspector'), inspectionController.startReportRevision);
router.get('/:inspectionId/report-revisions', authenticateToken, authorizeRole('inspector', 'user'), inspectionController.reportHistory);

//get single inspections
router.get('/:inspectionId', authenticateToken, authorizeRole('user', 'inspector'), inspectionController.getInspectionById)


export default router;