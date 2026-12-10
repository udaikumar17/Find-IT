import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { ImageAnalysisCache } from '../models/ImageAnalysisCache.js';
import { User } from '../models/User.js';

// Valid 1x1 PNG buffer for upload & Sharp compression tests
const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

let app;
let studentAToken;
let studentBToken;
let adminToken;
let lostId;
let foundId;
let matchId;
let claimId;

describe('FindIt AI End-to-End API Integration Tests', () => {
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.ALLOW_MEMORY_DB_FALLBACK = 'true';
    process.env.MONGODB_URI = 'mongodb://127.0.0.1:27099/findit-nonexistent-for-test';
    await connectDB();
    app = createApp();
  }, 60000);

  afterAll(async () => {
    await disconnectDB();
  });

  it('registers students, logs in, rejects invalid credentials, and enforces protected routes', async () => {
    const unauthRes = await request(app).get('/api/auth/me');
    expect(unauthRes.status).toBe(401);

    const regA = await request(app).post('/api/auth/register').send({
      name: 'Student One',
      email: 'student1@campus.edu',
      studentId: 'STU1001',
      password: 'Password123!',
      department: 'Computer Science',
      year: '3rd Year',
    });
    expect(regA.status).toBe(201);
    expect(regA.body.token).toBeTruthy();
    studentAToken = regA.body.token;

    const regB = await request(app).post('/api/auth/register').send({
      name: 'Student Two',
      email: 'student2@campus.edu',
      studentId: 'STU1002',
      password: 'Password123!',
      department: 'Mechanical Engineering',
      year: '2nd Year',
    });
    expect(regB.status).toBe(201);
    studentBToken = regB.body.token;

    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'student1@campus.edu',
      password: 'WrongPassword',
    });
    expect(badLogin.status).toBe(401);

    const goodLogin = await request(app).post('/api/auth/login').send({
      email: 'student1@campus.edu',
      password: 'Password123!',
    });
    expect(goodLogin.status).toBe(200);
    expect(goodLogin.body.user.email).toBe('student1@campus.edu');

    // Create admin directly in DB & test RBAC
    await User.create({
      name: 'Admin User',
      email: 'admin.test@campus.edu',
      studentId: 'ADM900',
      password: 'AdminPassword123!',
      department: 'Campus Security',
      year: 'Staff',
      role: 'admin',
    });

    const studentAdminAttempt = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${studentAToken}`);
    expect(studentAdminAttempt.status).toBe(403);

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin.test@campus.edu',
      password: 'AdminPassword123!',
    });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.token;
  });

  it('validates missing fields and invalid file MIME types on item reporting', async () => {
    const missingFields = await request(app)
      .post('/api/lost')
      .set('Authorization', `Bearer ${studentAToken}`)
      .field('itemName', 'Laptop');
    expect(missingFields.status).toBe(400);

    const invalidMime = await request(app)
      .post('/api/lost')
      .set('Authorization', `Bearer ${studentAToken}`)
      .field('itemName', 'Test Item')
      .field('category', 'Wallet')
      .field('description', 'Leather wallet')
      .field('colour', 'Brown')
      .field('lastSeenLocation', 'Central Library')
      .field('lostAt', new Date().toISOString())
      .attach('image', Buffer.from('not an image'), {
        filename: 'test.txt',
        contentType: 'text/plain',
      });
    expect(invalidMime.status).toBe(400);
  });

  it('runs complete Lost -> Found -> Multi-Agent Match -> Notification -> Verification -> Recovery workflow while protecting privacy', async () => {
    const pngBuffer = Buffer.from(SAMPLE_PNG_BASE64, 'base64');
    const now = Date.now();

    // Step 1: Student A reports lost backpack with image & private fact
    const lostRes = await request(app)
      .post('/api/lost')
      .set('Authorization', `Bearer ${studentAToken}`)
      .field('itemName', 'Black Lenovo Backpack')
      .field('category', 'Bag & Backpack')
      .field('description', 'Black backpack with a small red keychain.')
      .field('colour', 'Black')
      .field('brand', 'Lenovo')
      .field('lastSeenLocation', 'Central Library')
      .field('lostAt', new Date(now - 3 * 3600 * 1000).toISOString())
      .field('privateVerificationFacts', 'Contains blue Algorithms notebook and silver USB hub')
      .attach('image', pngBuffer, {
        filename: 'backpack.png',
        contentType: 'image/png',
      });

    expect(lostRes.status).toBe(201);
    expect(lostRes.body.item.imageUrl).toContain('/api/uploads/');
    lostId = lostRes.body.item._id;

    // Step 2: Student B reports found backpack with image & private characteristics
    const foundRes = await request(app)
      .post('/api/found')
      .set('Authorization', `Bearer ${studentBToken}`)
      .field('category', 'Bag & Backpack')
      .field('description', 'Dark black college bag with a red accessory attached. Serial 99887766.')
      .field('colour', 'Black')
      .field('brand', 'Lenovo')
      .field('foundLocation', 'Engineering Block A')
      .field('foundAt', new Date(now - 1 * 3600 * 1000).toISOString())
      .field('privateCharacteristics', 'Blue Algorithms notebook and silver USB hub inside')
      .attach('image', pngBuffer, {
        filename: 'found-bag.png',
        contentType: 'image/png',
      });

    expect(foundRes.status).toBe(201);
    expect(foundRes.body.matchesFound).toBeGreaterThanOrEqual(1);
    foundId = foundRes.body.item._id;
    matchId = foundRes.body.matches[0]._id;

    // Verify SHA-256 image cache stored only 1 entry for identical image buffer
    const cacheCount = await ImageAnalysisCache.countDocuments();
    expect(cacheCount).toBe(1);

    // Privacy check: Student A fetching public found item MUST NOT see privateCharacteristics and ID numbers are masked
    const publicFoundRes = await request(app)
      .get(`/api/found/${foundId}`)
      .set('Authorization', `Bearer ${studentAToken}`);
    expect(publicFoundRes.status).toBe(200);
    expect(publicFoundRes.body.item.privateCharacteristics).toBeUndefined();
    expect(publicFoundRes.body.item.description).not.toContain('99887766');

    // Notifications check: Student A received match notification
    const notifRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${studentAToken}`);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.unreadCount).toBeGreaterThanOrEqual(1);

    const firstNotifId = notifRes.body.notifications[0]._id;
    const readRes = await request(app)
      .patch(`/api/notifications/${firstNotifId}/read`)
      .set('Authorization', `Bearer ${studentAToken}`);
    expect(readRes.status).toBe(200);
    expect(readRes.body.notification.isRead).toBe(true);

    // Step 10: Student A initiates claim
    const claimRes = await request(app)
      .post('/api/claims')
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({ matchId });
    expect(claimRes.status).toBe(201);
    claimId = claimRes.body.claim._id;
    // Expected hints must NEVER be exposed to student claimant
    for (const q of claimRes.body.claim.verificationQuestions) {
      expect(q.expectedHint).toBeUndefined();
    }

    // Wrong answer first -> failed attempt
    const wrongVerify = await request(app)
      .post(`/api/claims/${claimId}/verify`)
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({
        answers: claimRes.body.claim.verificationQuestions.map((q) => ({
          questionId: q.questionId,
          answer: 'Yellow umbrella inside',
        })),
      });
    expect(wrongVerify.status).toBe(200);
    expect(wrongVerify.body.claim.verificationResults.verdict).toBe('failed');
    expect(wrongVerify.body.claim.attemptCount).toBe(1);

    // Correct answer -> approved_pending_handover
    const rightVerify = await request(app)
      .post(`/api/claims/${claimId}/verify`)
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({
        answers: claimRes.body.claim.verificationQuestions.map((q) => ({
          questionId: q.questionId,
          answer: 'Blue Algorithms notebook and silver USB hub inside',
        })),
      });
    expect(rightVerify.status).toBe(200);
    expect(rightVerify.body.claim.status).toBe('approved_pending_handover');
    expect(rightVerify.body.claim.handoverCode).toBeTruthy();

    // Step 13: Confirm handover recovery
    const recoverRes = await request(app)
      .post(`/api/claims/${claimId}/recover`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ adminNotes: 'Verified ID at Campus Security Desk' });
    expect(recoverRes.status).toBe(200);
    expect(recoverRes.body.claim.status).toBe('recovered');

    // Admin dashboard & agent logs monitoring check
    const adminDash = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminDash.status).toBe(200);
    expect(adminDash.body.stats.successfulRecoveries).toBe(1);
    expect(adminDash.body.recentLogs.length).toBeGreaterThan(0);
  });

  it('rate-limits / escalates repeated failed verification attempts after 3 failures', async () => {
    const now = Date.now();
    const lost2 = await request(app)
      .post('/api/lost')
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({
        itemName: 'Silver Watch',
        category: 'Watch',
        description: 'Silver analog wristwatch',
        colour: 'Silver',
        lastSeenLocation: 'Science & Innovation Hub',
        lostAt: new Date(now - 2 * 3600 * 1000).toISOString(),
        privateVerificationFacts: 'Engraved initials R.K. on back case',
      });
    expect(lost2.status).toBe(201);

    const found2 = await request(app)
      .post('/api/found')
      .set('Authorization', `Bearer ${studentBToken}`)
      .send({
        category: 'Watch',
        description: 'Silver analog watch found outside lecture hall',
        colour: 'Silver',
        foundLocation: 'Science & Innovation Hub',
        foundAt: new Date(now - 1 * 3600 * 1000).toISOString(),
        privateCharacteristics: 'Back case engraved with R.K.',
      });
    expect(found2.status).toBe(201);

    const secondMatchId = found2.body.matches[0]._id;
    const claim2 = await request(app)
      .post('/api/claims')
      .set('Authorization', `Bearer ${studentAToken}`)
      .send({ matchId: secondMatchId });
    expect(claim2.status).toBe(201);

    const cId = claim2.body.claim._id;
    const wrongPayload = {
      answers: claim2.body.claim.verificationQuestions.map((q) => ({
        questionId: q.questionId,
        answer: 'Nothing special on the back',
      })),
    };

    for (let i = 0; i < 3; i++) {
      await request(app)
        .post(`/api/claims/${cId}/verify`)
        .set('Authorization', `Bearer ${studentAToken}`)
        .send(wrongPayload);
    }

    const fourth = await request(app)
      .post(`/api/claims/${cId}/verify`)
      .set('Authorization', `Bearer ${studentAToken}`)
      .send(wrongPayload);
    expect(fourth.status).toBe(429);
    expect(fourth.body.claim.status).toBe('pending_review');
  });
});
