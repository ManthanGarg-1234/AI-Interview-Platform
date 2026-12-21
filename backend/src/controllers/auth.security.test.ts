jest.mock('../models/User.model', () => ({
  findOne: jest.fn(),
  create: jest.fn(),
}));
jest.mock('../models/Resume.model', () => ({
  create: jest.fn(),
  countDocuments: jest.fn(),
}));
jest.mock('../config/cloudinary', () => ({
  isCloudinaryConfigured: jest.fn(() => false),
  uploader: { upload_stream: jest.fn(), destroy: jest.fn() },
}));
jest.mock('../config/groq', () => ({
  isConfigured: jest.fn(() => true),
  chat: { completions: { create: jest.fn() } },
}));

const User = require('../models/User.model');
const groq = require('../config/groq');
const { isCloudinaryConfigured } = require('../config/cloudinary');
const { register, login } = require('./auth.controller');
const { uploadResume } = require('./resume.controller');
const { runChatCompletion, getAiMetrics, resetAiMetrics } = require('../services/aiClient');

describe('Auth hardening, upload validation, and AI provider resilience', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetAiMetrics();
    process.env.JWT_SECRET = 'test-jwt-secret';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
  });

  test('public registration always assigns candidate role even for reserved admin emails', async () => {
    User.findOne.mockResolvedValue(null);
    User.create.mockImplementation(async (doc: Record<string, unknown>) => ({ _id: 'u1', ...doc }));
    const req = { body: { name: 'Tester', email: 'aftab@admin.com', password: 'Password1' } };
    const res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
      cookie: jest.fn(),
    };

    await register(req, res, jest.fn());

    expect(User.create).toHaveBeenCalledWith(expect.objectContaining({ role: 'candidate' }));
    expect(res.status).toHaveBeenCalledWith(201);
  });

  test('candidate login rejects admin accounts instead of issuing candidate tokens', async () => {
    const admin = {
      _id: 'admin-1',
      email: 'admin@example.com',
      role: 'super_admin',
      isActive: true,
      isBanned: false,
      deletedAt: null,
      comparePassword: jest.fn().mockResolvedValue(true),
    };
    User.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue(admin),
    });

    const next = jest.fn();

    await login(
      { body: { email: admin.email, password: 'Password1!' } },
      {},
      next,
    );

    expect(next).toHaveBeenCalledWith(expect.objectContaining({
      statusCode: 403,
      message: expect.stringMatching(/admin portal/i),
    }));
  });

  test('candidate login restores an account during the 30-day deletion recovery window', async () => {
    const candidate = {
      _id: 'candidate-1',
      email: 'candidate@example.com',
      role: 'candidate',
      isActive: false,
      isBanned: false,
      deletedAt: null,
      accountDeletionRequestedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      refreshTokens: [],
      comparePassword: jest.fn().mockResolvedValue(true),
      save: jest.fn().mockResolvedValue(undefined),
    };
    User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(candidate) });
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn(), cookie: jest.fn() };

    await login({ body: { email: candidate.email, password: 'Password1!' } }, res, jest.fn());

    expect(candidate.accountDeletionRequestedAt).toBeNull();
    expect(candidate.isActive).toBe(true);
    expect(candidate.save).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
  });

  test('uploadResume rejects files whose magic bytes do not match PDF', async () => {
    const req = {
      file: {
        originalname: 'fake.pdf',
        size: 128,
        mimetype: 'application/pdf',
        buffer: Buffer.from('not-a-real-pdf-header'),
      },
      user: { _id: 'user-1' },
    };
    const next = jest.fn();

    await uploadResume(req, {}, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400 }));
  });

  test('uploadResume returns 503 when Cloudinary is not configured', async () => {
    isCloudinaryConfigured.mockReturnValue(false);
    const req = {
      file: {
        originalname: 'resume.pdf',
        size: 128,
        mimetype: 'application/pdf',
        buffer: Buffer.from('%PDF-1.4 sample content'),
      },
      user: { _id: 'user-1' },
    };
    const next = jest.fn();

    await uploadResume(req, {}, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 503 }));
  });

  test('runChatCompletion retries transient 503 errors and tracks usage metrics', async () => {
    const transient = Object.assign(new Error('upstream busy'), { status: 503 });
    groq.chat.completions.create
      .mockRejectedValueOnce(transient)
      .mockResolvedValueOnce({
        choices: [{ message: { content: '{"ok":true}' } }],
        usage: { prompt_tokens: 100, completion_tokens: 40, total_tokens: 140 },
      });

    const result = await runChatCompletion({ messages: [{ role: 'user', content: 'hi' }] }, { operation: 'test_op', attempts: 2 });
    expect(result.choices[0].message.content).toBe('{"ok":true}');

    const stats = getAiMetrics();
    expect(stats.requests).toBe(1);
    expect(stats.successes).toBe(1);
    expect(stats.retries).toBe(1);
    expect(stats.tokens.total).toBe(140);
  });
});
