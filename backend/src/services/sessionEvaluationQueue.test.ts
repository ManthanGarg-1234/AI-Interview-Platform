jest.mock('../models/Session.model', () => ({ findById: jest.fn() }));
jest.mock('../models/Interview.model', () => ({ findById: jest.fn() }));
jest.mock('../config/logger', () => ({ warn: jest.fn(), error: jest.fn() }));
jest.mock('../config/db', () => ({ isDBReady: jest.fn(() => false) }));
jest.mock('./jobQueue.service', () => ({ enqueueJob: jest.fn() }));
jest.mock('./ai.service', () => ({ evaluateAnswer: jest.fn() }));

const Session = require('../models/Session.model');
const Interview = require('../models/Interview.model');
const { isDBReady } = require('../config/db');
const { enqueueJob } = require('./jobQueue.service');
const { evaluateAnswer } = require('./ai.service');
const { enqueueSessionEvaluation } = require('./sessionEvaluationQueue');

type TestAnswer = {
  _id?: string;
  questionId: string;
  questionText?: string;
  answerText?: string;
  skipped?: boolean;
  evaluationStatus: string;
  aiScore: number | null;
};
type TestSession = {
  _id: string;
  interviewId: string;
  status: string;
  answers: TestAnswer[];
  evaluationStatus?: string;
  overallScore?: number | null;
  skillEvaluation?: Array<{ name: string }>;
  calculateOverallScore: () => number;
  save: () => Promise<void>;
};

describe('session evaluation queue', () => {
  beforeEach(() => jest.clearAllMocks());

  test('marks a fully scored session complete', async () => {
    const answer: TestAnswer = { _id: 'answer-1', questionId: 'question-1', questionText: 'Question?', answerText: 'Supported answer.', evaluationStatus: 'pending', aiScore: null };
    const session: TestSession = {
      _id: 'session-complete',
      interviewId: 'interview-1',
      status: 'completed',
      answers: [answer],
      calculateOverallScore: jest.fn(() => 80),
      save: jest.fn().mockResolvedValue(undefined),
    };
    Session.findById.mockResolvedValue(session);
    Interview.findById.mockResolvedValue({
      jobTitle: 'Engineer',
      questions: { id: (_id: string) => ({ category: 'technical' }) },
    });
    evaluateAnswer.mockResolvedValue({
      score: 8,
      feedback: 'Clear answer.',
      strengths: [],
      weaknesses: [],
      missingConcepts: [],
      followUpRecommendations: [],
      dimensions: [],
    });

    await enqueueSessionEvaluation(session._id);

    expect(answer.evaluationStatus).toBe('complete');
    expect(session.evaluationStatus).toBe('complete');
    expect(session.overallScore).toBe(80);
  });

  test('evaluates saved answers one at a time and preserves failures without losing successful scores', async () => {
    const answers: TestAnswer[] = [
      { _id: 'answer-1', questionId: 'question-1', questionText: 'Question 1?', answerText: 'Answer one.', evaluationStatus: 'pending', aiScore: null },
      { _id: 'answer-2', questionId: 'question-2', questionText: 'Question 2?', answerText: 'Answer two.', evaluationStatus: 'pending', aiScore: null },
      { _id: 'answer-3', questionId: 'question-3', answerText: '', skipped: true, evaluationStatus: 'not_assessed', aiScore: null },
    ];
    const session: TestSession = {
      _id: 'session-1',
      interviewId: 'interview-1',
      status: 'completed',
      answers,
      calculateOverallScore: jest.fn(() => 75),
      save: jest.fn().mockResolvedValue(undefined),
    };
    Session.findById.mockResolvedValue(session);
    Interview.findById.mockResolvedValue({
      jobTitle: 'Engineer',
      questions: { id: (id: string) => ({ category: id === 'question-2' ? 'behavioral' : 'technical' }) },
    });

    let activeEvaluations = 0;
    let peakConcurrency = 0;
    evaluateAnswer
      .mockImplementationOnce(async () => {
        activeEvaluations += 1;
        peakConcurrency = Math.max(peakConcurrency, activeEvaluations);
        await Promise.resolve();
        activeEvaluations -= 1;
        return {
          score: 8,
          feedback: 'Clear answer.',
          strengths: ['Clear reasoning'],
          weaknesses: [],
          missingConcepts: [],
          followUpRecommendations: [],
          dimensions: [{ name: 'Accuracy', score: 8, assessment: 'Correct.', evidence: 'Answer one.', suggestion: 'Explain complexity.' }],
        };
      })
      .mockImplementationOnce(async () => {
        activeEvaluations += 1;
        peakConcurrency = Math.max(peakConcurrency, activeEvaluations);
        await Promise.resolve();
        activeEvaluations -= 1;
        throw Object.assign(new Error('Rate limited'), { status: 429 });
      });

    await enqueueSessionEvaluation('session-1');

    expect(peakConcurrency).toBe(1);
    expect(evaluateAnswer).toHaveBeenCalledTimes(2);
    expect(answers[0].evaluationStatus).toBe('complete');
    expect(answers[0].aiScore).toBe(8);
    expect(answers[1].evaluationStatus).toBe('failed');
    expect(answers[1].aiScore).toBeNull();
    expect(answers[2].evaluationStatus).toBe('not_assessed');
    expect(session.evaluationStatus).toBe('partial');
    expect(session.overallScore).toBe(75);
    expect(session.skillEvaluation?.[0]?.name).toBe('Accuracy');
    expect(session.save).toHaveBeenCalledTimes(2);
  });

  test('enqueues durable BackgroundJob with idempotencyKey when DB is connected', async () => {
    isDBReady.mockReturnValueOnce(true);
    const lean = jest.fn().mockResolvedValue({
      answers: [
        { _id: 'ans-1', evaluationStatus: 'pending' },
        { _id: 'ans-2', evaluationStatus: 'complete' },
      ],
    });
    Session.findById.mockReturnValueOnce({ select: jest.fn(() => ({ lean })) });
    enqueueJob.mockResolvedValueOnce({ job: { _id: 'job-99' }, deduplicated: false });

    const res = await enqueueSessionEvaluation('session-durable');

    expect(enqueueJob).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'session_evaluation',
        payload: { sessionId: 'session-durable' },
        idempotencyKey: expect.stringMatching(/^session_eval:session-durable:/),
        maxAttempts: 3,
      }),
    );
    expect(res.job._id).toBe('job-99');
  });
});
