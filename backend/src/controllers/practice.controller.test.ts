jest.mock('../models/PracticeQuestion.model', () => ({ findOne: jest.fn() }));
jest.mock('../models/PracticeProgress.model', () => ({
  findOne: jest.fn(),
  findOneAndUpdate: jest.fn(),
  countDocuments: jest.fn(),
  find: jest.fn(),
}));
jest.mock('../models/SkillMastery.model', () => ({
  findOne: jest.fn(),
  findOneAndUpdate: jest.fn(),
  find: jest.fn(),
}));
jest.mock('../services/gamification.service', () => ({ awardActivity: jest.fn().mockResolvedValue({ xpEarned: 15 }) }));
jest.mock('../services/aiClient', () => ({
  runChatCompletion: jest.fn(),
  isGroqConfigured: jest.fn().mockReturnValue(false),
  DEFAULT_MODEL: 'llama-3.3-70b-versatile',
}));

const PracticeQuestion = require('../models/PracticeQuestion.model');
const PracticeProgress = require('../models/PracticeProgress.model');
const SkillMastery = require('../models/SkillMastery.model');
const { updateProgress, getQuestionHint, getDsaAnalytics, submitAnswer } = require('./practice.controller');

describe('practice.controller B06 DSA & adaptive learning', () => {
  beforeEach(() => jest.clearAllMocks());

  test('persists approachNotes, complexity notes, and updates SkillMastery', async () => {
    PracticeQuestion.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue({
        _id: '507f1f77bcf86cd799439011',
        mode: 'EXTERNAL',
        difficulty: 'Medium',
        category: 'dsa',
        sheet: 'Arrays',
      }),
    });
    PracticeProgress.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(null) });
    PracticeProgress.findOneAndUpdate.mockResolvedValue({ status: 'solved', timeComplexity: 'O(N)' });
    SkillMastery.findOne.mockReturnValue({ lean: jest.fn().mockResolvedValue({ masteryScore: 50 }) });
    SkillMastery.findOneAndUpdate.mockResolvedValue({});

    const req = {
      params: { id: '507f1f77bcf86cd799439011' },
      user: { _id: 'user-1' },
      body: { status: 'solved', approachNotes: 'Hash map single pass', timeComplexity: 'O(N)', spaceComplexity: 'O(N)' },
    };
    const res = { json: jest.fn(), status: jest.fn().mockReturnThis() };

    await updateProgress(req, res, jest.fn());

    expect(SkillMastery.findOneAndUpdate).toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
  });

  test('returns conceptual hint without code solution when AI is unconfigured', async () => {
    PracticeQuestion.findOne.mockReturnValue({
      select: jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          _id: '507f1f77bcf86cd799439011',
          title: 'Two Sum',
          sheet: 'Arrays',
          topic: 'Hashing',
          difficulty: 'Easy',
          tags: ['array'],
        }),
      }),
    });
    PracticeProgress.findOneAndUpdate.mockResolvedValue({});

    const req = { params: { id: '507f1f77bcf86cd799439011' }, user: { _id: 'user-1' } };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await getQuestionHint(req, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      success: true,
      hint: expect.objectContaining({ source: 'deterministic' }),
    }));
  });

  test('returns DSA analytics and weak topics', async () => {
    SkillMastery.find.mockReturnValue({
      sort: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue([{ domain: 'dsa', topic: 'Graphs', masteryScore: 40, mistakes: 2 }]) }),
    });
    PracticeProgress.countDocuments.mockResolvedValue(3);
    PracticeProgress.find.mockReturnValue({
      populate: jest.fn().mockReturnValue({ lean: jest.fn().mockResolvedValue([{ questionId: { category: 'dsa', difficulty: 'Easy' } }]) }),
    });

    const req = { user: { _id: 'user-1' } };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await getDsaAnalytics(req, res);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      analytics: expect.objectContaining({ dsaSolvedCount: 1, revisionNeededCount: 3 }),
    }));
  });

  test('checks legacy internal numeric questions even when their practice type is missing', async () => {
    const questionId = '507f1f77bcf86cd799439011';
    const question = {
      _id: questionId,
      mode: 'INTERNAL',
      practiceType: 'external_resource',
      answerKey: '18.3333',
      numericTolerance: 0.01,
      difficulty: 'Easy',
      options: [],
    };
    PracticeQuestion.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(question) });
    PracticeProgress.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(null) });
    PracticeProgress.findOneAndUpdate.mockResolvedValue({ status: 'solved' });

    const req = {
      params: { id: questionId },
      user: { _id: 'user-1' },
      body: { answer: '18.33' },
    };
    const res = { json: jest.fn() };

    await submitAnswer(req, res, jest.fn());

    expect(PracticeQuestion.findOne).toHaveBeenCalledWith({
      _id: questionId,
      active: true,
      mode: 'INTERNAL',
    });
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      success: true,
      data: expect.objectContaining({ correct: true }),
    }));
  });
});
