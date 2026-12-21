const Groq = require('groq-sdk');
require('dotenv').config();

const createUnconfiguredClient = () => ({
  isConfigured: () => false,
  chat: {
    completions: {
      create: async () => {
        const err = Object.assign(
          new Error('Groq AI provider is not configured. Set GROQ_API_KEY to enable AI features.'),
          { status: 503, code: 'AI_NOT_CONFIGURED' },
        );
        throw err;
      },
    },
  },
});

let groq;
if (!process.env.GROQ_API_KEY) {
  if (process.env.NODE_ENV !== 'test') {
    console.warn('[GROQ] Warning: GROQ_API_KEY is missing from environment variables.');
  }
  groq = createUnconfiguredClient();
} else {
  groq = new Groq({
    apiKey: process.env.GROQ_API_KEY,
    timeout: Number(process.env.AI_TIMEOUT_MS) || 25000,
    maxRetries: 0,
  });
  groq.isConfigured = () => Boolean(process.env.GROQ_API_KEY);
}

module.exports = groq;
