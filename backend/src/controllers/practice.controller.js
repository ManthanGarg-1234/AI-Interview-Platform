const mongoose = require("mongoose");
const AppError = require("../utils/AppError");
const PracticeQuestion = require("../models/PracticeQuestion.model");
const PracticeProgress = require("../models/PracticeProgress.model");
const SkillMastery = require("../models/SkillMastery.model");
const { awardActivity } = require("../services/gamification.service");
const { runChatCompletion, isGroqConfigured, DEFAULT_MODEL } = require("../services/aiClient");

const {
  categories,
  patternRules,
  challengeRules,
} = require("../services/practiceCatalog");
const { evaluateObjectiveAnswer } = require("../services/practiceAnswer");

const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const safeDestination = (destination) => {
  try {
    const parsed = new URL(destination.url);
    return parsed.protocol === "https:" && Boolean(destination.platform);
  } catch {
    return false;
  }
};

const matchesCollection = (question, rule, sheet) => {
  if (sheet === "challenges") return rule.test(question.sheet || "");
  const haystack = [
    question.title,
    question.sheet,
    question.topic,
    ...(question.tags || []),
  ].join(" ");
  return rule.test(haystack);
};

const COMPANY_NAMES = [
  "TCS",
  "Infosys",
  "Wipro",
  "Accenture",
  "Cognizant",
  "Capgemini",
  "Deloitte",
  "Amazon",
  "Microsoft",
  "Google",
];
const getCompanyStats = async (userId) => {
  const [questions, solvedRows] = await Promise.all([
    PracticeQuestion.find({
      active: true,
      "companyAssociations.0": { $exists: true },
    })
      .select("companyAssociations")
      .lean(),
    PracticeProgress.find({ userId, status: "solved" })
      .select("questionId")
      .lean(),
  ]);
  const solved = new Set(solvedRows.map((row) => String(row.questionId)));
  const byCompany = new Map(
    COMPANY_NAMES.map((company) => [company, { total: 0, completed: 0 }]),
  );
  for (const question of questions)
    for (const association of question.companyAssociations || []) {
      const stats = byCompany.get(association.company);
      if (stats) {
        stats.total += 1;
        if (solved.has(String(question._id))) stats.completed += 1;
      }
    }
  const unique = new Map(
    questions.map((question) => [String(question._id), question]),
  );
  const total = unique.size;
  const completed = [...unique.keys()].filter((id) => solved.has(id)).length;
  return { byName: byCompany, total, completed };
};

const getCollectionStats = async (userId) => {
  const [questions, solvedRows] = await Promise.all([
    PracticeQuestion.find({ active: true, category: "dsa" })
      .select("title sheet topic tags")
      .lean(),
    PracticeProgress.find({ userId, status: "solved" })
      .select("questionId")
      .lean(),
  ]);
  const solvedIds = new Set(solvedRows.map((row) => String(row.questionId)));
  const output = { patterns: new Map(), challenges: new Map() };
  for (const [name, rule] of Object.entries(patternRules)) {
    const matches = questions.filter((question) =>
      matchesCollection(question, rule, "patterns"),
    );
    output.patterns.set(name, {
      total: matches.length,
      completed: matches.filter((question) =>
        solvedIds.has(String(question._id)),
      ).length,
    });
  }
  for (const [name, rule] of Object.entries(challengeRules)) {
    const matches = questions.filter((question) =>
      matchesCollection(question, rule, "challenges"),
    );
    output.challenges.set(name, {
      total: matches.length,
      completed: matches.filter((question) =>
        solvedIds.has(String(question._id)),
      ).length,
    });
  }
  const uniqueStats = (rules) => {
    const matches = questions.filter((question) =>
      Object.values(rules).some((rule) =>
        matchesCollection(
          question,
          rule,
          rules === patternRules ? "patterns" : "challenges",
        ),
      ),
    );
    return {
      total: matches.length,
      completed: matches.filter((question) =>
        solvedIds.has(String(question._id)),
      ).length,
    };
  };
  output.totals = {
    patterns: uniqueStats(patternRules),
    challenges: uniqueStats(challengeRules),
  };
  return output;
};

exports.getCategories = async (req, res) => {
  const [counts, solved, collectionStats, companyByName] = await Promise.all([
    PracticeQuestion.aggregate([
      { $match: { active: true } },
      { $group: { _id: "$category", total: { $sum: 1 } } },
    ]),
    PracticeProgress.aggregate([
      { $match: { userId: req.user._id, status: "solved" } },
      { $group: { _id: "$questionId" } },
      {
        $lookup: {
          from: "practicequestions",
          localField: "_id",
          foreignField: "_id",
          as: "question",
        },
      },
      { $unwind: "$question" },
      { $group: { _id: "$question.category", total: { $sum: 1 } } },
    ]),
    getCollectionStats(req.user._id),
    getCompanyStats(req.user._id),
  ]);
  const totals = new Map(counts.map((item) => [item._id, item.total]));
  const solvedTotals = new Map(solved.map((item) => [item._id, item.total]));
  const result = categories.map(([id, name, description, icon, sheets]) => {
    const collection =
      id === "patterns"
        ? collectionStats.patterns
        : id === "challenges"
          ? collectionStats.challenges
          : null;
    const virtualStats = collection ? collectionStats.totals[id] : null;
    const total =
      id === "company"
        ? companyByName.total
        : (virtualStats?.total ?? totals.get(id) ?? 0);
    const completed =
      id === "company"
        ? companyByName.completed
        : (virtualStats?.completed ?? solvedTotals.get(id) ?? 0);
    const collectionByName =
      id === "company" ? companyByName.byName : collection || new Map();
    const sheetRows = sheets.map((title) => {
      const stats = collectionByName.get(title);
      return { title, ...(stats || {}) };
    });
    return {
      id,
      name,
      description,
      icon,
      sheets: sheetRows,
      sheetCount: sheets.length,
      total,
      completed,
      progress: total ? Math.round((completed / total) * 100) : 0,
    };
  });
  res.json({ success: true, data: result });
};

exports.getDashboard = async (req, res) => {
  const [total, grouped, bookmarks, categoriesData, recent] = await Promise.all(
    [
      PracticeQuestion.countDocuments({ active: true }),
      PracticeProgress.aggregate([
        { $match: { userId: req.user._id } },
        {
          $group: {
            _id: null,
            attempted: {
              $sum: {
                $cond: [
                  { $in: ["$status", ["attempted", "solved", "revision"]] },
                  1,
                  0,
                ],
              },
            },
            solved: { $sum: { $cond: [{ $eq: ["$status", "solved"] }, 1, 0] } },
          },
        },
      ]),
      PracticeProgress.countDocuments({
        userId: req.user._id,
        bookmarked: true,
      }),
      exports.getCategoriesData(req.user._id),
      PracticeProgress.findOne({
        userId: req.user._id,
        status: { $ne: "not_started" },
      })
        .sort("-lastActiveAt")
        .populate("questionId")
        .lean(),
    ],
  );
  const progress = grouped[0] || { attempted: 0, solved: 0 };
  res.json({
    success: true,
    data: {
      total,
      attempted: progress.attempted,
      solved: progress.solved,
      remaining: Math.max(total - progress.solved, 0),
      bookmarked: bookmarks,
      completion: total ? Math.round((progress.solved / total) * 100) : 0,
      categories: categoriesData,
      resume: recent?.questionId || null,
    },
  });
};

exports.getCategoriesData = async (userId) => {
  const [totals, solved, collectionStats, companyStats] = await Promise.all([
    PracticeQuestion.aggregate([
      { $match: { active: true } },
      { $group: { _id: "$category", total: { $sum: 1 } } },
    ]),
    PracticeProgress.aggregate([
      { $match: { userId, status: "solved" } },
      {
        $lookup: {
          from: "practicequestions",
          localField: "questionId",
          foreignField: "_id",
          as: "question",
        },
      },
      { $unwind: "$question" },
      { $group: { _id: "$question.category", total: { $sum: 1 } } },
    ]),
    getCollectionStats(userId),
    getCompanyStats(userId),
  ]);
  const totalMap = new Map(totals.map((row) => [row._id, row.total]));
  const solvedMap = new Map(solved.map((row) => [row._id, row.total]));
  return categories.map(([id, name, description, icon, sheets]) => {
    const collection =
      id === "patterns"
        ? collectionStats.patterns
        : id === "challenges"
          ? collectionStats.challenges
          : null;
    const virtualStats = collection ? collectionStats.totals[id] : null;
    const total =
      id === "company"
        ? companyStats.total
        : (virtualStats?.total ?? totalMap.get(id) ?? 0);
    const completed =
      id === "company"
        ? companyStats.completed
        : (virtualStats?.completed ?? solvedMap.get(id) ?? 0);
    return {
      id,
      name,
      description,
      icon,
      sheetCount: sheets.length,
      total,
      completed,
      progress: total ? Math.round((completed / total) * 100) : 0,
    };
  });
};

exports.getQuestions = async (req, res) => {
  const {
    category,
    sheet,
    topic,
    difficulty,
    status,
    search,
    bookmarked,
    platform,
    page = "1",
    limit = "20",
  } = req.query;
  const pageNumber = Number(page);
  const pageSize = Number(limit);
  if (
    !Number.isInteger(pageNumber) ||
    pageNumber < 1 ||
    !Number.isInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > 100
  )
    return res
      .status(400)
      .json({ success: false, message: "Invalid pagination parameters." });
  const virtualCategory = category === "patterns" || category === "challenges";
  const companyCategory = category === "company";
  const filter = { active: true };
  if (virtualCategory) filter.category = "dsa";
  for (const field of ["category", "sheet", "topic", "difficulty"]) {
    if (
      !req.query[field] ||
      ((virtualCategory || companyCategory) && field === "category")
    )
      continue;
    if (virtualCategory && field === "sheet") continue;
    if (companyCategory && field === "sheet") continue;
    filter[field] = req.query[field];
  }
  if (companyCategory) {
    if (sheet && !COMPANY_NAMES.includes(sheet))
      return res
        .status(400)
        .json({ success: false, message: "Unknown company collection." });
    filter["companyAssociations.company"] = sheet
      ? sheet
      : { $in: COMPANY_NAMES };
  }
  if (category === "patterns" || category === "challenges") {
    const definitions = category === "patterns" ? patternRules : challengeRules;
    const selectedRule = sheet ? definitions[sheet] : null;
    const rules = selectedRule
      ? [[sheet, selectedRule]]
      : Object.entries(definitions);
    const clauses = rules.map(([, rule]) =>
      category === "challenges"
        ? {
            sheet: {
              $regex: rule.source,
              $options: rule.flags.includes("i") ? "i" : "",
            },
          }
        : {
            $or: [
              {
                title: {
                  $regex: rule.source,
                  $options: rule.flags.includes("i") ? "i" : "",
                },
              },
              {
                sheet: {
                  $regex: rule.source,
                  $options: rule.flags.includes("i") ? "i" : "",
                },
              },
              {
                topic: {
                  $regex: rule.source,
                  $options: rule.flags.includes("i") ? "i" : "",
                },
              },
              {
                tags: {
                  $regex: rule.source,
                  $options: rule.flags.includes("i") ? "i" : "",
                },
              },
            ],
          },
    );
    const collectionMatches =
      category === "challenges"
        ? clauses
        : clauses.flatMap((clause) => clause.$or);
    filter.$and = [{ $or: collectionMatches }];
    if (sheet && !selectedRule) filter.$and.push({ _id: { $exists: false } });
  }
  if (platform) filter["destinations.platform"] = String(platform).slice(0, 80);
  if (search) {
    const query = escapeRegex(String(search).slice(0, 100));
    filter.$or = [
      { title: { $regex: query, $options: "i" } },
      { topic: { $regex: query, $options: "i" } },
      { tags: { $regex: query, $options: "i" } },
    ];
  }
  let progressFilter = { userId: req.user._id };
  if (status && status !== "all") {
    const statuses = {
      not_started: "not_started",
      attempted: "attempted",
      solved: "solved",
      revision: "revision",
    };
    if (!statuses[status])
      return res
        .status(400)
        .json({ success: false, message: "Invalid status filter." });
    if (status === "not_started") {
      const started = await PracticeProgress.find({
        ...progressFilter,
        status: { $ne: "not_started" },
      })
        .select("questionId")
        .lean();
      filter._id = { $nin: started.map((entry) => entry.questionId) };
    } else {
      const entries = await PracticeProgress.find({ ...progressFilter, status })
        .select("questionId")
        .lean();
      filter._id = { $in: entries.map((entry) => entry.questionId) };
    }
  }
  if (bookmarked === "true") {
    const entries = await PracticeProgress.find({
      ...progressFilter,
      bookmarked: true,
    })
      .select("questionId")
      .lean();
    const existing = filter._id || {};
    filter._id = { ...existing, $in: entries.map((entry) => entry.questionId) };
  }
  const [questions, total] = await Promise.all([
    PracticeQuestion.find(filter)
      .sort({ category: 1, sheet: 1, title: 1 })
      .skip((pageNumber - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    PracticeQuestion.countDocuments(filter),
  ]);
  const entries = await PracticeProgress.find({
    userId: req.user._id,
    questionId: { $in: questions.map((q) => q._id) },
  }).lean();
  const progressMap = new Map(
    entries.map((entry) => [String(entry.questionId), entry]),
  );
  res.json({
    success: true,
    data: questions.map((question) => {
      const progress = progressMap.get(String(question._id));
      const destinations = (question.destinations || []).filter(
        safeDestination,
      );
      return {
        ...question,
        destinations,
        progress: {
          status: progress?.status || "not_started",
          bookmarked: progress?.bookmarked || false,
          notes: progress?.notes || "",
        },
      };
    }),
    pagination: {
      page: pageNumber,
      limit: pageSize,
      total,
      pages: Math.ceil(total / pageSize),
    },
  });
};

exports.updateProgress = async (req, res, next) => {
  const { id } = req.params;
  const { status, bookmarked, notes, approachNotes, timeComplexity, spaceComplexity, selfAssessment } = req.body;
  if (!mongoose.isValidObjectId(id))
    return next(new AppError("Question not found.", 404));
  if (
    status !== undefined &&
    !["not_started", "attempted", "solved", "revision"].includes(status)
  )
    return next(new AppError("Invalid question status.", 400));
  if (bookmarked !== undefined && typeof bookmarked !== "boolean")
    return next(new AppError("Bookmark must be a boolean.", 400));
  if (notes !== undefined && (typeof notes !== "string" || notes.length > 5000))
    return next(new AppError("Notes must be 5000 characters or fewer.", 400));
  if (approachNotes !== undefined && (typeof approachNotes !== "string" || approachNotes.length > 5000))
    return next(new AppError("Approach notes must be 5000 characters or fewer.", 400));
  if (timeComplexity !== undefined && (typeof timeComplexity !== "string" || timeComplexity.length > 100))
    return next(new AppError("Time complexity must be 100 characters or fewer.", 400));
  if (spaceComplexity !== undefined && (typeof spaceComplexity !== "string" || spaceComplexity.length > 100))
    return next(new AppError("Space complexity must be 100 characters or fewer.", 400));
  if (
    selfAssessment !== undefined &&
    !["confident", "unsure", "needs_review"].includes(selfAssessment)
  )
    return next(new AppError("Invalid self-assessment.", 400));
  const question = await PracticeQuestion.findOne({
    _id: id,
    active: true,
  }).select("_id mode practiceType difficulty category sheet topic");
  if (!question) return next(new AppError("Question not found.", 404));

  const existingProgress = await PracticeProgress.findOne({
    userId: req.user._id,
    questionId: question._id,
  }).select("status isCorrect xpAwarded");

  if (question.mode === "INTERNAL" && status === "solved") {
    if (
      question.practiceType === "conceptual" &&
      selfAssessment !== "confident"
    )
      return next(
        new AppError(
          "Reveal the reference answer and assess yourself before marking this question solved.",
          400,
        ),
      );
    if (
      ["single_choice", "multiple_choice", "numeric"].includes(
        question.practiceType,
      )
    ) {
      if (!existingProgress?.isCorrect)
        return next(
          new AppError(
            "Submit a correct answer before marking this question solved.",
            400,
          ),
        );
    }
  }
  const update = { lastActiveAt: new Date() };
  if (selfAssessment !== undefined) {
    if (question.mode !== "INTERNAL" || question.practiceType !== "conceptual")
      return next(
        new AppError(
          "Self-assessment is available for conceptual practice questions.",
          400,
        ),
      );
    update.selfAssessment = selfAssessment;
    update.evaluationType = "self_report";
    update.status =
      selfAssessment === "confident"
        ? "solved"
        : selfAssessment === "needs_review"
          ? "revision"
          : "attempted";
  } else if (status !== undefined) update.status = status;
  if (bookmarked !== undefined) update.bookmarked = bookmarked;
  if (notes !== undefined) update.notes = notes;
  if (approachNotes !== undefined) update.approachNotes = approachNotes;
  if (timeComplexity !== undefined) update.timeComplexity = timeComplexity;
  if (spaceComplexity !== undefined) update.spaceComplexity = spaceComplexity;
  if (update.status === "revision") {
    update.nextReviewAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    update.srStatus = "active";
  }

  const isNewlySolved =
    update.status === "solved" &&
    existingProgress?.status !== "solved" &&
    !existingProgress?.xpAwarded;

  if (isNewlySolved) {
    update.xpAwarded = true;
  }

  const entry = await PracticeProgress.findOneAndUpdate(
    { userId: req.user._id, questionId: question._id },
    {
      $set: update,
      ...(update.status === "revision" ? { $inc: { mistakeCount: 1 } } : {}),
      $setOnInsert: { userId: req.user._id, questionId: question._id },
    },
    { upsert: true, returnDocument: 'after', runValidators: true },
  );

  // Adaptive Learning: update SkillMastery for topic
  const topicName = question.sheet || question.topic;
  if (topicName && (update.status === "solved" || update.status === "revision" || update.status === "attempted")) {
    const domain = question.category === "dsa" ? "dsa" : question.category === "sql" ? "sql" : "core_cs";
    const existingMastery = await SkillMastery.findOne({ userId: req.user._id, domain, topic: topicName }).lean();
    const baseScore = existingMastery?.masteryScore ?? 45;
    const delta = update.status === "solved" ? 12 : update.status === "revision" ? -10 : 3;
    const nextScore = Math.max(10, Math.min(100, baseScore + delta));
    const recommendedDifficulty = nextScore >= 80 ? "Hard" : nextScore >= 55 ? "Medium" : "Easy";
    const nextReviewAt = update.status === "revision"
      ? new Date(Date.now() + 24 * 60 * 60 * 1000)
      : update.status === "solved"
        ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        : new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);

    await SkillMastery.findOneAndUpdate(
      { userId: req.user._id, domain, topic: topicName },
      {
        $set: {
          masteryScore: nextScore,
          recommendedDifficulty,
          lastPracticedAt: new Date(),
          nextReviewAt,
        },
        $inc: {
          attempts: 1,
          mistakes: update.status === "revision" ? 1 : 0,
        },
      },
      { upsert: true, returnDocument: 'after' }
    ).catch(() => {});
  }

  let gamification = null;
  if (isNewlySolved) {
    const diffBonus =
      question.difficulty === "Hard"
        ? 40
        : question.difficulty === "Medium"
          ? 25
          : 15;
    gamification = await awardActivity({
      userId: req.user._id,
      xpEarned: diffBonus,
      source: "practice_solve",
    });
  } else if (update.status === "attempted" && !existingProgress) {
    gamification = await awardActivity({
      userId: req.user._id,
      xpEarned: 5,
      source: "practice_attempt",
    });
  }

  res.json({
    success: true,
    data: {
      status: entry.status,
      bookmarked: entry.bookmarked,
      notes: entry.notes,
      gamification,
    },
  });
};

exports.submitAnswer = async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id))
    return next(new AppError("Question not found.", 404));
  const question = await PracticeQuestion.findOne({
    _id: id,
    active: true,
    mode: "INTERNAL",
  }).select("+answerKey +explanation difficulty practiceType options numericTolerance");
  if (!question)
    return next(
      new AppError(
        "Question not found or does not accept an objective answer.",
        404,
      ),
    );
  const evaluated = evaluateObjectiveAnswer(question, req.body?.answer);
  if (evaluated.error) return next(new AppError(evaluated.error, 400));
  const { isCorrect, cleanAnswer } = evaluated;

  const existingProgress = await PracticeProgress.findOne({
    userId: req.user._id,
    questionId: question._id,
  }).select("xpAwarded");

  const shouldAwardSolveXp = isCorrect && !existingProgress?.xpAwarded;

  const setFields = {
    status: isCorrect ? "solved" : "attempted",
    lastAnswer: cleanAnswer,
    isCorrect,
    evaluationType: "objective",
    answerRevealed: true,
    answeredAt: new Date(),
    lastActiveAt: new Date(),
  };
  if (shouldAwardSolveXp) setFields.xpAwarded = true;

  const progress = await PracticeProgress.findOneAndUpdate(
    { userId: req.user._id, questionId: question._id },
    {
      $set: setFields,
      $inc: { attemptCount: 1 },
      $setOnInsert: { userId: req.user._id, questionId: question._id },
    },
    { upsert: true, returnDocument: 'after', runValidators: true },
  );

  const xpEarned = shouldAwardSolveXp
    ? question.difficulty === "Hard"
      ? 40
      : question.difficulty === "Medium"
        ? 25
        : 15
    : 5;

  const gamification = await awardActivity({
    userId: req.user._id,
    xpEarned,
    source: isCorrect ? "practice_objective_solve" : "practice_objective_attempt",
  });

  res.json({
    success: true,
    data: {
      correct: isCorrect,
      explanation: question.explanation,
      answer: question.answerKey,
      progress: {
        status: progress.status,
        attemptCount: progress.attemptCount,
      },
      gamification,
    },
  });
};

exports.revealAnswer = async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id))
    return next(new AppError("Question not found.", 404));
  const question = await PracticeQuestion.findOne({
    _id: id,
    active: true,
    mode: "INTERNAL",
    practiceType: "conceptual",
  }).select("+referenceAnswer +explanation");
  if (!question)
    return next(
      new AppError(
        "Question not found or does not have a reference answer.",
        404,
      ),
    );
  const progress = await PracticeProgress.findOneAndUpdate(
    { userId: req.user._id, questionId: question._id },
    {
      $set: {
        answerRevealed: true,
        status: "attempted",
        lastActiveAt: new Date(),
      },
      $setOnInsert: { userId: req.user._id, questionId: question._id },
    },
    { upsert: true, returnDocument: 'after', runValidators: true },
  );
  res.json({
    success: true,
    data: {
      referenceAnswer: question.referenceAnswer,
      explanation: question.explanation,
      progress: {
        status: progress.status,
        selfAssessment: progress.selfAssessment,
      },
    },
  });
};

exports.getQuestionHint = async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    return next(new AppError("Question not found.", 404));
  }
  const question = await PracticeQuestion.findOne({ _id: id, active: true })
    .select("title category sheet topic difficulty tags")
    .lean();
  if (!question) return next(new AppError("Question not found.", 404));

  await PracticeProgress.findOneAndUpdate(
    { userId: req.user._id, questionId: question._id },
    {
      $inc: { aiHintsUsed: 1 },
      $set: { lastActiveAt: new Date() },
      $setOnInsert: { userId: req.user._id, questionId: question._id, status: "attempted" },
    },
    { upsert: true }
  );

  if (!isGroqConfigured()) {
    return res.status(200).json({
      success: true,
      hint: {
        intuition: `Focus on the core ${question.topic || question.sheet} pattern (${(question.tags || []).join(', ') || question.difficulty}).`,
        approachSteps: [
          'Clarify constraints and edge cases (empty input, duplicates, bounds).',
          'Start with a brute-force baseline, then identify repeated work to optimize.',
          'Verify time and space complexity against constraints.',
        ],
        targetComplexity: 'Aim for optimal time/space trade-off for this pattern.',
        source: 'deterministic',
      },
    });
  }

  try {
    const response = await runChatCompletion(
      {
        model: process.env.GROQ_MODEL || DEFAULT_MODEL,
        temperature: 0.3,
        max_tokens: 450,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content: 'Provide a conceptual DSA hint WITHOUT giving full copy-paste code. Return JSON: {"intuition":"string","approachSteps":["string"],"targetComplexity":"string"}',
          },
          {
            role: 'user',
            content: JSON.stringify({
              title: question.title,
              sheet: question.sheet,
              topic: question.topic,
              difficulty: question.difficulty,
              tags: question.tags,
            }),
          },
        ],
      },
      { attempts: 2, operation: 'practice_hint' }
    );
    const parsed = JSON.parse(response.choices?.[0]?.message?.content || '{}');
    return res.status(200).json({
      success: true,
      hint: {
        intuition: String(parsed.intuition || `Think about ${question.topic}.`),
        approachSteps: Array.isArray(parsed.approachSteps) ? parsed.approachSteps.slice(0, 4) : [],
        targetComplexity: String(parsed.targetComplexity || ''),
        source: 'ai',
      },
    });
  } catch {
    return res.status(200).json({
      success: true,
      hint: {
        intuition: `Break down "${question.title}" using ${question.topic || question.sheet} fundamentals.`,
        approachSteps: ['Identify the state or invariant you need to maintain.', 'Analyze edge cases and complexity.'],
        targetComplexity: 'Check constraints to determine O(N) or O(N log N) feasibility.',
        source: 'fallback',
      },
    });
  }
};

exports.getDsaAnalytics = async (req, res) => {
  const [masteryRows, revisionCount, solvedDsaRows] = await Promise.all([
    SkillMastery.find({ userId: req.user._id }).sort({ masteryScore: 1 }).lean(),
    PracticeProgress.countDocuments({ userId: req.user._id, status: "revision" }),
    PracticeProgress.find({ userId: req.user._id, status: "solved" })
      .populate({ path: "questionId", select: "category sheet difficulty" })
      .lean(),
  ]);

  const dsaSolved = solvedDsaRows.filter((r) => r.questionId?.category === "dsa");
  const byDifficulty = { Easy: 0, Medium: 0, Hard: 0 };
  for (const row of dsaSolved) {
    const diff = row.questionId?.difficulty;
    if (byDifficulty[diff] !== undefined) byDifficulty[diff] += 1;
  }

  const weakTopics = masteryRows
    .filter((m) => m.masteryScore < 65 || m.mistakes > 0)
    .slice(0, 6);

  res.status(200).json({
    success: true,
    analytics: {
      dsaSolvedCount: dsaSolved.length,
      byDifficulty,
      revisionNeededCount: revisionCount,
      weakTopics,
      topicMastery: masteryRows,
    },
  });
};
