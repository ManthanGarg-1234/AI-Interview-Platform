jest.mock('../models/SystemSetting.model', () => ({
  findOne: jest.fn(),
  create: jest.fn(),
}));
jest.mock('../config/db', () => ({
  isDBReady: jest.fn(),
}));
jest.mock('../config/redis', () => ({
  isReady: jest.fn(),
  isRedisEnabled: jest.fn(),
}));
jest.mock('../services/aiClient', () => ({
  getAiMetrics: jest.fn(),
}));
jest.mock('../services/audit.service', () => ({
  recordAuditEvent: jest.fn().mockResolvedValue(null),
}));

const SystemSetting = require('../models/SystemSetting.model');
const { decryptSecret, encryptSecret } = require('../utils/crypto.utils');
const { getSettings, saveSettings } = require('./adminSettings.controller');

const createResponse = () => ({
  status: jest.fn().mockReturnThis(),
  json: jest.fn(),
});

describe('adminSettings.controller secret handling', () => {
  const previousEncryptionKey = process.env.SETTINGS_ENCRYPTION_KEY;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.SETTINGS_ENCRYPTION_KEY = 'settings-test-key-32-characters-long';
  });

  afterAll(() => {
    process.env.SETTINGS_ENCRYPTION_KEY = previousEncryptionKey;
  });

  test('GET masks stored secrets and reports whether providers are configured', async () => {
    const settingsDoc = {
      _id: 'settings-1',
      security: {
        apiKeys: {
          groq: encryptSecret('gsk_live_groq_secret'),
          stripe: encryptSecret('sk_live_stripe_secret'),
        },
      },
      storage: {
        cloudinary: {
          cloudName: 'cloud',
          apiSecret: encryptSecret('cloudinary-api-secret'),
        },
        aws: {
          bucket: 'bucket',
          secretKey: encryptSecret('aws-secret-key'),
        },
      },
      toObject() {
        return {
          security: this.security,
          storage: this.storage,
        };
      },
    };
    SystemSetting.findOne.mockResolvedValue(settingsDoc);
    const res = createResponse();

    await getSettings({}, res);

    const response = res.json.mock.calls[0][0];
    expect(response.settings.security.apiKeys).toEqual({
      groqConfigured: true,
      stripeConfigured: true,
      groq: '••••cret',
      stripe: '••••cret',
    });
    expect(response.settings.storage.cloudinary.apiSecret).toBe('••••cret');
    expect(response.settings.storage.aws.secretKey).toBe('••••-key');
    expect(JSON.stringify(response)).not.toContain('gsk_live_groq_secret');
    expect(JSON.stringify(response)).not.toContain('sk_live_stripe_secret');
  });

  test('PATCH stores Groq and Stripe keys independently', async () => {
    const settingsDoc = {
      _id: 'settings-1',
      security: {
        apiKeys: {
          groq: '',
          stripe: '',
        },
      },
      save: jest.fn().mockResolvedValue(true),
      toObject() {
        return JSON.parse(JSON.stringify({
          security: this.security,
          storage: {},
        }));
      },
    };
    SystemSetting.findOne.mockResolvedValue(settingsDoc);
    const res = createResponse();
    const req = {
      body: {
        security: {
          apiKeys: {
            groq: 'gsk_new_groq_secret',
            stripe: 'sk_new_stripe_secret',
          },
        },
      },
      admin: { _id: 'admin-1', role: 'super_admin' },
    };

    await saveSettings(req, res);

    expect(decryptSecret(settingsDoc.security.apiKeys.groq)).toBe('gsk_new_groq_secret');
    expect(decryptSecret(settingsDoc.security.apiKeys.stripe)).toBe('sk_new_stripe_secret');
    expect(settingsDoc.security.apiKeys.groq).not.toBe(settingsDoc.security.apiKeys.stripe);
    expect(settingsDoc.save).toHaveBeenCalledTimes(1);
  });
});
