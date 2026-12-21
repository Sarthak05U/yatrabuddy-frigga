process.env.NODE_ENV = 'test';

const { describe, test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const request = require('supertest');
const { AppError } = require('../src/middleware/errorMiddleware');

// Stub aiService.generateItinerary in require.cache before tripService destructures it
const aiServicePath = require.resolve('../src/services/aiService');
const actualAiService = require(aiServicePath);
let mockGenerateItinerary = async () => {
  throw new Error('mockGenerateItinerary was called without a stub');
};

require.cache[aiServicePath].exports = {
  ...actualAiService,
  generateItinerary: (...args) => mockGenerateItinerary(...args),
};

const app = require('../src/app');

const TEST_MONGO_URI =
  process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/yatrabuddy_test';

describe('YatraBuddy API Integration', () => {
  let tokenA;
  let tokenB;

  before(
    async () => {
      await mongoose.connect(TEST_MONGO_URI, { serverSelectionTimeoutMS: 5000 });
      if (!mongoose.connection.name.endsWith('_test')) {
        await mongoose.disconnect();
        throw new Error(`Refusing to drop non-test database: ${mongoose.connection.name}`);
      }
      await mongoose.connection.dropDatabase();

      const regA = await request(app).post('/api/auth/register').send({
        name: 'Alice Tester',
        email: 'alice@test.local',
        password: 'Password123',
      });
      assert.equal(regA.status, 201);
      assert.equal(regA.body.user.passwordHash, undefined);
      tokenA = regA.body.token;

      const regB = await request(app).post('/api/auth/register').send({
        name: 'Bob Tester',
        email: 'bob@test.local',
        password: 'Password123',
      });
      assert.equal(regB.status, 201);
      tokenB = regB.body.token;
    },
    { timeout: 15000 }
  );

  beforeEach(() => {
    mockGenerateItinerary = async () => {
      throw new Error('mockGenerateItinerary was called without a stub');
    };
  });

  after(
    async () => {
      if (mongoose.connection.readyState === 1 && mongoose.connection.name.endsWith('_test')) {
        await mongoose.connection.dropDatabase();
      }
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
    },
    { timeout: 15000 }
  );

  test('auth guards block unauthenticated and invalid-token requests', async () => {
    const noToken = await request(app).get('/api/trips');
    assert.equal(noToken.status, 401);
    assert.equal(noToken.body.error.code, 'UNAUTHORIZED');

    const badToken = await request(app)
      .get('/api/trips')
      .set('Authorization', 'Bearer not-a-real-jwt');
    assert.equal(badToken.status, 401);
    assert.equal(badToken.body.error.code, 'INVALID_TOKEN');
  });

  test('rejects duplicate registration and wrong login credentials', async () => {
    const dup = await request(app).post('/api/auth/register').send({
      name: 'Alice Duplicate',
      email: 'alice@test.local',
      password: 'Password123',
    });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.error.code, 'EMAIL_EXISTS');

    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'alice@test.local',
      password: 'WrongPassword',
    });
    assert.equal(badLogin.status, 401);
    assert.equal(badLogin.body.error.code, 'INVALID_CREDENTIALS');
  });

  test('validates request payloads and ObjectId params with 400', async () => {
    const badDates = await request(app)
      .post('/api/trips')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Bad Dates',
        destination: 'Goa',
        startDate: '2027-02-10',
        endDate: '2027-02-05',
        budgetINR: 5000,
      });
    assert.equal(badDates.status, 400);
    assert.equal(badDates.body.error.code, 'VALIDATION_ERROR');

    const negCost = await request(app)
      .post('/api/trips')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Negative Cost',
        destination: 'Pune',
        startDate: '2027-02-10',
        endDate: '2027-02-11',
        budgetINR: 3000,
        days: [{ dayNumber: 1, activities: [{ title: 'Hack', estimatedCostINR: -100 }] }],
      });
    assert.equal(negCost.status, 400);
    assert.equal(negCost.body.error.code, 'VALIDATION_ERROR');

    const badId = await request(app)
      .get('/api/trips/not-an-object-id')
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(badId.status, 400);
    assert.equal(badId.body.error.code, 'VALIDATION_ERROR');
  });

  test('enforces CRUD, server-side cost calculation, mass-assignment protection, and ownership', async () => {
    const createRes = await request(app)
      .post('/api/trips')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'Hampi Escape',
        destination: 'Hampi',
        startDate: '2026-12-26',
        endDate: '2026-12-27',
        budgetINR: 5000,
        tags: ['Heritage', ' ', 'HERITAGE'],
        days: [
          {
            dayNumber: 1,
            summary: 'Temples',
            activities: [
              { title: 'Virupaksha', mode: 'walk', estimatedCostINR: 300 },
              { title: 'Vittala', mode: 'road', estimatedCostINR: 1500 },
            ],
          },
        ],
      });

    assert.equal(createRes.status, 201);
    const tripId = createRes.body.trip._id;
    assert.equal(createRes.body.trip.totalEstimatedCostINR, 1800);
    assert.deepEqual(createRes.body.trip.tags, ['heritage']);
    assert.equal(createRes.body.trip.generationSource, 'manual');

    // Cross-user ownership enforcement
    const forbiddenGet = await request(app)
      .get(`/api/trips/${tripId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(forbiddenGet.status, 403);
    assert.equal(forbiddenGet.body.error.code, 'FORBIDDEN');

    const forbiddenDelete = await request(app)
      .delete(`/api/trips/${tripId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    assert.equal(forbiddenDelete.status, 403);

    // Nonexistent ObjectId
    const missing = await request(app)
      .get('/api/trips/000000000000000000000000')
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(missing.status, 404);

    // Empty PATCH rejected
    const emptyPatch = await request(app)
      .patch(`/api/trips/${tripId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({});
    assert.equal(emptyPatch.status, 400);

    // Cross-field date check against saved startDate via Trip.js pre('validate')
    const invalidEndDate = await request(app)
      .patch(`/api/trips/${tripId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ endDate: '2026-12-20' });
    assert.equal(invalidEndDate.status, 400);
    assert.equal(invalidEndDate.body.error.code, 'VALIDATION_ERROR');

    // PATCH recomputes total and ignores client-supplied totalEstimatedCostINR & generationSource
    const patchRes = await request(app)
      .patch(`/api/trips/${tripId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        totalEstimatedCostINR: 1,
        generationSource: 'ai',
        days: [
          {
            dayNumber: 1,
            activities: [
              { title: 'Virupaksha', mode: 'walk', estimatedCostINR: 400 },
              { title: 'Stay', mode: 'other', estimatedCostINR: 5200 },
            ],
          },
        ],
      });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.trip.totalEstimatedCostINR, 5600);
    assert.equal(patchRes.body.trip.generationSource, 'manual');

    // Delete & verify 404
    const delRes = await request(app)
      .delete(`/api/trips/${tripId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(delRes.status, 200);

    const afterDel = await request(app)
      .get(`/api/trips/${tripId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    assert.equal(afterDel.status, 404);
  });

  test('POST /api/trips/generate saves validated AI trip and maps invalid JSON errors cleanly', async () => {
    mockGenerateItinerary = async () => ({
      days: [
        {
          dayNumber: 1,
          summary: 'Munnar Tea Gardens',
          activities: [
            {
              timeSlot: '09:00 AM',
              title: 'Tea Museum',
              location: 'Munnar',
              mode: 'road',
              estimatedCostINR: 500,
              notes: '',
            },
          ],
        },
        {
          dayNumber: 2,
          summary: 'Eravikulam Park',
          activities: [
            {
              timeSlot: '08:00 AM',
              title: 'National Park Safari',
              location: 'Rajamalai',
              mode: 'transit',
              estimatedCostINR: 1200,
              notes: '',
            },
          ],
        },
      ],
    });

    const okRes = await request(app)
      .post('/api/trips/generate')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        destination: 'Munnar',
        startDate: '2027-01-10',
        endDate: '2027-01-11',
        budgetINR: 8000,
        tags: ['nature'],
      });

    assert.equal(okRes.status, 201);
    assert.equal(okRes.body.trip.generationSource, 'ai');
    assert.equal(okRes.body.trip.days.length, 2);
    assert.equal(okRes.body.trip.totalEstimatedCostINR, 1700);

    mockGenerateItinerary = async () => {
      throw new AppError(
        502,
        'AI_INVALID_RESPONSE',
        'AI returned malformed JSON. Please retry or create a manual trip.'
      );
    };

    const badAiRes = await request(app)
      .post('/api/trips/generate')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        destination: 'Spiti',
        startDate: '2027-05-01',
        endDate: '2027-05-03',
        budgetINR: 20000,
        tags: ['trekking'],
      });

    assert.equal(badAiRes.status, 502);
    assert.equal(badAiRes.body.error.code, 'AI_INVALID_RESPONSE');
    assert.equal(badAiRes.body.error.stack, undefined);
  });
});