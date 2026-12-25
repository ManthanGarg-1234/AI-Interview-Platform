jest.mock('../models/TechnicalAssessment.model', () => ({
  find: jest.fn(),
  create: jest.fn(),
  findOne: jest.fn(),
}));
jest.mock('../models/SkillMastery.model', () => ({ findOneAndUpdate: jest.fn().mockResolvedValue({}) }));
jest.mock('../services/gamification.service', () => ({ awardActivity: jest.fn().mockResolvedValue({ xpEarned: 40 }) }));
jest.mock('../services/assessmentGeneration.service', () => ({
  generateAssessmentQuestions: jest.fn(),
}));

const TechnicalAssessment = require('../models/TechnicalAssessment.model');
const SkillMastery = require('../models/SkillMastery.model');
const { generateAssessmentQuestions } = require('../services/assessmentGeneration.service');
const { startAssessment, submitAssessment } = require('./assessment.controller');
const { validateQuestionBank } = require('../services/assessmentBank.service');

type AssessmentDoc = {
  _id: string;
  subject: string;
  difficulty: string;
  status: string;
  questions: {
    questionText: string;
    topic: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }[];
  accuracy: number | null;
  weakTopics: string[];
  durationMinutes?: number;
  startedAt?: Date;
  expiresAt?: Date | null;
  save: () => Promise<void>;
};

describe('assessment.controller B08', () => {
  beforeEach(() => jest.clearAllMocks());

  test('startAssessment strips correctIndex and explanation from response', async () => {
    TechnicalAssessment.create.mockImplementation(async (doc: Record<string, unknown>) => ({
      _id: 'assess-1',
      ...doc,
    }));

    const req = {
      user: { _id: 'user-1' },
      body: {
        subject: 'DBMS',
        difficulty: 'Intermediate',
        topics: ['Transactions & ACID', 'Concurrency & Isolation', 'Indexing & Storage', 'Normalization'],
        questionCount: 4,
      },
    };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await startAssessment(req, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(201);
    const sentQuestions = res.json.mock.calls[0][0].assessment.questions;
    expect(sentQuestions.length).toBeGreaterThan(0);
    expect(sentQuestions[0].correctIndex).toBeUndefined();
    expect(sentQuestions[0].explanation).toBeUndefined();
    expect(sentQuestions.length).toBe(4);
    expect(TechnicalAssessment.create).toHaveBeenCalledWith(expect.objectContaining({
      subject: 'DBMS',
      difficulty: 'Intermediate',
      questions: expect.any(Array),
    }));
  });

  test('submitAssessment grades answers, detects weakTopics, and updates SkillMastery', async () => {
    const assessmentDoc: AssessmentDoc = {
      _id: '507f1f77bcf86cd799439011',
      subject: 'SQL',
      difficulty: 'Beginner',
      status: 'in_progress',
      accuracy: null,
      weakTopics: [],
      questions: [
        { questionText: 'Q1', topic: 'Joins', options: ['A', 'B'], correctIndex: 1, explanation: 'B is right' },
        { questionText: 'Q2', topic: 'Window Functions', options: ['A', 'B'], correctIndex: 0, explanation: 'A is right' },
      ],
      save: jest.fn().mockResolvedValue(undefined),
    };
    TechnicalAssessment.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(assessmentDoc) });

    const req = {
      params: { id: '507f1f77bcf86cd799439011' },
      user: { _id: 'user-1' },
      body: {
        answers: [
          { questionIndex: 0, selectedIndex: 1 },
          { questionIndex: 1, selectedIndex: 1 }, // wrong
        ],
      },
    };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await submitAssessment(req, res, jest.fn());

    expect(assessmentDoc.accuracy).toBe(50);
    expect(assessmentDoc.weakTopics).toEqual(['Window Functions']);
    expect(SkillMastery.findOneAndUpdate).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
  });

  test('validates assessment question keys, explanations, and duplicates', () => {
    const quality = validateQuestionBank();
    expect(quality.valid).toBe(true);
    expect(quality.issueCount).toBe(0);
  });

  test('uses AI generation when a selected topic has fewer questions than requested', async () => {
    generateAssessmentQuestions.mockResolvedValue([
      { questionText: 'Generated DBMS question 1', topic: 'Constraints', difficulty: 'Beginner', options: ['A', 'B', 'C', 'D'], correctIndex: 0, explanation: 'A is correct for this generated constraint question.' },
      { questionText: 'Generated DBMS question 2', topic: 'Constraints', difficulty: 'Beginner', options: ['A', 'B', 'C', 'D'], correctIndex: 1, explanation: 'B is correct for this generated constraint question.' },
      { questionText: 'Generated DBMS question 3', topic: 'Constraints', difficulty: 'Beginner', options: ['A', 'B', 'C', 'D'], correctIndex: 2, explanation: 'C is correct for this generated constraint question.' },
      { questionText: 'Generated DBMS question 4', topic: 'Constraints', difficulty: 'Beginner', options: ['A', 'B', 'C', 'D'], correctIndex: 3, explanation: 'D is correct for this generated constraint question.' },
    ]);
    TechnicalAssessment.create.mockImplementation(async (doc: Record<string, unknown>) => ({ _id: 'assess-ai', ...doc }));

    const req = {
      user: { _id: 'user-1' },
      body: { subject: 'DBMS', difficulty: 'Beginner', topics: ['Constraints'], questionCount: 4 },
    };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await startAssessment(req, res, jest.fn());

    expect(generateAssessmentQuestions).toHaveBeenCalledWith({
      subject: 'DBMS',
      difficulty: 'Beginner',
      topics: ['Constraints'],
      count: 4,
    });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json.mock.calls[0][0].assessment.questions).toHaveLength(4);
  });

  test('rejects a late assessment submission', async () => {
    const assessmentDoc: AssessmentDoc = {
      _id: '507f1f77bcf86cd799439012',
      subject: 'DBMS',
      difficulty: 'Intermediate',
      status: 'in_progress',
      durationMinutes: 15,
      startedAt: new Date(Date.now() - 20 * 60 * 1000),
      expiresAt: new Date(Date.now() - 60 * 1000),
      accuracy: null,
      weakTopics: [],
      questions: [],
      save: jest.fn(),
    };
    TechnicalAssessment.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(assessmentDoc) });
    const next = jest.fn();

    await submitAssessment(
      {
        params: { id: '507f1f77bcf86cd799439012' },
        user: { _id: 'user-1' },
        body: { answers: [] },
      },
      { status: jest.fn().mockReturnThis(), json: jest.fn() },
      next,
    );

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 410 }));
  });

  test('rejects duplicate and cross-user submissions by ownership and status', async () => {
    const duplicate: AssessmentDoc = {
      _id: '507f1f77bcf86cd799439013',
      subject: 'SQL',
      difficulty: 'Intermediate',
      status: 'completed',
      accuracy: 100,
      weakTopics: [],
      questions: [],
      save: jest.fn(),
    };
    TechnicalAssessment.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(duplicate) });
    const next = jest.fn();

    await submitAssessment(
      { params: { id: duplicate._id }, user: { _id: 'user-1' }, body: { answers: [] } },
      { status: jest.fn().mockReturnThis(), json: jest.fn() },
      next,
    );

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 409 }));

    TechnicalAssessment.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(null) });
    await submitAssessment(
      { params: { id: '507f1f77bcf86cd799439014' }, user: { _id: 'other-user' }, body: { answers: [] } },
      { status: jest.fn().mockReturnThis(), json: jest.fn() },
      next,
    );
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });
});
