const Session = require("../models/Session.model");
const Interview = require("../models/Interview.model");
const User = require("../models/User.model");
const AppError = require("../utils/AppError");
const {
  evaluateAnswer,
  generateAdaptiveFollowUp,
} = require("../services/ai.service");
const PracticeQuestion = require("../models/PracticeQuestion.model");
const {
  analyzeRecurringWeaknesses,
  compareCompatibleSessions,
} = require("../services/interviewInsights.service");
const { awardActivity } = require("../services/gamification.service");
const {
  enqueueSessionEvaluation,
  refreshEvaluationSummary,
} = require("../services/sessionEvaluationQueue");

exports.startSession = async (req, res, next) => {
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
    existingSession.lastActivityAt = new Date();
    await existingSession.save();
    return res
      .status(200)
      .json({ success: true, session: existingSession, interview, resumed: true });
  }

  interview.status = "in_progress";
  await interview.save();

  const session = await Session.create({
    userId: req.user._id,
    interviewId,
    answers: [],
    status: "started",
    startedAt: new Date(),
    lastActivityAt: new Date(),
    currentQuestionIndex: 0,
    remainingSeconds: (interview.durationMinutes || 30) * 60,
    currentDifficulty: interview.difficulty || "intermediate",
  });

  res.status(201).json({ success: true, session, interview });
};

exports.submitAnswer = async (req, res, next) => {
  const { questionId, answerText, timeTaken, skipped, currentQuestionIndex, remainingSeconds } = req.body;

  const session = await Session.findOne({
    _id: req.params.id,
    userId: req.user._id,
    status: { $in: ["started", "in_progress"] },
  });

  if (!session) return next(new AppError("Active session not found.", 404));

  const interview = await Interview.findById(session.interviewId);

  const question = interview.questions.id(questionId);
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
  if (Number.isFinite(remainingSeconds) && remainingSeconds >= 0) {
    session.remainingSeconds = Math.floor(remainingSeconds);
  }
  session.lastActivityAt = new Date();
  session.status = "in_progress";
  await session.save();

  res.status(200).json({ success: true, message: "Answer saved.", session });
};

exports.syncSessionState = async (req, res, next) => {
  const session = await Session.findOne({
    _id: req.params.id,
    userId: req.user._id,
    status: { $in: ["started", "in_progress"] },
  });
  if (!session) return next(new AppError("Active session not found.", 404));

  const { currentQuestionIndex, remainingSeconds } = req.body || {};
  if (Number.isInteger(currentQuestionIndex) && currentQuestionIndex >= 0) {
    session.currentQuestionIndex = currentQuestionIndex;
  }
  if (Number.isFinite(remainingSeconds) && remainingSeconds >= 0) {
    session.remainingSeconds = Math.floor(remainingSeconds);
  }
  session.lastActivityAt = new Date();
  await session.save();

  res.status(200).json({ success: true, session });
};

exports.completeSession = async (req, res, next) => {
  const session = await Session.findOne({
    _id: req.params.id,
    userId: req.user._id,
    status: { $in: ["started", "in_progress"] },
  });

  if (!session) return next(new AppError("Active session not found.", 404));

  const interview = await Interview.findById(session.interviewId);

  for (const question of interview.questions) {
    if (
      !session.answers.some(
        (a) => a.questionId.toString() === question._id.toString(),
      )
    ) {
      session.answers.push({
        questionId: question._id,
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

exports.getMySessions = async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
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

exports.getSessionById = async (req, res, next) => {
  const session = await Session.findOne({
    _id: req.params.id,
    userId: req.user._id,
  }).populate({
    path: "interviewId",
    select: "jobTitle company experienceLevel questions",
  });

  if (!session) return next(new AppError("Session not found.", 404));
  if (session.answers.some((answer) => answer.evaluationStatus === "pending")) {
    enqueueSessionEvaluation(session._id);
  }

  let historicalComparison = null;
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
        .populate({ path: "interviewId", select: "jobTitle questionTypes" })
        .lean();

      const targetTitle = String(session.interviewId?.jobTitle || "").toLowerCase().trim();
      const match = previous.find((entry) =>
        String(entry.interviewId?.jobTitle || "").toLowerCase().trim() === targetTitle,
      ) || previous[0];

      if (match) {
        historicalComparison = {
          previousSessionId: match._id,
          previousScore: match.overallScore,
          scoreDelta: session.overallScore - match.overallScore,
          previousDate: match.completedAt || match.createdAt,
          sameRole: String(match.interviewId?.jobTitle || "").toLowerCase().trim() === targetTitle,
        };
      }
    } catch {
      // Optional comparison; never fail session fetch
    }
  }

  res.status(200).json({ success: true, session, historicalComparison });
};

exports.updateAnswerNotes = async (req, res, next) => {
  const { notes, improvedAnswerDraft, bookmarked } = req.body;
  const session = await Session.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });
  if (!session) return next(new AppError("Session not found.", 404));
  const answer = session.answers.id(req.params.answerId);
  if (!answer) return next(new AppError("Answer not found.", 404));
  if (notes !== undefined) answer.notes = String(notes).slice(0, 5000);
  if (improvedAnswerDraft !== undefined)
    answer.improvedAnswerDraft = String(improvedAnswerDraft).slice(0, 10000);
  if (bookmarked !== undefined) answer.bookmarked = Boolean(bookmarked);
  await session.save();
  res.json({ success: true, answer });
};

exports.retryQuestion = async (req, res, next) => {
  const session = await Session.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });
  if (!session) return next(new AppError("Session not found.", 404));
  const answer = session.answers.id(req.params.answerId);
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
  const question = interview?.questions.id(answer.questionId);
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
  answer.retryAttempts.push(attempt);
  await session.save();
  res
    .status(attempt.evaluationStatus === "complete" ? 201 : 202)
    .json({ success: true, attempt });
};

exports.retryEvaluation = async (req, res, next) => {
  const session = await Session.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });
  if (!session) return next(new AppError("Session not found.", 404));
  const answer = session.answers.id(req.params.answerId);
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

exports.retryFailedEvaluations = async (req, res, next) => {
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

exports.flagAnswerFeedback = async (req, res, next) => {
  const session = await Session.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });
  if (!session) return next(new AppError("Session not found.", 404));
  const answer = session.answers.id(req.params.answerId);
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

exports.createAdaptiveFollowUp = async (req, res, next) => {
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
  const question = interview.questions.id(req.body.questionId);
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
      }[boundedLevel],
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

exports.getInterviewInsights = async (req, res) => {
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
  const weaknesses = analyzeRecurringWeaknesses(sessions);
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
