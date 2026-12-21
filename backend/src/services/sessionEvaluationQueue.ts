const crypto = require('crypto');
const Session = require('../models/Session.model');
const Interview = require('../models/Interview.model');
const logger = require('../config/logger');
const { isDBReady } = require('../config/db');
const { evaluateAnswer } = require('./ai.service');
const { enqueueJob } = require('./jobQueue.service');
const { enqueueNotification } = require('./notification.service');

type Confidence = 'high' | 'medium' | 'low';
type EvaluationDimension = {
  name: string;
  score: number;
  assessment: string;
  evidence: string;
  suggestion: string;
};
type AnswerEvaluation = {
  confidence?: Confidence;
  evidenceSufficiency?: string;
  strengths?: string[];
  weaknesses?: string[];
  missingConcepts?: string[];
  followUpRecommendations?: string[];
  dimensions?: EvaluationDimension[];
};
type SessionAnswer = {
  _id?: unknown;
  questionId: string;
  questionText: string;
  answerText?: string;
  skipped?: boolean;
  aiScore: number | null;
  aiFeedback?: string | null;
  evaluationStatus: 'pending' | 'complete' | 'failed' | 'not_assessed';
  evaluation?: AnswerEvaluation | null;
};
type EvaluationSession = {
  _id: unknown;
  interviewId: unknown;
  userId?: string;
  status: string;
  answers: SessionAnswer[];
  overallScore: number | null;
  overallFeedback: string | null;
  strengths: string[];
  areasForImprovement: string[];
  recommendedResources: string[];
  evaluationStatus: 'pending' | 'complete' | 'partial' | 'failed';
  skillEvaluation: Array<{
    name: string;
    score: number;
    assessment: string;
    evidence: string;
    suggestion: string;
  }>;
  evaluationSummary: {
    evaluatedCount: number;
    insufficientCount: number;
    averageConfidence: Confidence | null;
    rubricDimensions: EvaluationSession['skillEvaluation'];
  } | null;
  calculateOverallScore(): number;
  save(): Promise<unknown>;
};
type InterviewQuestion = {
  expectedKeywords?: string[];
  category?: string;
};
type EvaluationInterview = {
  jobTitle?: string;
  interviewLanguage?: string;
  explanationLanguage?: string;
  questions: { id(id: string): InterviewQuestion | null };
};
type ErrorDetails = { code?: string | number; status?: string | number };

const errorDetails = (error: unknown): ErrorDetails =>
  typeof error === 'object' && error !== null ? error as ErrorDetails : {};
const queue: string[] = [];
const queuedSessions = new Set();
let isDraining = false;

const uniqueText = (items: string[]): string[] => [...new Set(items.filter(Boolean))].slice(0, 8);

const refreshEvaluationSummary = (session: EvaluationSession): void => {
  const evaluated = session.answers.filter(
    (answer) =>
      answer.evaluationStatus === 'complete' && Number.isFinite(answer.aiScore),
  );
  const pending = session.answers.some(
    (answer) => answer.evaluationStatus === 'pending',
  );
  const failed = session.answers.some(
    (answer) => answer.evaluationStatus === 'failed',
  );

  session.overallScore = evaluated.length
    ? session.calculateOverallScore()
    : null;
  session.strengths = uniqueText(
    evaluated.flatMap((answer) => answer.evaluation?.strengths || []),
  );
  session.areasForImprovement = uniqueText(
    evaluated.flatMap((answer) => [
      ...(answer.evaluation?.weaknesses || []),
      ...(answer.evaluation?.missingConcepts || []),
    ]),
  );
  session.recommendedResources = uniqueText(
    evaluated.flatMap(
      (answer) => answer.evaluation?.followUpRecommendations || [],
    ),
  );

  const dimensions = evaluated.flatMap(
    (answer) => answer.evaluation?.dimensions || [],
  );
  const grouped = dimensions.reduce<Record<string, EvaluationDimension[]>>((all, dimension) => {
    (all[dimension.name] ||= []).push(dimension);
    return all;
  }, {});
  session.skillEvaluation = Object.entries(grouped).map(([name, rows]) => ({
    name,
    score:
      Math.round(
        (rows.reduce((sum, row) => sum + row.score, 0) / rows.length) * 10,
      ) / 10,
    assessment: uniqueText(rows.map((row) => row.assessment)).join(' '),
    evidence: uniqueText(rows.map((row) => row.evidence)).join(' | '),
    suggestion: uniqueText(rows.map((row) => row.suggestion)).join(' '),
  }));

  const confidenceWeights: Record<Confidence, number> = { high: 3, medium: 2, low: 1 };
  const confidenceValues = evaluated
    .map((answer) => answer.evaluation?.confidence ? confidenceWeights[answer.evaluation.confidence] : undefined)
    .filter((value): value is number => Number.isFinite(value));
  const avgConfidenceNum = confidenceValues.length
    ? confidenceValues.reduce((sum, val) => sum + val, 0) / confidenceValues.length
    : null;
  session.evaluationSummary = {
    evaluatedCount: evaluated.length,
    insufficientCount: evaluated.filter(
      (answer) => answer.evaluation?.evidenceSufficiency === 'insufficient',
    ).length,
    averageConfidence: avgConfidenceNum === null
      ? null
      : avgConfidenceNum >= 2.5
        ? 'high'
        : avgConfidenceNum >= 1.5
          ? 'medium'
          : 'low',
    rubricDimensions: session.skillEvaluation,
  };

  if (pending) {
    session.evaluationStatus = 'pending';
    session.overallFeedback = evaluated.length
      ? `Score reflects the ${evaluated.length} evaluated answer(s); the remaining answers are still being evaluated.`
      : 'Evaluation is in progress. This report updates as each answer is scored.';
  } else if (failed) {
    session.evaluationStatus = evaluated.length ? 'partial' : 'failed';
    session.overallFeedback = evaluated.length
      ? `Score reflects the ${evaluated.length} evaluated answer(s); some answers could not be evaluated.`
      : 'No answers were successfully evaluated. Submitted answers are saved and can be evaluated again.';
  } else {
    session.evaluationStatus = 'complete';
    session.overallFeedback = evaluated.length
      ? `Score reflects the ${evaluated.length} evaluated answer(s). Review the evidence and suggestions for each answer.`
      : 'No answers were assessed.';
  }
};

const evaluatePendingAnswers = async (sessionId: string): Promise<void> => {
  const session = await Session.findById(sessionId) as EvaluationSession | null;
  if (!session || session.status !== 'completed') return;

  const pendingAnswers = session.answers.filter(
    (answer) => answer.evaluationStatus === 'pending',
  );
  if (!pendingAnswers.length) return;

  const interview = await Interview.findById(session.interviewId) as EvaluationInterview | null;
  if (!interview) {
    pendingAnswers.forEach((answer) => {
      answer.aiFeedback = 'Interview details are unavailable. Your answer is saved.';
      answer.evaluationStatus = 'failed';
    });
    refreshEvaluationSummary(session);
    await session.save();
    return;
  }

  for (const answer of pendingAnswers) {
    if (answer.skipped || !answer.answerText?.trim()) {
      answer.aiScore = null;
      answer.aiFeedback = 'Question was unanswered and was not assessed.';
      answer.evaluationStatus = 'not_assessed';
    } else {
      const question = interview.questions.id(answer.questionId);
      try {
        const result = await evaluateAnswer({
          questionText: answer.questionText,
          answerText: answer.answerText,
          expectedKeywords: question?.expectedKeywords || [],
          jobTitle: interview.jobTitle,
          category: question?.category || 'technical',
          interviewLanguage: interview.interviewLanguage || 'English',
          explanationLanguage: interview.explanationLanguage || 'English',
        });
        answer.aiScore = result.score;
        answer.aiFeedback = result.feedback;
        answer.evaluation = result;
        answer.evaluationStatus = 'complete';
      } catch (error) {
        answer.aiScore = null;
        answer.aiFeedback =
          'Evaluation unavailable. Your answer is saved; retry evaluation later.';
        answer.evaluationStatus = 'failed';
        const details = errorDetails(error);
        logger.warn(
          `[AI] session=${sessionId} answer=${answer._id} evaluation failed code=${details.code || details.status || 'AI_ERROR'}`,
        );
      }
    }

    refreshEvaluationSummary(session);
    await session.save();
  }

  if (session.userId && (session.evaluationStatus === 'complete' || session.evaluationStatus === 'partial')) {
    enqueueNotification({
      userId: session.userId,
      type: 'evaluation_completed',
      category: 'interview',
      title: `Interview evaluation ${session.evaluationStatus === 'complete' ? 'ready' : 'partially ready'}`,
      message: session.overallScore != null
        ? `Your ${interview.jobTitle || 'mock'} interview scored ${session.overallScore}/100.`
        : `Your ${interview.jobTitle || 'mock'} interview evaluation has completed.`,
      link: `/sessions/${session._id}/results`,
      dedupeKey: `eval-done:${session._id}:${session.evaluationStatus}`,
      sendEmailNotification: true,
    }).catch(() => {});
  }
};

const drainQueue = async (): Promise<void> => {
  if (isDraining) return;
  isDraining = true;
  try {
    while (queue.length) {
      const sessionId = queue.shift()!;
      try {
        await evaluatePendingAnswers(sessionId);
      } catch (error) {
        const details = errorDetails(error);
        logger.error(
          `[AI] session=${sessionId} evaluation queue failed code=${details.code || details.status || 'AI_ERROR'}`,
        );
      } finally {
        queuedSessions.delete(sessionId);
      }
    }
  } finally {
    isDraining = false;
  }
};

const enqueueSessionEvaluation = async (sessionId: string | { toString(): string }): Promise<unknown> => {
  const id = String(sessionId);

  // When MongoDB is connected, persist a durable BackgroundJob with idempotency
  // keyed to the current set of pending answer IDs so retries get a fresh key
  // while duplicate calls for the same pending answers are deduplicated.
  if (isDBReady()) {
    try {
      const session = await Session.findById(id).select('answers._id answers.evaluationStatus').lean() as {
        answers?: Array<{ _id: unknown; evaluationStatus: string }>;
      } | null;
      const pendingIds = (session?.answers || [])
        .filter((answer) => answer.evaluationStatus === 'pending')
        .map((answer) => String(answer._id))
        .sort()
        .join(',');
      const sig = crypto.createHash('sha1').update(pendingIds || 'default').digest('hex').slice(0, 12);
      const idempotencyKey = `session_eval:${id}:${sig}`;
      return await enqueueJob({
        type: 'session_evaluation',
        payload: { sessionId: id },
        idempotencyKey,
        maxAttempts: 3,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.warn(`[AI] Failed to enqueue durable session evaluation job for ${id}: ${message}`);
    }
  }

  if (!queuedSessions.has(id)) {
    queuedSessions.add(id);
    queue.push(id);
  }
  return drainQueue();
};

module.exports = {
  enqueueSessionEvaluation,
  evaluatePendingAnswers,
  refreshEvaluationSummary,
};
