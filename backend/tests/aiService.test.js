const env = require('../src/config/env');
const { generateItinerary, parseAndValidateItinerary } = require('../src/services/aiService');

const baseInput = {
  destination: 'Hampi',
  daysCount: 1,
  budgetINR: 4000,
  tags: ['heritage'],
};

const validPayload = {
  days: [
    {
      dayNumber: 1,
      summary: 'Old Hampi Ruins',
      activities: [
        {
          timeSlot: '09:00 AM',
          title: 'Virupaksha Temple',
          location: 'Hampi Bazaar',
          mode: 'walk',
          estimatedCostINR: 200,
          notes: 'Start early',
        },
      ],
    },
  ],
};

describe('aiService', () => {
  const originalKey = env.geminiApiKey;
  let slowTimer;

  afterEach(() => {
    env.geminiApiKey = originalKey;
    if (slowTimer) {
      clearTimeout(slowTimer);
      slowTimer = undefined;
    }
  });

  test('parses and validates well-formed itinerary JSON', async () => {
    const result = await generateItinerary(baseInput, {
      generateRaw: async () => JSON.stringify(validPayload),
    });

    expect(result.days).toHaveLength(1);
    expect(result.days[0].activities[0].mode).toBe('walk');
  });

  test('strips markdown code fences before parsing JSON', () => {
    const wrapped = `\`\`\`json\n${JSON.stringify(validPayload)}\n\`\`\``;
    const result = parseAndValidateItinerary(wrapped);

    expect(result.days[0].summary).toBe('Old Hampi Ruins');
  });

  test('throws 502 AI_INVALID_RESPONSE on malformed LLM JSON', async () => {
    await expect(
      generateItinerary(baseInput, {
        generateRaw: async () => '{ "days": [broken json',
      })
    ).rejects.toMatchObject({
      statusCode: 502,
      code: 'AI_INVALID_RESPONSE',
    });
  });

  test('throws 502 AI_INVALID_RESPONSE on empty response', async () => {
    await expect(
      generateItinerary(baseInput, {
        generateRaw: async () => '   ',
      })
    ).rejects.toMatchObject({
      statusCode: 502,
      code: 'AI_INVALID_RESPONSE',
    });
  });

  test('throws 502 AI_INVALID_RESPONSE with details when JSON fails Zod schema', async () => {
    const invalidShape = {
      days: [
        {
          dayNumber: 1,
          activities: [
            { title: 'Hoverbike Tour', mode: 'teleport', estimatedCostINR: -50 },
          ],
        },
      ],
    };

    try {
      await generateItinerary(baseInput, {
        generateRaw: async () => JSON.stringify(invalidShape),
      });
      throw new Error('Expected generateItinerary to reject');
    } catch (err) {
      expect(err.statusCode).toBe(502);
      expect(err.code).toBe('AI_INVALID_RESPONSE');
      expect(Array.isArray(err.details)).toBe(true);
      expect(err.details.length).toBeGreaterThanOrEqual(1);
    }
  });

  test('maps 429 quota errors to AI_RATE_LIMITED', async () => {
    await expect(
      generateItinerary(baseInput, {
        generateRaw: async () => {
          const err = new Error('RESOURCE_EXHAUSTED: quota exceeded');
          err.status = 429;
          throw err;
        },
      })
    ).rejects.toMatchObject({
      statusCode: 429,
      code: 'AI_RATE_LIMITED',
    });
  });

  test('maps 503 overload errors to AI_UNAVAILABLE', async () => {
    await expect(
      generateItinerary(baseInput, {
        generateRaw: async () => {
          const err = new Error('This model is currently experiencing high demand');
          err.status = 503;
          throw err;
        },
      })
    ).rejects.toMatchObject({
      statusCode: 503,
      code: 'AI_UNAVAILABLE',
    });
  });

  test('maps slow responses to 502 AI_TIMEOUT', async () => {
    await expect(
      generateItinerary(baseInput, {
        timeoutMs: 25,
        generateRaw: () =>
          new Promise((resolve) => {
            slowTimer = setTimeout(() => resolve(JSON.stringify(validPayload)), 200);
          }),
      })
    ).rejects.toMatchObject({
      statusCode: 502,
      code: 'AI_TIMEOUT',
    });
  });

  test('throws 503 AI_NOT_CONFIGURED when GEMINI_API_KEY is missing', async () => {
    env.geminiApiKey = '';

    await expect(generateItinerary(baseInput)).rejects.toMatchObject({
      statusCode: 503,
      code: 'AI_NOT_CONFIGURED',
    });
  });
});