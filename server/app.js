import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import path from 'path';
import { CAMPUS_LOCATIONS, ITEM_CATEGORIES } from './config/campusLocations.js';
import { isUsingMemoryDb } from './config/db.js';
import { config, isGeminiConfigured } from './config/env.js';
import { resolveUploadedImagePath } from './middleware/upload.js';
import { Claim } from './models/Claim.js';
import { FoundItem } from './models/FoundItem.js';
import { LostItem } from './models/LostItem.js';
import { Match } from './models/Match.js';
import adminRoutes from './routes/adminRoutes.js';
import authRoutes from './routes/authRoutes.js';
import claimRoutes from './routes/claimRoutes.js';
import foundRoutes from './routes/foundRoutes.js';
import lostRoutes from './routes/lostRoutes.js';
import matchRoutes from './routes/matchRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: config.clientUrl,
      credentials: true,
    })
  );

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      aiMode: isGeminiConfigured() ? 'gemini' : 'simulated',
      geminiModel: isGeminiConfigured() ? config.geminiModel : 'mock-ai-provider',
      databaseMode: isUsingMemoryDb() ? 'memory-demo' : 'mongodb',
      categories: ITEM_CATEGORIES,
      campusLocations: CAMPUS_LOCATIONS.map((l) => l.name),
    });
  });

  app.get('/api/public/stats', async (req, res, next) => {
    try {
      const [lostCount, foundCount, matchCount, recoveredCount] =
        await Promise.all([
          LostItem.countDocuments({ isFlagged: false }),
          FoundItem.countDocuments({ isFlagged: false }),
          Match.countDocuments(),
          Claim.countDocuments({ status: 'recovered' }),
        ]);

      res.json({
        lostCount,
        foundCount,
        matchCount,
        recoveredCount,
        aiMode: isGeminiConfigured() ? 'gemini' : 'simulated',
      });
    } catch (err) {
      next(err);
    }
  });

  // Serve uploaded images safely from outside the Git repository
  app.get('/api/uploads/:filename', (req, res) => {
    const safePath = resolveUploadedImagePath(`/api/uploads/${req.params.filename}`);
    if (!safePath) {
      return res.status(404).json({ error: 'Image not found' });
    }
    return res.sendFile(path.resolve(safePath));
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/lost', lostRoutes);
  app.use('/api/found', foundRoutes);
  app.use('/api/matches', matchRoutes);
  app.use('/api/claims', claimRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/admin', adminRoutes);

  app.use((req, res) => {
    res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
  });

  app.use((err, req, res, next) => {
    console.error('[FindIt AI Error]', err);
    const status = err.status || 500;
    res.status(status).json({
      error:
        config.nodeEnv === 'production' && status === 500
          ? 'Internal server error'
          : err.message || 'Internal server error',
    });
  });

  return app;
}
