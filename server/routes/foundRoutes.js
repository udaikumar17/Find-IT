import { Router } from 'express';
import {
  createFoundItem,
  getFoundItemById,
  getFoundItems,
  getMyFoundItems,
} from '../controllers/foundController.js';
import { authenticate, optionalAuth } from '../middleware/auth.js';
import { handleUploadError, uploadImage } from '../middleware/upload.js';

const router = Router();

router.get('/my-reports', authenticate, getMyFoundItems);
router.get('/', optionalAuth, getFoundItems);
router.get('/:id', optionalAuth, getFoundItemById);
router.post(
  '/',
  authenticate,
  uploadImage.single('image'),
  handleUploadError,
  createFoundItem
);

export default router;
