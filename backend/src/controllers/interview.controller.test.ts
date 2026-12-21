jest.mock('../models/Interview.model', () => ({ findOne: jest.fn(), findOneAndUpdate: jest.fn(), create: jest.fn() }));
jest.mock('../models/Resume.model', () => ({ findOne: jest.fn() }));
jest.mock('../services/ai.service', () => ({ generateInterviewQuestions: jest.fn() }));
jest.mock('../services/notification.service', () => ({ enqueueNotification: jest.fn() }));

const Interview = require('../models/Interview.model');
const { generateInterviewQuestions } = require('../services/ai.service');
const { enqueueNotification } = require('../services/notification.service');
const { createInterview, generateQuestions } = require('./interview.controller');

type InterviewFixture = {
  _id: string;
  userId: string;
  questions: { questionText?: string; category?: string }[];
  generationStatus: string;
  generationError: string | null;
  blueprint: Record<string, unknown>;
  jobTitle: string;
  jobDescription: string;
  experienceLevel: string;
  numberOfQuestions: number;
  questionTypes: string[];
  difficulty: string;
  status?: string;
  save: MockFunction;
};
type RequestFixture = {
  params: { id: string };
  user: { _id: string };
  body: Record<string, unknown>;
};
type MockFunction = jest.Mock<unknown, unknown[]>;

describe('interview question generation retries', () => {
  let interview: InterviewFixture;
  let req: RequestFixture;
  let res: { status: MockFunction; json: MockFunction };
  let next: MockFunction;
  let consoleError: jest.SpyInstance<void, unknown[]>;

  beforeEach(() => {
    jest.clearAllMocks();
    interview = {
      _id: 'interview-1',
      userId: 'user-1',
      questions: [],
      generationStatus: 'failed',
      generationError: 'Previous error',
      blueprint: {},
      jobTitle: 'Backend Engineer',
      jobDescription: 'Build backend APIs.',
      experienceLevel: 'entry',
      numberOfQuestions: 3,
      questionTypes: ['technical'],
      difficulty: 'intermediate',
      save: jest.fn().mockResolvedValue(undefined),
    };
    Interview.findOne.mockResolvedValue(interview);
    Interview.findOneAndUpdate.mockImplementation(async (_filter: Record<string, unknown>, update: { $set?: Record<string, unknown> }) => {
      Object.assign(interview, update.$set);
      return interview;
    });
    req = { params: { id: 'interview-1' }, user: { _id: 'user-1' }, body: {} };
    res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    next = jest.fn();
    consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleError.mockRestore();
  });

  it('stores a safe, actionable error while keeping a failed draft retryable', async () => {
    generateInterviewQuestions.mockRejectedValueOnce(Object.assign(new Error('Invalid provider credential'), { status: 401 }));

    await generateQuestions(req, res, next);

    expect(interview.generationStatus).toBe('failed');
    expect(interview.generationError).toBe('AI provider authentication failed. Please contact support.');
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: interview.generationError }));
    expect(interview.save).toHaveBeenCalledTimes(1);
  });

  it('uses the same creation request key to reuse a draft instead of inserting duplicates', async () => {
    Interview.findOneAndUpdate.mockResolvedValue(interview);
    enqueueNotification.mockResolvedValue({});
    req.body = {
      jobTitle: 'Backend Engineer',
      jobDescription: 'Build reliable backend services and APIs.',
      questionTypes: ['technical'],
      creationRequestId: '23beeb4e-c4d7-46cc-9352-dc132e9de9d9',
    };

    await createInterview(req, res, next);
    await createInterview(req, res, next);

    expect(Interview.findOneAndUpdate).toHaveBeenCalledTimes(2);
    expect(Interview.findOneAndUpdate).toHaveBeenCalledWith(
      { userId: 'user-1', creationRequestId: req.body.creationRequestId },
      expect.objectContaining({ $setOnInsert: expect.objectContaining({ status: 'draft' }) }),
      expect.objectContaining({ upsert: true, runValidators: true }),
    );
    expect(Interview.create).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenLastCalledWith(201);
  });

  it('clears the previous error and makes the same draft ready after a successful retry', async () => {
    generateInterviewQuestions.mockResolvedValueOnce([
      { questionText: 'How do you design a reliable API?', category: 'technical', difficulty: 'medium' },
    ]);

    await generateQuestions(req, res, next);

    expect(generateInterviewQuestions).toHaveBeenCalledTimes(1);
    expect(interview.generationStatus).toBe('generated');
    expect(interview.generationError).toBeNull();
    expect(interview.status).toBe('ready');
    expect(Interview.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: req.params.id, userId: req.user._id, generationStatus: { $ne: 'generating' }, questions: { $size: 0 } },
      { $set: { generationStatus: 'generating', generationError: null } },
      { new: true },
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(next).not.toHaveBeenCalled();
  });

  it('treats a repeated generation request as success once questions already exist', async () => {
    interview.questions = [{ questionText: 'Already saved' }];
    interview.generationStatus = 'generated';

    await generateQuestions(req, res, next);

    expect(Interview.findOneAndUpdate).not.toHaveBeenCalled();
    expect(generateInterviewQuestions).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
    expect(next).not.toHaveBeenCalled();
  });
});
