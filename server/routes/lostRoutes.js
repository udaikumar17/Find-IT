import { Router } from 'express';
import {
  createLostItem,
  deleteLostItem,
  getLostItemById,
  getLostItems,
  getMyLostItems,
  updateLostItem,
} from '../controllers/lostController.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { handleUploadError, uploadImage } from '../middleware/upload.js';

const router = Router();

router.get('/my-reports', authenticate, getMyLostItems);
router.get('/', optionalAuth, getLostItems);
router.get('/:id', optionalAuth, getLostItemById);
router.post(
  '/',
  authenticate,
  uploadImage.single('image'),
  handleUploadError,
  createLostItem
);
router.put('/:id', authenticate, updateLostItem);
router.delete('/:id', authenticate, deleteLostItem);

export default router;
