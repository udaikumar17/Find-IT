import mongoose from 'mongoose';
import { config } from './env.js';

let memoryServer = null;
let usingMemoryDb = false;

export async function connectDB(overrideUri) {
  if (mongoose.connection.readyState === 1) {
    return { uri: mongoose.connection.host, isMemoryDb: usingMemoryDb };
  }

  const targetUri = overrideUri || config.mongoUri;

  try {
    await mongoose.connect(targetUri, {
      serverSelectionTimeoutMS: 3000,
    });
    usingMemoryDb = false;
    return { uri: targetUri, isMemoryDb: false };
  } catch (err) {
    if (!config.allowMemoryDbFallback || config.nodeEnv === 'production') {
      throw err;
    }

    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    const memUri = memoryServer.getUri();
    await mongoose.connect(memUri);
    usingMemoryDb = true;
    console.warn(
      '[FindIt AI] Local MongoDB unavailable; running with in-memory MongoDB demo database.'
    );
    return { uri: memUri, isMemoryDb: true };
  }
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
  usingMemoryDb = false;
}

export function isUsingMemoryDb() {
  return usingMemoryDb;
}
