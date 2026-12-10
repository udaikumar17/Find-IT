import dotenv from 'dotenv';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(rootDir, '.env') });
dotenv.config({ path: path.join(rootDir, 'server', '.env') });

const defaultUploadDir = path.join(os.tmpdir(), 'findit-ai-uploads');

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  supabaseUrl:
    process.env.SUPABASE_URL &&
    !process.env.SUPABASE_URL.includes('your-project-ref')
      ? process.env.SUPABASE_URL.trim()
      : '',
  supabaseServiceRoleKey:
    process.env.SUPABASE_SERVICE_ROLE_KEY &&
    !process.env.SUPABASE_SERVICE_ROLE_KEY.startsWith('your_supabase')
      ? process.env.SUPABASE_SERVICE_ROLE_KEY.trim()
      : '',
  supabaseAnonKey:
    process.env.SUPABASE_ANON_KEY &&
    !process.env.SUPABASE_ANON_KEY.startsWith('your_supabase')
      ? process.env.SUPABASE_ANON_KEY.trim()
      : '',
  allowMemoryDbFallback: process.env.ALLOW_MEMORY_DB_FALLBACK !== 'false',
  jwtSecret:
    process.env.JWT_SECRET ||
    (process.env.NODE_ENV === 'production'
      ? ''
      : 'findit-ai-dev-jwt-secret-change-in-production-2026'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  geminiApiKey:
    process.env.GEMINI_API_KEY &&
    !process.env.GEMINI_API_KEY.startsWith('your_gemini')
      ? process.env.GEMINI_API_KEY
      : '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || '',
  matchThresholds: {
    strong: Number(process.env.MATCH_STRONG_THRESHOLD) || 80,
    possible: Number(process.env.MATCH_POSSIBLE_THRESHOLD) || 60,
  },
  uploadDir: process.env.UPLOAD_DIR
    ? path.resolve(process.env.UPLOAD_DIR)
    : defaultUploadDir,
  maxUploadSizeBytes:
    (Number(process.env.MAX_UPLOAD_SIZE_MB) || 5) * 1024 * 1024,
};

export function isGeminiConfigured() {
  return Boolean(config.geminiApiKey && config.geminiApiKey.trim().length > 10);
}

export function isSupabaseConfigured() {
  return Boolean(
    config.supabaseUrl &&
      config.supabaseServiceRoleKey &&
      config.supabaseServiceRoleKey.length > 20
  );
}
