import { Router } from 'express';
import {
  confirmHandover,
  createClaim,
  getClaimById,
  getMyClaims,
  verifyClaim,
} from '../controllers/claimController.js';
import { authenticate } from '../middleware/auth.js';
import { verificationLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.use(authenticate);

router.get('/my-claims', getMyClaims);
router.post('/', createClaim);
router.get('/:id', getClaimById);
router.post('/:id/verify', verificationLimiter, verifyClaim);
router.post('/:id/recover', confirmHandover);

export default router;
