import crypto from 'crypto';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { config } from '../config/env.js';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

fs.mkdirSync(config.uploadDir, { recursive: true });

const storage = multer.memoryStorage();

export const uploadImage = multer({
  storage,
  limits: {
    fileSize: config.maxUploadSizeBytes,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(
        new multer.MulterError(
          'LIMIT_UNEXPECTED_FILE',
          'Only JPEG, PNG, and WebP images are allowed'
        )
      );
    }
    cb(null, true);
  },
});

/**
 * Resizes/compresses uploaded image buffers with sharp (when available)
 * and persists them outside the Git repository with a SHA-256 hash.
 */
export async function processAndSaveImage(file) {
  if (!file || !file.buffer) {
    return { imageUrl: '', imageHash: '' };
  }

  fs.mkdirSync(config.uploadDir, { recursive: true });

  let outputBuffer = file.buffer;
  let ext = '.jpg';

  try {
    const sharpModule = await import('sharp');
    const sharp = sharpModule.default;
    outputBuffer = await sharp(file.buffer)
      .rotate()
      .resize({
        width: 1024,
        height: 1024,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    ext = '.jpg';
  } catch {
    if (file.mimetype === 'image/png') ext = '.png';
    else if (file.mimetype === 'image/webp') ext = '.webp';
  }

  const imageHash = crypto
    .createHash('sha256')
    .update(outputBuffer)
    .digest('hex');

  const filename = `${imageHash.slice(0, 24)}${ext}`;
  const fullPath = path.join(config.uploadDir, filename);

  if (!fs.existsSync(fullPath)) {
    await fs.promises.writeFile(fullPath, outputBuffer);
  }

  return {
    imageUrl: `/api/uploads/${filename}`,
    imageHash,
    filePath: fullPath,
  };
}

export function resolveUploadedImagePath(imageUrl) {
  if (!imageUrl || typeof imageUrl !== 'string') return null;
  if (!imageUrl.startsWith('/api/uploads/')) return null;
  const filename = path.basename(imageUrl);
  if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(filename)) return null;
  const target = path.join(config.uploadDir, filename);
  return fs.existsSync(target) ? target : null;
}

export function handleUploadError(err, req, res, next) {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        error: `Image size exceeds ${Math.round(
          config.maxUploadSizeBytes / (1024 * 1024)
        )} MB limit`,
      });
    }
    return res.status(400).json({
      error: err.field || err.message || 'Invalid image upload',
    });
  }
  next(err);
}
