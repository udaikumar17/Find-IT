import { createClient } from '@supabase/supabase-js';
import { config, isSupabaseConfigured } from './env.js';

let supabaseClient = null;
let usingMemoryDb = false;

const TABLES = [
  'users',
  'lost_items',
  'found_items',
  'matches',
  'claims',
  'notifications',
  'agent_logs',
  'image_analysis_cache',
];

const memoryTables = new Map(TABLES.map((name) => [name, []]));

export function getMemoryTable(tableName) {
  if (!memoryTables.has(tableName)) {
    memoryTables.set(tableName, []);
  }
  return memoryTables.get(tableName);
}

export function clearMemoryDatabase() {
  for (const name of TABLES) {
    memoryTables.set(name, []);
  }
}

export async function connectDB() {
  if (isSupabaseConfigured()) {
    const client = createClient(
      config.supabaseUrl,
      config.supabaseServiceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    const { error } = await client.from('users').select('id').limit(1);
    if (!error) {
      supabaseClient = client;
      usingMemoryDb = false;
      return { provider: 'supabase', isMemoryDb: false };
    }

    if (!config.allowMemoryDbFallback || config.nodeEnv === 'production') {
      throw new Error(`Supabase connection failed: ${error.message}`);
    }
    console.warn(
      `[FindIt AI] Supabase unreachable (${error.message}); running with local in-memory relational demo store.`
    );
  } else if (!config.allowMemoryDbFallback || config.nodeEnv === 'production') {
    throw new Error(
      'SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in production.'
    );
  } else {
    console.warn(
      '[FindIt AI] Supabase credentials not configured; running with local in-memory relational demo store.'
    );
  }

  supabaseClient = null;
  usingMemoryDb = true;
  return { provider: 'memory-supabase-demo', isMemoryDb: true };
}

export async function disconnectDB() {
  supabaseClient = null;
  usingMemoryDb = false;
  clearMemoryDatabase();
}

export function getSupabaseClient() {
  return supabaseClient;
}

export function isUsingMemoryDb() {
  return usingMemoryDb;
}
