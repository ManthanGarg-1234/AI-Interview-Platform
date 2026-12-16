jest.mock('../models/Session.model', () => ({ findOne: jest.fn() }));
jest.mock('../models/Interview.model', () => ({ findOne: jest.fn(), findById: jest.fn() }));
jest.mock('../models/User.model', () => ({ findByIdAndUpdate: jest.fn() }));
jest.mock('../models/PracticeQuestion.model', () => ({}));
jest.mock('../services/ai.service', () => ({ evaluateAnswer: jest.fn(), generateAdaptiveFollowUp: jest.fn() }));
jest.mock('../services/gamification.service', () => ({ awardActivity: jest.fn().mockResolvedValue({ xpEarned: 75 }) }));
jest.mock('../services/sessionEvaluationQueue', () => ({
  enqueueSessionEvaluation: jest.fn(),
  refreshEvaluationSummary: jest.fn((session) => {
    session.evaluationStatus = session.answers.some(
      (answer) => answer.evaluationStatus === 'pending',
    ) ? 'pending' : session.evaluationStatus;
  }),
}));

const Session = require('../models/Session.model');
const Interview = require('../models/Interview.model');
const { evaluateAnswer, generateAdaptiveFollowUp } = require('../services/ai.service');
const User = require('../models/User.model');
const { awardActivity } = require('../services/gamification.service');
const { enqueueSessionEvaluation } = require('../services/sessionEvaluationQueue');
const { completeSession, retryEvaluation, retryFailedEvaluations, updateAnswerNotes, createAdaptiveFollowUp, flagAnswerFeedback, syncSessionState } = require('./session.controller');

describe('session ownership and evaluation retry', () => {
  beforeEach(() => jest.clearAllMocks());

  test('completes the session promptly and queues answer evaluations in the background', async () => {
    const answer = { questionId: 'question-1', questionText: 'Explain caching.', answerText: 'I used Redis.', skipped: false };
    const session = {
      _id: 'session-1',
      interviewId: 'interview-1',
      userId: 'student-1',
      answers: [answer],
      status: 'in_progress',
      save: jest.fn().mockResolvedValue(),
    };
    const interview = {
      status: 'in_progress',
      questions: [{ _id: 'question-1' }],
      save: jest.fn().mockResolvedValue(),
    };
    Session.findOne.mockResolvedValue(session);
    Interview.findById.mockResolvedValue(interview);
    User.findByIdAndUpdate.mockResolvedValue({});
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await completeSession(
      { params: { id: 'session-1' }, user: { _id: 'student-1' } },
      res,
      jest.fn(),
    );

    expect(session.status).toBe('completed');
    expect(session.evaluationStatus).toBe('pending');
    expect(answer.evaluationStatus).toBe('pending');
    expect(enqueueSessionEvaluation).toHaveBeenCalledWith('session-1');
    expect(evaluateAnswer).not.toHaveBeenCalled();
    expect(awardActivity).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(202);
  });

  test('retryEvaluation scopes the session and queues the saved answer without blocking on the AI provider', async () => {
    const answer = { _id: 'answer-1', questionId: 'question-1', answerText: 'I used a hash map.', questionText: 'Explain lookup.', evaluationStatus: 'failed', aiScore: null };
    const answers = [answer];
    answers.id = (id) => answers.find((entry) => entry._id === id);
    const session = { _id: 'session-1', interviewId: 'interview-1', answers, evaluationStatus: 'failed', save: jest.fn().mockResolvedValue() };
    Session.findOne.mockResolvedValue(session);
    const req = { params: { id: 'session-1', answerId: 'answer-1' }, user: { _id: 'student-1' } };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await retryEvaluation(req, res, jest.fn());

    expect(Session.findOne).toHaveBeenCalledWith({ _id: 'session-1', userId: 'student-1' });
    expect(answer.evaluationStatus).toBe('pending');
    expect(enqueueSessionEvaluation).toHaveBeenCalledWith('session-1');
    expect(res.status).toHaveBeenCalledWith(202);
    expect(session.save).toHaveBeenCalled();
  });

  test('private answer notes only load through a session query containing the authenticated owner', async () => {
    const answer = { _id: 'answer-1', notes: '' };
    const session = { answers: { id: () => answer }, save: jest.fn().mockResolvedValue() };
    Session.findOne.mockResolvedValue(session);
    const req = { params: { id: 'session-1', answerId: 'answer-1' }, user: { _id: 'student-1' }, body: { notes: 'Private note' } };
    const res = { json: jest.fn() };

    await updateAnswerNotes(req, res, jest.fn());

    expect(Session.findOne).toHaveBeenCalledWith({ _id: 'session-1', userId: 'student-1' });
    expect(answer.notes).toBe('Private note');
  });

  test('retryFailedEvaluations queues all failed saved answers for background evaluation', async () => {
    const answer = { _id: 'answer-1', questionId: 'question-1', answerText: 'My answer.', questionText: 'Question?', evaluationStatus: 'failed', aiScore: null };
    const secondAnswer = { _id: 'answer-2', answerText: 'Another answer.', evaluationStatus: 'failed' };
    const session = { _id: 'session-1', answers: [answer, secondAnswer], evaluationStatus: 'failed', save: jest.fn().mockResolvedValue() };
    Session.findOne.mockResolvedValue(session);
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await retryFailedEvaluations(
      { params: { id: 'session-1' }, user: { _id: 'student-1' } },
      res,
      jest.fn(),
    );

    expect(session.answers.every((entry) => entry.evaluationStatus === 'pending')).toBe(true);
    expect(enqueueSessionEvaluation).toHaveBeenCalledWith('session-1');
    expect(res.status).toHaveBeenCalledWith(202);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ queued: 2 }));
    expect(session.save).toHaveBeenCalled();
  });

  test('persists the parent answer reference and prevents duplicate adaptive follow-ups', async () => {
    const parent = { _id: 'question-1', questionText: 'Explain the tradeoff.', category: 'technical', difficulty: 'medium', order: 1, followUpGenerationStatus: 'not_requested' };
    const questions = [parent];
    questions.id = (id) => questions.find((entry) => entry._id === id);
    const interview = { _id: 'interview-1', jobTitle: 'Engineer', difficulty: 'intermediate', durationMinutes: 30, interviewLanguage: 'English', questions, save: jest.fn().mockResolvedValue() };
    const answer = { _id: 'answer-1', questionId: 'question-1', answerText: 'I chose a hash map because lookup is constant time.' };
    Session.findOne.mockResolvedValue({ _id: 'session-1', interviewId: 'interview-1', startedAt: new Date(), answers: [answer] });
    Interview.findOne.mockResolvedValue(interview);
    generateAdaptiveFollowUp.mockResolvedValue({ shouldAsk: true, questionText: 'How would memory use change at scale?', reason: 'Probe the stated complexity tradeoff.', difficulty: 'advanced' });
    const req = { params: { id: 'session-1' }, user: { _id: 'student-1' }, body: { questionId: 'question-1' } };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await createAdaptiveFollowUp(req, res, jest.fn());
    const child = questions.find((entry) => entry.isFollowUp);
    expect(parent.followUpGenerationStatus).toBe('generated');
    expect(parent.followUpAnswerId).toBe('answer-1');
    expect(child.parentQuestionId).toBe('question-1');
    expect(child.followUpAnswerId).toBe('answer-1');
    expect(child.difficulty).toBe('medium');

    await createAdaptiveFollowUp(req, res, jest.fn());
    expect(generateAdaptiveFollowUp).toHaveBeenCalledTimes(1);
  });

  test('records candidate feedback corrections without overwriting original scores', async () => {
    const answer = { _id: 'answer-1', aiScore: 6, aiFeedback: 'Original AI feedback', feedbackCorrections: [] };
    const answers = [answer];
    answers.id = (id) => answers.find((entry) => entry._id === id);
    const session = { _id: 'session-1', answers, save: jest.fn().mockResolvedValue() };
    Session.findOne.mockResolvedValue(session);

    const req = {
      params: { id: 'session-1', answerId: 'answer-1' },
      user: { _id: 'student-1' },
      body: { criterion: 'Technical Correctness', reason: 'missing_context', clarification: 'I used Redis cluster sharding in production.' },
    };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await flagAnswerFeedback(req, res, jest.fn());

    expect(Session.findOne).toHaveBeenCalledWith({ _id: 'session-1', userId: 'student-1' });
    expect(answer.aiScore).toBe(6);
    expect(answer.aiFeedback).toBe('Original AI feedback');
    expect(answer.feedbackCorrections).toHaveLength(1);
    expect(answer.feedbackCorrections[0]).toMatchObject({
      criterion: 'Technical Correctness',
      reason: 'missing_context',
      originalScore: 6,
    });
    expect(res.status).toHaveBeenCalledWith(201);
  });

  test('syncs session question index and remaining seconds for recovery', async () => {
    const session = { _id: 'session-1', currentQuestionIndex: 0, remainingSeconds: 1800, save: jest.fn().mockResolvedValue() };
    Session.findOne.mockResolvedValue(session);

    const req = {
      params: { id: 'session-1' },
      user: { _id: 'student-1' },
      body: { currentQuestionIndex: 3, remainingSeconds: 1420 },
    };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await syncSessionState(req, res, jest.fn());

    expect(session.currentQuestionIndex).toBe(3);
    expect(session.remainingSeconds).toBe(1420);
    expect(session.save).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
  });
});
