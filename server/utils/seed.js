import { fileURLToPath } from 'url';
import { connectDB, disconnectDB } from '../config/db.js';
import {
  processNewFoundItem,
  processNewLostItem,
} from '../agents/orchestratorAgent.js';
import { AgentLog } from '../models/AgentLog.js';
import { Claim } from '../models/Claim.js';
import { FoundItem } from '../models/FoundItem.js';
import { ImageAnalysisCache } from '../models/ImageAnalysisCache.js';
import { LostItem } from '../models/LostItem.js';
import { Match } from '../models/Match.js';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';

export async function seedDemoData({ reset = true } = {}) {
  if (reset) {
    await Promise.all([
      Notification.clearAll(),
      AgentLog.clearAll(),
      Claim.clearAll(),
      Match.clearAll(),
      ImageAnalysisCache.clearAll(),
      LostItem.clearAll(),
      FoundItem.clearAll(),
      User.clearAll(),
    ]);
  }

  const studentA = await User.create({
    name: 'Aarav Sharma',
    email: 'aarav.sharma@campus.edu',
    studentId: 'STU202601',
    password: 'Password123!',
    department: 'Computer Science',
    year: '3rd Year',
    role: 'student',
  });

  const studentB = await User.create({
    name: 'Maya Patel',
    email: 'maya.patel@campus.edu',
    studentId: 'STU202602',
    password: 'Password123!',
    department: 'Electrical Engineering',
    year: '2nd Year',
    role: 'student',
  });

  const admin = await User.create({
    name: 'Campus Security Admin',
    email: 'admin@campus.edu',
    studentId: 'ADM001',
    password: 'AdminPassword123!',
    department: 'Campus Safety & Student Affairs',
    year: 'Staff',
    role: 'admin',
  });

  const now = Date.now();
  const hoursAgo = (h) => new Date(now - h * 60 * 60 * 1000);

  const lostBackpack = await LostItem.create({
    userId: studentA.id,
    itemName: 'Black Lenovo Backpack',
    category: 'Bag & Backpack',
    description:
      'Black backpack with a small red keychain and padded laptop sleeve.',
    colour: 'Black',
    brand: 'Lenovo',
    lastSeenLocation: 'Central Library',
    lostAt: hoursAgo(6),
    privateVerificationFacts:
      'Contains a blue spiral Algorithms notebook with my initials AS on page 1 and a silver USB-C hub in the front zip pocket.',
  });

  const foundBackpack = await FoundItem.create({
    finderId: studentB.id,
    category: 'Bag & Backpack',
    description:
      'Dark black college bag with a red accessory attached on the side zipper.',
    colour: 'Black',
    brand: 'Lenovo',
    foundLocation: 'Engineering Block A',
    foundAt: hoursAgo(4.5),
    privateCharacteristics:
      'Inside the main pocket is a blue spiral Algorithms notebook with initials AS and a silver USB-C hub in the front zip pocket.',
  });

  const lostEarbuds = await LostItem.create({
    userId: studentA.id,
    itemName: 'Sony Wireless Earbuds Case',
    category: 'Earbuds & Headphones',
    description: 'Matte black wireless earbuds charging case with light scuff mark.',
    colour: 'Black',
    brand: 'Sony',
    lastSeenLocation: 'Main Cafeteria & Food Court',
    lostAt: hoursAgo(18),
    privateVerificationFacts:
      'Has a tiny green dinosaur sticker inside the lid and left earbud tip is medium grey.',
  });

  const foundWallet = await FoundItem.create({
    finderId: studentB.id,
    category: 'Wallet',
    description: 'Brown leather bifold wallet found near seating booth.',
    colour: 'Brown',
    brand: 'Fossil',
    foundLocation: 'Student Union Center',
    foundAt: hoursAgo(10),
    privateCharacteristics:
      'Contains a library card ending in 8842, two metro tokens, and a folded receipt from Campus Coffee.',
  });

  await processNewFoundItem(foundBackpack);
  await processNewLostItem(lostEarbuds);
  await processNewFoundItem(foundWallet);

  const backpackMatch = await Match.findOneByPair(
    lostBackpack.id,
    foundBackpack.id
  );

  return {
    users: { studentA, studentB, admin },
    backpackMatch,
  };
}

const isMainModule =
  process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isMainModule) {
  connectDB()
    .then(() => seedDemoData({ reset: true }))
    .then(() => {
      console.log('[FindIt AI] Seed completed successfully.');
      return disconnectDB();
    })
    .catch((err) => {
      console.error('[FindIt AI] Seed failed:', err);
      process.exit(1);
    });
}
