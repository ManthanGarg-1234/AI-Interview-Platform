const mongoose = require('mongoose');
const TechnicalAssessment = require('../models/TechnicalAssessment.model');
const SkillMastery = require('../models/SkillMastery.model');
const AppError = require('../utils/AppError');
const { SUBJECTS, selectQuestions } = require('../services/assessmentBank.service');
const { awardActivity } = require('../services/gamification.service');

exports.getSubjects = async (req, res) => {
  const completed = await TechnicalAssessment.find({
    userId: req.user._id,
    status: 'completed',
  })
    .sort({ completedAt: -1 })
    .select('subject accuracy score completedAt')
    .lean();

  const subjects = SUBJECTS.map((subject) => {
    const attempts = completed.filter((a) => a.subject === subject);
    const latest = attempts[0] || null;
    const avgAccuracy = attempts.length
      ? Math.round(attempts.reduce((s, a) => s + (a.accuracy || 0), 0) / attempts.length)
      : null;
    return {
      subject,
      attempts: attempts.length,
      latestAccuracy: latest?.accuracy ?? null,
      averageAccuracy: avgAccuracy,
      lastAttemptAt: latest?.completedAt ?? null,
    };
  });

  res.status(200).json({ success: true, subjects });
};

exports.startAssessment = async (req, res, next) => {
  const { subject, difficulty = 'Intermediate', durationMinutes = 15 } = req.body || {};
  if (!SUBJECTS.includes(subject)) {
    return next(new AppError('Invalid assessment subject.', 400));
  }
  if (!['Beginner', 'Intermediate', 'Advanced'].includes(difficulty)) {
    return next(new AppError('Invalid difficulty level.', 400));
  }

  const selected = selectQuestions({ subject, difficulty, count: 4 });
  if (!selected.length) {
    return next(new AppError('No assessment questions available for this subject.', 404));
  }

  const assessment = await TechnicalAssessment.create({
    userId: req.user._id,
    subject,
    difficulty,
    durationMinutes: Math.max(5, Math.min(60, Number(durationMinutes) || 15)),
    status: 'in_progress',
    questions: selected,
    startedAt: new Date(),
  });

  // Strip answer keys & explanations before sending to candidate
  const safeQuestions = assessment.questions.map((q, index) => ({
    index,
    questionText: q.questionText,
    topic: q.topic,
    difficulty: q.difficulty,
    options: q.options,
  }));

  res.status(201).json({
    success: true,
    assessment: {
      _id: assessment._id,
      subject: assessment.subject,
      difficulty: assessment.difficulty,
      durationMinutes: assessment.durationMinutes,
      startedAt: assessment.startedAt,
      questions: safeQuestions,
    },
  });
};

exports.submitAssessment = async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(new AppError('Invalid assessment ID.', 400));
  }

  const assessment = await TechnicalAssessment.findOne({
    _id: req.params.id,
    userId: req.user._id,
  }).select('+questions.correctIndex +questions.explanation');

  if (!assessment) return next(new AppError('Assessment not found.', 404));
  if (assessment.status === 'completed') {
    return next(new AppError('This assessment has already been submitted.', 409));
  }

  const submittedMap = new Map();
  for (const row of Array.isArray(req.body?.answers) ? req.body.answers : []) {
    if (Number.isInteger(row?.questionIndex)) {
      submittedMap.set(row.questionIndex, Number.isInteger(row.selectedIndex) ? row.selectedIndex : null);
    }
  }

  let correctCount = 0;
  const weakTopicSet = new Set();
  const gradedAnswers = [];
  const review = [];

  assessment.questions.forEach((q, idx) => {
    const selectedIndex = submittedMap.has(idx) ? submittedMap.get(idx) : null;
    const isCorrect = selectedIndex === q.correctIndex;
    if (isCorrect) correctCount += 1;
    else weakTopicSet.add(q.topic);

    gradedAnswers.push({ questionIndex: idx, selectedIndex, isCorrect });
    review.push({
      questionIndex: idx,
      questionText: q.questionText,
      topic: q.topic,
      options: q.options,
      selectedIndex,
      correctIndex: q.correctIndex,
      isCorrect,
      explanation: q.explanation,
    });
  });

  const total = assessment.questions.length || 1;
  const accuracy = Math.round((correctCount / total) * 100);
  const weakTopics = [...weakTopicSet];

  assessment.answers = gradedAnswers;
  assessment.score = accuracy;
  assessment.accuracy = accuracy;
  assessment.weakTopics = weakTopics;
  assessment.status = 'completed';
  assessment.completedAt = new Date();
  await assessment.save();

  // Integrate weak topics into SkillMastery
  for (const topic of weakTopics) {
    await SkillMastery.findOneAndUpdate(
      { userId: req.user._id, domain: assessment.subject === 'SQL' ? 'sql' : 'core_cs', topic },
      {
        $set: { lastPracticedAt: new Date(), nextReviewAt: new Date(Date.now() + 24 * 60 * 60 * 1000) },
        $inc: { attempts: 1, mistakes: 1 },
        $setOnInsert: { masteryScore: 40, recommendedDifficulty: assessment.difficulty },
      },
      { upsert: true }
    ).catch(() => {});
  }

  const gamification = await awardActivity({
    userId: req.user._id,
    xpEarned: accuracy >= 75 ? 40 : 20,
    source: 'technical_assessment',
  }).catch(() => null);

  res.status(200).json({
    success: true,
    result: {
      _id: assessment._id,
      subject: assessment.subject,
      difficulty: assessment.difficulty,
      score: accuracy,
      accuracy,
      correctCount,
      totalQuestions: total,
      weakTopics,
      review,
      completedAt: assessment.completedAt,
    },
    gamification,
  });
};

exports.getHistory = async (req, res) => {
  const assessments = await TechnicalAssessment.find({
    userId: req.user._id,
    status: 'completed',
  })
    .sort({ completedAt: -1 })
    .limit(20)
    .select('subject difficulty score accuracy weakTopics completedAt')
    .lean();

  res.status(200).json({ success: true, assessments });
};
