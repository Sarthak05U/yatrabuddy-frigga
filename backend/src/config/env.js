require('dotenv').config();

const requiredVars = ['MONGO_URI', 'JWT_SECRET'];

for (const key of requiredVars) {
  if (!process.env[key] && process.env.NODE_ENV !== 'test') {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

if (!process.env.GEMINI_API_KEY && process.env.NODE_ENV !== 'test') {
  console.warn('[WARN] GEMINI_API_KEY is not set. AI itinerary generation will return 503; manual trips remain available.');
}

module.exports = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/yatrabuddy',
  jwtSecret: process.env.JWT_SECRET || 'test_jwt_secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
};