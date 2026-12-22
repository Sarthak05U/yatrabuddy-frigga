const { GoogleGenAI } = require('@google/genai');
const env = require('../config/env');
const { AppError } = require('../middleware/errorMiddleware');
const { aiItinerarySchema } = require('../schemas/tripSchemas');

const AI_TIMEOUT_MS = 25000;
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const SECONDARY_FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.8-flash';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildItineraryPrompt({ destination, daysCount, budgetINR, tags = [] }) {
  const tagsLine = tags.length > 0 ? tags.join(', ') : 'general sightseeing, local food';

  return `Plan a practical ${daysCount}-day trip itinerary in India for destination: "${destination}".
Target total budget: INR ${budgetINR}.
Travel preferences/tags: ${tagsLine}.

Return strictly valid JSON with NO markdown and NO extra commentary, matching this exact shape:
{
  "days": [
    {
      "dayNumber": 1,
      "summary": "Short day theme",
      "activities": [
        {
          "timeSlot": "09:00 AM",
          "title": "Specific place or activity",
          "location": "Area or landmark",
          "mode": "rail | road | walk | transit | other",
          "estimatedCostINR": 500,
          "notes": "Brief practical tip"
        }
      ]
    }
  ]
}

Rules:
- Include exactly ${daysCount} days numbered 1 through ${daysCount}.
- Include 3 to 5 realistic activities per day.
- Use only one allowed mode value: "rail", "road", "walk", "transit", or "other". Do NOT use "flight", "train", "bus", "car", "auto", "cab", or "ferry" (map trains to "rail"; cars/cabs/autos to "road"; flights/buses/ferries/metro to "transit").
- Keep estimatedCostINR non-negative integers in INR and keep the overall trip reasonably close to INR ${budgetINR}.`;
}

function stripCodeFences(rawText) {
  return rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
}

const ALLOWED_MODES = new Set(['rail', 'road', 'walk', 'transit', 'other']);

const MODE_SYNONYMS = {
  // rail
  train: 'rail',
  trains: 'rail',
  railway: 'rail',
  railroad: 'rail',
  express: 'rail',
  // road
  car: 'road',
  cab: 'road',
  taxi: 'road',
  auto: 'road',
  autorickshaw: 'road',
  rickshaw: 'road',
  drive: 'road',
  driving: 'road',
  bike: 'road',
  scooter: 'road',
  motorcycle: 'road',
  // walk
  walking: 'walk',
  foot: 'walk',
  'on foot': 'walk',
  stroll: 'walk',
  hike: 'walk',
  trek: 'walk',
  // transit
  flight: 'transit',
  fly: 'transit',
  air: 'transit',
  airplane: 'transit',
  plane: 'transit',
  bus: 'transit',
  buses: 'transit',
  metro: 'transit',
  subway: 'transit',
  tram: 'transit',
  ferry: 'transit',
  boat: 'transit',
  ship: 'transit',
  shuttle: 'transit',
  'public transport': 'transit',
  'public transit': 'transit',
  // other
  stay: 'other',
  rest: 'other',
  none: 'other',
  local: 'other',
};

function normalizeItineraryModes(parsed) {
  if (!parsed || !Array.isArray(parsed.days)) return parsed;

  return {
    ...parsed,
    days: parsed.days.map((day) => {
      if (!day || !Array.isArray(day.activities)) return day;
      return {
        ...day,
        activities: day.activities.map((act) => {
          if (!act || typeof act.mode !== 'string') return act;
          const cleaned = act.mode.trim().toLowerCase();
          if (ALLOWED_MODES.has(cleaned)) {
            return { ...act, mode: cleaned };
          }
          if (MODE_SYNONYMS[cleaned]) {
            return { ...act, mode: MODE_SYNONYMS[cleaned] };
          }
          return act;
        }),
      };
    }),
  };
}

function parseAndValidateItinerary(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new AppError(502, 'AI_INVALID_RESPONSE', 'AI returned an empty itinerary response. Please retry or create a manual trip.');
  }

  let parsed;
  try {
    parsed = JSON.parse(stripCodeFences(rawText));
  } catch {
    throw new AppError(502, 'AI_INVALID_RESPONSE', 'AI returned malformed JSON. Please retry or create a manual trip.');
  }

  const normalized = normalizeItineraryModes(parsed);
  const validation = aiItinerarySchema.safeParse(normalized);
  if (!validation.success) {
    const details = validation.error.issues.map((issue) => ({
      field: issue.path.join('.') || 'days',
      message: issue.message,
    }));
    throw new AppError(
      502,
      'AI_INVALID_RESPONSE',
      'AI itinerary did not match the expected structure. Please retry or create a manual trip.',
      details
    );
  }

  return validation.data;
}

function withTimeout(promise, ms) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error('AI request timed out');
      err.code = 'AI_TIMEOUT';
      reject(err);
    }, ms);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

function isModelUnavailable(err) {
  const status = err?.status || err?.statusCode;
  const msg = String(err?.message || '').toLowerCase();
  return status === 503 || msg.includes('unavailable') || msg.includes('high demand');
}

function isModelDeprecatedOrNotFound(err) {
  const status = err?.status || err?.statusCode;
  const msg = String(err?.message || '').toLowerCase();
  return (
    status === 404 ||
    msg.includes('not_found') ||
    msg.includes('no longer available') ||
    msg.includes('deprecated')
  );
}

function shouldFallbackModel(err) {
  return isModelUnavailable(err) || isModelDeprecatedOrNotFound(err);
}

function mapGeminiError(err, model = env.geminiModel) {
  if (err instanceof AppError) return err;

  const status = err?.status || err?.statusCode;
  const msg = String(err?.message || '').toLowerCase();

  if (env.nodeEnv !== 'test') {
    console.error('[AI RAW ERROR]', {
      model,
      name: err?.name,
      status,
      code: err?.code,
      message: err?.message,
    });
  }

  if (err?.code === 'AI_TIMEOUT' || err?.name === 'AbortError' || msg.includes('timeout')) {
    return new AppError(502, 'AI_TIMEOUT', 'AI itinerary request timed out. Please retry or create a manual trip.');
  }

  if (status === 429 || msg.includes('429') || msg.includes('resource_exhausted') || msg.includes('quota') || msg.includes('rate limit')) {
    return new AppError(429, 'AI_RATE_LIMITED', 'AI quota or rate limit reached. Please retry shortly or create a manual trip.');
  }

  if (isModelUnavailable(err)) {
    return new AppError(503, 'AI_UNAVAILABLE', 'AI model is temporarily experiencing high demand. Please retry shortly or create a manual trip.');
  }

  return new AppError(502, 'AI_SERVICE_ERROR', 'Unable to generate an itinerary right now. Please retry or create a manual trip.');
}

async function generateItinerary({ destination, daysCount, budgetINR, tags = [] }, options = {}) {
  if (!options.generateRaw && !env.geminiApiKey) {
    throw new AppError(
      503,
      'AI_NOT_CONFIGURED',
      'AI itinerary generation is not configured on this server. You can still create a manual trip.'
    );
  }

  const prompt = buildItineraryPrompt({ destination, daysCount, budgetINR, tags });
  const timeoutMs = options.timeoutMs || AI_TIMEOUT_MS;
  let activeModel = env.geminiModel || FALLBACK_MODEL;

  try {
    let rawText;

    if (typeof options.generateRaw === 'function') {
      activeModel = 'custom-mock';
      rawText = await withTimeout(options.generateRaw(prompt), timeoutMs);
    } else {
      const candidateModels = [
        ...new Set([activeModel, FALLBACK_MODEL, SECONDARY_FALLBACK_MODEL].filter(Boolean)),
      ];
      const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
      let gotResponse = false;

      for (let i = 0; i < candidateModels.length; i += 1) {
        const model = candidateModels[i];
        activeModel = model;
        const hasNextModel = i < candidateModels.length - 1;
        const maxAttempts = 2; // 1 initial try + 1 quick retry on 503

        for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
          try {
            const startedAt = Date.now();
            const config = {
              responseMimeType: 'application/json',
              ...(model.startsWith('gemini-3.8-flash')
                ? { thinkingConfig: { thinkingLevel: 'LOW' } }
                : {}),
            };

            const response = await withTimeout(
              ai.models.generateContent({
                model,
                contents: prompt,
                config,
              }),
              timeoutMs
            );

            if (env.nodeEnv !== 'test') {
              console.log(`[AI] ${model} responded in ${Date.now() - startedAt}ms (attempt ${attempt})`);
            }

            rawText = response?.text;
            gotResponse = true;
            break;
          } catch (err) {
            if (attempt < maxAttempts && isModelUnavailable(err)) {
              if (env.nodeEnv !== 'test') {
                console.warn(`[AI] ${model} returned 503 on attempt ${attempt}; retrying in 1.5s`);
              }
              await sleep(1500);
              continue;
            }

            if (hasNextModel && shouldFallbackModel(err)) {
              if (env.nodeEnv !== 'test') {
                console.warn(
                  `[AI] ${model} failed (${err?.status || err?.statusCode || 'error'}); falling back to ${candidateModels[i + 1]}`
                );
              }
              break;
            }

            throw err;
          }
        }

        if (gotResponse) {
          break;
        }
      }
    }

    return parseAndValidateItinerary(rawText);
  } catch (err) {
    throw mapGeminiError(err, activeModel);
  }
}

module.exports = {
  generateItinerary,
  parseAndValidateItinerary,
  buildItineraryPrompt,
};