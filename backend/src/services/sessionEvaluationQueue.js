const crypto = require('crypto');
const Session = require('../models/Session.model');
const Interview = require('../models/Interview.model');
const logger = require('../config/logger');
const { isDBReady } = require('../config/db');
const { evaluateAnswer } = require('./ai.service');
const { enqueueJob } = require('./jobQueue.service');
const { enqueueNotification } = require('./notification.service');

const queue = [];
const queuedSessions = new Set();
let isDraining = false;

const uniqueText = (items) => [...new Set(items.filter(Boolean))].slice(0, 8);

const refreshEvaluationSummary = (session) => {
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
  const grouped = dimensions.reduce((all, dimension) => {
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

  const confidenceWeights = { high: 3, medium: 2, low: 1 };
  const confidenceValues = evaluated
    .map((answer) => confidenceWeights[answer.evaluation?.confidence])
    .filter(Number.isFinite);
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

const evaluatePendingAnswers = async (sessionId) => {
  const session = await Session.findById(sessionId);
  if (!session || session.status !== 'completed') return;

  const pendingAnswers = session.answers.filter(
    (answer) => answer.evaluationStatus === 'pending',
  );
  if (!pendingAnswers.length) return;

  const interview = await Interview.findById(session.interviewId);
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
        logger.warn(
          `[AI] session=${sessionId} answer=${answer._id} evaluation failed code=${error?.code || error?.status || 'AI_ERROR'}`,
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

const drainQueue = async () => {
  if (isDraining) return;
  isDraining = true;
  try {
    while (queue.length) {
      const sessionId = queue.shift();
      try {
        await evaluatePendingAnswers(sessionId);
      } catch (error) {
        logger.error(
          `[AI] session=${sessionId} evaluation queue failed code=${error?.code || error?.status || 'AI_ERROR'}`,
        );
      } finally {
        queuedSessions.delete(sessionId);
      }
    }
  } finally {
    isDraining = false;
  }
};

const enqueueSessionEvaluation = async (sessionId) => {
  const id = String(sessionId);

  // When MongoDB is connected, persist a durable BackgroundJob with idempotency
  // keyed to the current set of pending answer IDs so retries get a fresh key
  // while duplicate calls for the same pending answers are deduplicated.
  if (isDBReady()) {
    try {
      const session = await Session.findById(id).select('answers._id answers.evaluationStatus').lean();
      const pendingIds = (session?.answers || [])
        .filter((a) => a.evaluationStatus === 'pending')
        .map((a) => String(a._id))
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
    } catch (err) {
      logger.warn(`[AI] Failed to enqueue durable session evaluation job for ${id}: ${err.message}`);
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
