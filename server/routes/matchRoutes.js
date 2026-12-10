import { Router } from 'express';
import {
  analyzeReport,
  getAllMatches,
  getMatchById,
  getMyMatches,
  rejectMatch,
} from '../controllers/matchController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/my-matches', getMyMatches);
router.post('/analyze/:reportId', analyzeReport);
router.get('/', getAllMatches);
router.get('/:id', getMatchById);
router.patch('/:id/reject', rejectMatch);

export default router;
