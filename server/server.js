import { createApp } from './app.js';
import { connectDB } from './config/db.js';
import { config, isGeminiConfigured } from './config/env.js';
import { User } from './models/User.js';
import { seedDemoData } from './utils/seed.js';

async function startServer() {
  const dbInfo = await connectDB();
  console.log(
    `[FindIt AI] Database connected (${dbInfo.isMemoryDb ? 'In-Memory Demo MongoDB' : 'MongoDB'})`
  );

  // Auto-seed realistic demo accounts & campus items when database is empty
  const userCount = await User.countDocuments();
  if (userCount === 0 && process.env.AUTO_SEED_DEMO !== 'false') {
    await seedDemoData({ reset: false });
    console.log('[FindIt AI] Seeded campus demo accounts and sample Lost & Found workflow.');
  }

  const app = createApp();
  app.listen(config.port, () => {
    console.log(
      `[FindIt AI] Server listening on http://localhost:${config.port} (AI Mode: ${
        isGeminiConfigured() ? `Gemini ${config.geminiModel}` : 'Simulated Demo AI'
      })`
    );
  });
}

startServer().catch((err) => {
  console.error('[FindIt AI] Failed to start server:', err);
  process.exit(1);
});
