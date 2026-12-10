import { Router } from 'express';
import {
  decideClaimAdmin,
  flagReportAdmin,
  getAdminDashboard,
  getAgentLogsAdmin,
  getAllClaimsAdmin,
  getAllReportsAdmin,
} from '../controllers/adminController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, authorize('admin'));

router.get('/dashboard', getAdminDashboard);
router.get('/reports', getAllReportsAdmin);
router.get('/claims', getAllClaimsAdmin);
router.get('/agent-logs', getAgentLogsAdmin);
router.patch('/claims/:id/decision', decideClaimAdmin);
router.patch('/reports/:type/:id/flag', flagReportAdmin);

export default router;
