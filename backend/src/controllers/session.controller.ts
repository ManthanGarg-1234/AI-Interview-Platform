import type { Request as ExpressRequest, Response as ExpressResponse, NextFunction as ExpressNextFunction } from 'express';
import type { Model, Types } from 'mongoose';

type SessionAnswer = {
  _id?: Types.ObjectId;
  questionId: Types.ObjectId;
  questionText?: string;
  answerText?: string;
  answerAudio?: string | null;
  timeTaken?: number;
  aiFeedback?: string | null;
  aiScore?: number | null;
  skipped?: boolean;
  evaluationStatus?: string;
  evaluation?: unknown;
  notes?: string;
  improvedAnswerDraft?: string;
  bookmarked?: boolean;
  retryAttempts?: { answerText: string; score: number | null; feedback: unknown; evaluationStatus: string }[];
  feedbackCorrections?: { criterion: string; reason: string; clarification: string; originalScore: number | null; createdAt: Date }[];
};
type SessionRecord = {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  interviewId: Types.ObjectId;
  answers: SessionAnswer[];
  status: string;
  startedAt: Date;
  expiresAt?: Date | null;
  permittedDurationMinutes?: number | null;
  reconnectionCount?: number;
  completedAt?: Date | null;
  totalTimeTaken: number;
  currentQuestionIndex: number;
  remainingSeconds?: number | null;
  lastActivityAt: Date;
  currentDifficulty: string;
  overallScore?: number | null;
  evaluationStatus?: string;
  skillEvaluation?: { name: string; score: number; suggestion?: string }[];
  areasForImprovement?: string[];
  createdAt?: Date;
};
type InterviewQuestion = {
  _id?: Types.ObjectId;
  questionText: string;
  category: string;
  difficulty: string;
  expectedKeywords: string[];
  order: number;
  parentQuestionId?: Types.ObjectId | null;
  isFollowUp: boolean;
  followUpReason: string;
  followUpCount: number;
  followUpGenerationStatus: string;
  followUpAnswerId?: Types.ObjectId | null;
};
type InterviewRecord = {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  jobTitle: string;
  company?: string | null;
  experienceLevel: string;
  questionTypes: string[];
  durationMinutes: number;
  difficulty: string;
  interviewMode: string;
  interviewerPersonality: string;
  adaptiveDifficultyEnabled: boolean;
  interviewLanguage: string;
  explanationLanguage: string;
  questions: InterviewQuestion[];
  status: string;
};
type PracticeQuestionRecord = {
  _id: Types.ObjectId;
  slug: string;
  title: string;
  mode: string;
  practiceType: string;
  category: string;
  sheet: string;
  topic: string;
  destinations?: { url: string; platform: string }[];
};

const Session: Model<SessionRecord> = require("../models/Session.model");
const Interview: Model<InterviewRecord> = require("../models/Interview.model");
const User = require("../models/User.model");
const AppError = require("../utils/AppError");
const {
  evaluateAnswer,
  generateAdaptiveFollowUp,
} = require("../services/ai.service");
const PracticeQuestion: Model<PracticeQuestionRecord> = require("../models/PracticeQuestion.model");
const {
  analyzeRecurringWeaknesses,
  compareCompatibleSessions,
} = require("../services/interviewInsights.service");
const { awardActivity } = require("../services/gamification.service");
const {
  enqueueSessionEvaluation,
  refreshEvaluationSummary,
} = require("../services/sessionEvaluationQueue");

const getServerExpiry = (
  session: { startedAt?: Date | null; expiresAt?: Date | null; permittedDurationMinutes?: number | null },
  interviewDurationMinutes = 30,
) => {
  if (session.expiresAt) return new Date(session.expiresAt);
  const start = session.startedAt ? new Date(session.startedAt) : new Date();
  const duration = session.permittedDurationMinutes || interviewDurationMinutes || 30;
  return new Date(start.getTime() + duration * 60 * 1000);
};

const rejectExpiredSession = (
  session: { startedAt?: Date | null; expiresAt?: Date | null; permittedDurationMinutes?: number | null },
  interviewDurationMinutes: number | undefined,
  next: ExpressNextFunction,
) => {
  if (getServerExpiry(session, interviewDurationMinutes).getTime() <= Date.now()) {
    return next(new AppError("The interview session has expired.", 410));
  }
  return null;
};

exports.startSession = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const { interviewId } = req.body;

  const interview = await Interview.findOne({
    _id: interviewId,
    userId: req.user._id,
  });
  if (!interview) return next(new AppError("Interview not found.", 404));

  const hasQuestions = interview.questions && interview.questions.length > 0;
  if (!hasQuestions) {
    return next(
      new AppError("Interview questions have not been generated yet.", 400),
    );
  }

  const existingSession = await Session.findOne({
    userId: req.user._id,
    interviewId,
    status: { $in: ["started", "in_progress"] },
  });

  if (existingSession) {
    const expiresAt = getServerExpiry(existingSession, interview.durationMinutes);
    if (expiresAt.getTime() <= Date.now()) {
      existingSession.status = "abandoned";
      existingSession.completedAt = new Date();
      await existingSession.save();
    } else {
      existingSession.expiresAt = expiresAt;
      existingSession.permittedDurationMinutes = interview.durationMinutes || 30;
      existingSession.remainingSeconds = Math.max(0, Math.ceil((expiresAt.getTime() - Date.now()) / 1000));
      existingSession.reconnectionCount = (existingSession.reconnectionCount || 0) + 1;
      existingSession.lastActivityAt = new Date();
      await existingSession.save();
      return res.status(200).json({ success: true, session: existingSession, interview, resumed: true });
    }
  }

  interview.status = "in_progress";
  await interview.save();

  const session = await Session.create({
    userId: req.user._id,
    interviewId,
    answers: [],
    status: "started",
    startedAt: new Date(),
    expiresAt: new Date(Date.now() + (interview.durationMinutes || 30) * 60 * 1000),
    permittedDurationMinutes: interview.durationMinutes || 30,
    lastActivityAt: new Date(),
    currentQuestionIndex: 0,
    remainingSeconds: (interview.durationMinutes || 30) * 60,
    currentDifficulty: interview.difficulty || "intermediate",
  });

  res.status(201).json({ success: true, session, interview });
};

exports.submitAnswer = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const { questionId, answerText, timeTaken, skipped, currentQuestionIndex, remainingSeconds } = req.body;

  const session = await Session.findOne({
    _id: req.params.id,
    userId: req.user._id,
    status: { $in: ["started", "in_progress"] },
  });

  if (!session) return next(new AppError("Active session not found.", 404));

  const interview = await Interview.findById(session.interviewId);
  if (!interview) return next(new AppError("Interview not found.", 404));
  const expired = rejectExpiredSession(session, interview.durationMinutes, next);
  if (expired) return expired;

  const question = interview.questions.find((candidate) => String(candidate._id) === String(questionId));
  if (!question)
    return next(new AppError("Question not found in interview.", 404));

  const existing = session.answers.find(
    (a) => a.questionId.toString() === questionId,
  );
  if (existing) {
    existing.answerText = answerText;
    existing.timeTaken = timeTaken;
    existing.skipped = skipped;
  } else {
    session.answers.push({
      questionId,
      questionText: question.questionText,
      answerText: answerText || "",
      timeTaken: timeTaken || 0,
      skipped: skipped || false,
    });
  }

  if (Number.isInteger(currentQuestionIndex) && currentQuestionIndex >= 0) {
    session.currentQuestionIndex = currentQuestionIndex;
  }
  session.remainingSeconds = Math.max(
    0,
    Math.ceil((getServerExpiry(session, interview.durationMinutes).getTime() - Date.now()) / 1000),
  );
  session.lastActivityAt = new Date();
  session.status = "in_progress";
  await session.save();

  res.status(200).json({ success: true, message: "Answer saved.", session });
};

exports.syncSessionState = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const session = await Session.findOne({
    _id: req.params.id,
    userId: req.user._id,
    status: { $in: ["started", "in_progress"] },
  });
  if (!session) return next(new AppError("Active session not found.", 404));
  const interview = await Interview.findById(session.interviewId);
  if (!interview) return next(new AppError("Interview not found.", 404));
  const expired = rejectExpiredSession(session, interview.durationMinutes, next);
  if (expired) return expired;

  const { currentQuestionIndex } = req.body || {};
  if (Number.isInteger(currentQuestionIndex) && currentQuestionIndex >= 0) {
    session.currentQuestionIndex = currentQuestionIndex;
  }
  session.remainingSeconds = Math.max(
    0,
    Math.ceil((getServerExpiry(session, interview.durationMinutes).getTime() - Date.now()) / 1000),
  );
  session.lastActivityAt = new Date();
  await session.save();

  res.status(200).json({ success: true, session });
};

exports.completeSession = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const session = await Session.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });
  if (!session) return next(new AppError("Session not found.", 404));
  if (session.status === "completed") {
    return res.status(200).json({ success: true, session, idempotent: true });
  }
  if (!["started", "in_progress"].includes(session.status)) {
    return next(new AppError("Session is not active.", 409));
  }

  const interview = await Interview.findById(session.interviewId);
  if (!interview) return next(new AppError("Interview not found.", 404));
  const expired = rejectExpiredSession(session, interview.durationMinutes, next);
  if (expired) return expired;

  for (const question of interview.questions) {
    const questionId = question._id;
    if (!questionId) continue;
    if (
      !session.answers.some(
        (a) => a.questionId.toString() === questionId.toString(),
      )
    ) {
      session.answers.push({
        questionId,
        questionText: question.questionText,
        answerText: "",
        skipped: true,
        evaluationStatus: "not_assessed",
      });
    }
  }

  session.answers.forEach((answer) => {
    if (answer.skipped || !answer.answerText?.trim()) {
      answer.aiScore = null;
      answer.aiFeedback = "Question was unanswered and was not assessed.";
      answer.evaluationStatus = "not_assessed";
    } else {
      answer.aiScore = null;
      answer.aiFeedback = "Evaluation is queued. Your answer is saved.";
      answer.evaluation = null;
      answer.evaluationStatus = "pending";
    }
  });
  refreshEvaluationSummary(session);
  session.status = "completed";
  session.completedAt = new Date();
  session.totalTimeTaken = session.answers.reduce(
    (s, a) => s + (a.timeTaken || 0),
    0,
  );

  await session.save();
  enqueueSessionEvaluation(session._id);

  interview.status = "completed";
  await interview.save();

  await User.findByIdAndUpdate(req.user._id, { $inc: { totalSessions: 1 } });

  const gamification = await awardActivity({
    userId: req.user._id,
    xpEarned: 75,
    source: "interview_session",
    now: session.completedAt,
  });

  res.status(202).json({ success: true, session, gamification });
};

exports.getMySessions = async (req: ExpressRequest, res: ExpressResponse) => {
  const page = parseInt(String(req.query.page || "")) || 1;
  const limit = parseInt(String(req.query.limit || "")) || 10;
  const skip = (page - 1) * limit;

  const [sessions, total] = await Promise.all([
    Session.find({ userId: req.user._id })
      .sort("-createdAt")
      .skip(skip)
      .limit(limit)
      .populate({
        path: "interviewId",
        select: "jobTitle company experienceLevel questionTypes",
      })
      .select("-answers"),
    Session.countDocuments({ userId: req.user._id }),
  ]);

  res.status(200).json({
    success: true,
    count: sessions.length,
    total,
    page,
    totalPages: Math.ceil(total / limit),
    sessions,
  });
};

exports.getSessionById = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const session = await Session.findOne({
    _id: req.params.id,
    userId: req.user._id,
  }).populate<{ interviewId: InterviewRecord }>({
    path: "interviewId",
    select: "jobTitle company experienceLevel questions",
  });

  if (!session) return next(new AppError("Session not found.", 404));
  if (session.answers.some((answer) => answer.evaluationStatus === "pending")) {
    enqueueSessionEvaluation(session._id);
  }

  let historicalComparison = null;
  let competencyHistory: unknown[] = [];
  if (session.status === "completed" && session.overallScore != null && typeof Session.find === "function") {
    try {
      const previous = await Session.find({
        userId: req.user._id,
        _id: { $ne: session._id },
        status: "completed",
        overallScore: { $ne: null },
        evaluationStatus: { $ne: "failed" },
      })
        .sort("-completedAt")
        .limit(10)
        .populate<{ interviewId: InterviewRecord }>({ path: "interviewId", select: "jobTitle questionTypes" })
        .lean();

      const targetTitle = String(session.interviewId?.jobTitle || "").toLowerCase().trim();
      const match = previous.find((entry) =>
        String(entry.interviewId?.jobTitle || "").toLowerCase().trim() === targetTitle,
      ) || previous.find((entry) => entry.overallScore != null);

      if (match && match.overallScore != null) {
        historicalComparison = {
          previousSessionId: match._id,
          previousScore: match.overallScore,
          scoreDelta: session.overallScore - match.overallScore,
          previousDate: match.completedAt || match.createdAt,
          sameRole: String(match.interviewId?.jobTitle || "").toLowerCase().trim() === targetTitle,
        };
      }
      const comparable = compareCompatibleSessions(
        [session, ...previous].filter((row: unknown) => Boolean(row)) as never[],
        { targetRole: session.interviewId?.jobTitle },
      );
      competencyHistory = comparable.slice(0, 1).map((row: {
        targetRole?: string;
        previousScore: number;
        latestScore: number;
        change: number;
        skillChanges: unknown[];
        history: unknown[];
      }) => ({
        targetRole: row.targetRole,
        previousScore: row.previousScore,
        latestScore: row.latestScore,
        change: row.change,
        skillChanges: row.skillChanges,
        history: row.history,
      }));
    } catch {
      // Optional comparison; never fail session fetch
    }
  }

  res.status(200).json({ success: true, session, historicalComparison, competencyHistory });
};

exports.updateAnswerNotes = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const { notes, improvedAnswerDraft, bookmarked } = req.body;
  const session = await Session.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });
  if (!session) return next(new AppError("Session not found.", 404));
  const answer = session.answers.find((candidate) => String(candidate._id) === req.params.answerId);
  if (!answer) return next(new AppError("Answer not found.", 404));
  if (notes !== undefined) answer.notes = String(notes).slice(0, 5000);
  if (improvedAnswerDraft !== undefined)
    answer.improvedAnswerDraft = String(improvedAnswerDraft).slice(0, 10000);
  if (bookmarked !== undefined) answer.bookmarked = Boolean(bookmarked);
  await session.save();
  res.json({ success: true, answer });
};

exports.retryQuestion = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const session = await Session.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });
  if (!session) return next(new AppError("Session not found.", 404));
  const answer = session.answers.find((candidate) => String(candidate._id) === req.params.answerId);
  if (!answer) return next(new AppError("Answer not found.", 404));
  const text = String(req.body.answerText || "").trim();
  if (!text || text.length > 12000)
    return next(
      new AppError("Answer must be between 1 and 12000 characters.", 400),
    );
  const interview = await Interview.findOne({
    _id: session.interviewId,
    userId: req.user._id,
  });
  if (!interview) return next(new AppError("Interview not found.", 404));
  const question = interview?.questions.find((candidate) => String(candidate._id) === String(answer.questionId));
  if (!question) return next(new AppError("Question not found.", 404));
  let attempt;
  try {
    const result = await evaluateAnswer({
      questionText: answer.questionText,
      answerText: text,
      expectedKeywords: question.expectedKeywords || [],
      jobTitle: interview.jobTitle,
      category: question.category,
      interviewLanguage: interview.interviewLanguage,
      explanationLanguage: interview.explanationLanguage,
    });
    attempt = {
      answerText: text,
      score: result.score,
      feedback: result,
      evaluationStatus: "complete",
    };
  } catch {
    attempt = {
      answerText: text,
      score: null,
      feedback: null,
      evaluationStatus: "failed",
    };
  }
  answer.retryAttempts = answer.retryAttempts || [];
  answer.retryAttempts.push(attempt);
  await session.save();
  res
    .status(attempt.evaluationStatus === "complete" ? 201 : 202)
    .json({ success: true, attempt });
};

exports.retryEvaluation = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const session = await Session.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });
  if (!session) return next(new AppError("Session not found.", 404));
  const answer = session.answers.find((candidate) => String(candidate._id) === req.params.answerId);
  if (!answer) return next(new AppError("Answer not found.", 404));
  if (answer.evaluationStatus !== "failed" || !answer.answerText)
    return next(new AppError("This answer is not awaiting evaluation.", 400));
  answer.evaluationStatus = "pending";
  answer.aiFeedback = "Evaluation is queued. Your answer is saved.";
  refreshEvaluationSummary(session);
  await session.save();
  enqueueSessionEvaluation(session._id);
  res.status(202).json({ success: true, message: "Evaluation queued." });
};

exports.retryFailedEvaluations = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const session = await Session.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });
  if (!session) return next(new AppError("Session not found.", 404));

  const failedAnswers = session.answers.filter(
    (answer) => answer.evaluationStatus === "failed" && answer.answerText,
  );
  if (!failedAnswers.length) {
    return next(new AppError("No failed answers are awaiting evaluation.", 400));
  }

  failedAnswers.forEach((answer) => {
    answer.evaluationStatus = "pending";
    answer.aiFeedback = "Evaluation is queued. Your answer is saved.";
  });
  refreshEvaluationSummary(session);
  await session.save();
  enqueueSessionEvaluation(session._id);
  res.status(202).json({
    success: true,
    queued: failedAnswers.length,
    message: "Failed evaluations queued.",
  });
};

exports.flagAnswerFeedback = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const session = await Session.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });
  if (!session) return next(new AppError("Session not found.", 404));
  const answer = session.answers.find((candidate) => String(candidate._id) === req.params.answerId);
  if (!answer) return next(new AppError("Answer not found.", 404));

  const { criterion = "General", reason, clarification } = req.body || {};
  if (!["inaccurate", "irrelevant", "missing_context", "other"].includes(reason)) {
    return next(new AppError("Choose a valid correction reason.", 400));
  }
  const cleanClarification = String(clarification || "").trim();
  if (!cleanClarification || cleanClarification.length > 2000) {
    return next(new AppError("Clarification must be between 1 and 2000 characters.", 400));
  }

  answer.feedbackCorrections = answer.feedbackCorrections || [];
  answer.feedbackCorrections.push({
    criterion: String(criterion || "General").trim().slice(0, 100),
    reason,
    clarification: cleanClarification,
    originalScore: answer.aiScore ?? null,
    createdAt: new Date(),
  });
  await session.save();

  res.status(201).json({
    success: true,
    message: "Clarification recorded. Original evaluation history has been preserved.",
    corrections: answer.feedbackCorrections,
  });
};

exports.createAdaptiveFollowUp = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const session = await Session.findOne({
    _id: req.params.id,
    userId: req.user._id,
    status: { $in: ["started", "in_progress"] },
  });
  if (!session) return next(new AppError("Active session not found.", 404));
  const interview = await Interview.findOne({
    _id: session.interviewId,
    userId: req.user._id,
  });
  if (!interview) return next(new AppError("Interview not found.", 404));
  const question = interview.questions.find((candidate) => String(candidate._id) === String(req.body.questionId));
  const answer = session.answers.find(
    (entry) => String(entry.questionId) === String(req.body.questionId),
  );
  if (!question || question.isFollowUp || !answer?.answerText?.trim())
    return res.json({ success: true, followUp: null });
  const children = interview.questions.filter(
    (candidate) => String(candidate.parentQuestionId) === String(question._id),
  );
  const totalFollowUps = interview.questions.filter(
    (candidate) => candidate.isFollowUp,
  ).length;
  const elapsed = (Date.now() - new Date(session.startedAt).getTime()) / 60000;
  if (
    children.length >= 1 ||
    question.followUpGenerationStatus === "generated" ||
    question.followUpGenerationStatus === "generating" ||
    totalFollowUps >= 6 ||
    elapsed >= interview.durationMinutes
  )
    return res.json({
      success: true,
      followUp: null,
      reason: "follow-up limit reached",
    });
  question.followUpGenerationStatus = "generating";
  question.followUpAnswerId = answer._id;
  await interview.save();
  try {
    const activeDifficulty = session.currentDifficulty || interview.difficulty || "intermediate";
    const result = await generateAdaptiveFollowUp({
      question: question.questionText,
      answer: answer.answerText.slice(0, 12000),
      category: question.category,
      language: interview.interviewLanguage,
      difficulty: activeDifficulty,
      interviewMode: interview.interviewMode || "standard",
      interviewerPersonality: interview.interviewerPersonality || "balanced",
      previousQuestions: (interview.questions || []).map((q) => q.questionText),
    });
    const normalizedNew = String(result.questionText || "").trim().toLowerCase();
    const isDuplicate = (interview.questions || []).some(
      (q) => String(q.questionText || "").trim().toLowerCase() === normalizedNew,
    );
    if (!result.shouldAsk || isDuplicate) {
      question.followUpGenerationStatus = "generated";
      await interview.save();
      return res.json({
        success: true,
        followUp: null,
        reason: isDuplicate ? "Skipped repetitive follow-up" : result.reason,
      });
    }
    const levels = ["beginner", "intermediate", "advanced"];
    const selectedLevel = levels.indexOf(activeDifficulty);
    const generatedLevel = levels.indexOf(result.difficulty);
    const maxStep = interview.adaptiveDifficultyEnabled === true ? Math.min(2, selectedLevel + 1) : selectedLevel;
    const boundedLevel =
      levels[
        Math.max(
          0,
          Math.min(
            maxStep,
            generatedLevel < 0 ? selectedLevel : generatedLevel,
          ),
        )
      ];
    if (interview.adaptiveDifficultyEnabled === true && boundedLevel !== session.currentDifficulty) {
      session.currentDifficulty = boundedLevel;
      if (typeof session.save === "function") {
        await session.save();
      }
    }
    const child = {
      questionText: result.questionText,
      category: question.category,
      difficulty: {
        beginner: "easy",
        intermediate: "medium",
        advanced: "hard",
      }[boundedLevel] || "medium",
      expectedKeywords: [],
      order: question.order + 0.5,
      parentQuestionId: question._id,
      isFollowUp: true,
      followUpReason: result.reason,
      followUpCount: children.length + 1,
      followUpAnswerId: answer._id,
      followUpGenerationStatus: "generated",
    };
    interview.questions.splice(
      interview.questions.findIndex(
        (q) => String(q._id) === String(question._id),
      ) + 1,
      0,
      child,
    );
    question.followUpGenerationStatus = "generated";
    interview.questions.forEach((q, index) => {
      q.order = index + 1;
    });
    await interview.save();
    res
      .status(201)
      .json({
        success: true,
        followUp: interview.questions.find(
          (q) => String(q.parentQuestionId) === String(question._id),
        ),
      });
  } catch {
    question.followUpGenerationStatus = "failed";
    await interview.save();
    res
      .status(503)
      .json({
        success: false,
        followUp: null,
        message:
          "Adaptive follow-up is unavailable. Your saved answer is safe.",
      });
  }
};

exports.getInterviewInsights = async (req: ExpressRequest, res: ExpressResponse) => {
  const sessions = await Session.find({
    userId: req.user._id,
    status: "completed",
  })
    .select(
      "interviewId status evaluationStatus completedAt createdAt overallScore skillEvaluation answers.questionId answers.answerText answers.aiScore answers.evaluationStatus answers.evaluation answers.skipped",
    )
    .sort({ completedAt: 1 })
    .populate({
      path: "interviewId",
      select: "jobTitle questionTypes questions",
    })
    .lean();
  const weaknesses: { topic: string }[] = analyzeRecurringWeaknesses(sessions);
  const comparisons = compareCompatibleSessions(sessions, {
    interviewType: req.query.interviewType,
    targetRole: req.query.targetRole,
    from: req.query.from,
    to: req.query.to,
  });
  const recommendations = await Promise.all(
    weaknesses.slice(0, 20).map(async (weakness) => {
      const terms = weakness.topic
        .split(/[^a-z0-9+#.]+/i)
        .filter((term) => term.length > 2)
        .slice(0, 8);
      const pattern = terms
        .map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        .join("|");
      let category;
      if (/sql|database|join|query/i.test(weakness.topic)) category = "sql";
      else if (/operating system|\bos\b|network|dbms|oop/i.test(weakness.topic))
        category = "core-cs";
      else if (
        /graph|dynamic program|\bdp\b|array|tree|algorithm|coding/i.test(
          weakness.topic,
        )
      )
        category = "dsa";
      const query = category
        ? {
            active: true,
            category,
            $or: [
              { title: { $regex: pattern, $options: "i" } },
              { topic: { $regex: pattern, $options: "i" } },
              { sheet: { $regex: pattern, $options: "i" } },
              { tags: { $regex: pattern, $options: "i" } },
            ],
          }
        : null;
      const resources = query
        ? await PracticeQuestion.find(query)
            .select(
              "title slug mode practiceType category sheet topic destinations",
            )
            .limit(5)
            .lean()
        : [];
      return {
        weakness: weakness.topic,
        resources: resources.map((resource) => ({
          id: resource._id,
          slug: resource.slug,
          title: resource.title,
          category: resource.category,
          sheet: resource.sheet,
          topic: resource.topic,
          resourceType:
            resource.mode === "INTERNAL"
              ? "internal-question"
              : "external-practice-link",
          destinations:
            resource.mode === "EXTERNAL"
              ? (resource.destinations || []).filter((entry) => {
                  try {
                    return new URL(entry.url).protocol === "https:";
                  } catch {
                    return false;
                  }
                })
              : [],
        })),
      };
    }),
  );
  res.json({
    success: true,
    data: { weaknesses, comparisons, recommendations },
  });
};
