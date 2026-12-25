import type { Request as ExpressRequest, Response as ExpressResponse, NextFunction as ExpressNextFunction } from 'express';
import type { Model, Types } from 'mongoose';

type AssessmentSubject = 'DBMS' | 'Operating Systems' | 'Computer Networks' | 'OOP' | 'SQL' | 'System Design';
type AssessmentQuestion = {
  questionText: string;
  topic: string;
  difficulty: string;
  options: string[];
  correctIndex: number;
  explanation: string;
};
type AssessmentAnswer = { questionIndex: number; selectedIndex: number | null; isCorrect: boolean };
type TechnicalAssessmentRecord = {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  subject: AssessmentSubject;
  difficulty: string;
  durationMinutes: number;
  status: string;
  questions: AssessmentQuestion[];
  answers: AssessmentAnswer[];
  score: number | null;
  accuracy: number | null;
  weakTopics: string[];
  startedAt: Date;
  expiresAt?: Date | null;
  completedAt?: Date | null;
};
type QuestionBankItem = { topic: string };
type GradedAnswer = { questionIndex: number; selectedIndex: number | null; isCorrect: boolean };
type ReviewAnswer = {
  questionIndex: number;
  questionText: string;
  topic: string;
  options: string[];
  selectedIndex: number | null;
  correctIndex: number;
  isCorrect: boolean;
  explanation: string;
};

const mongoose = require('mongoose');
const TechnicalAssessment: Model<TechnicalAssessmentRecord> = require('../models/TechnicalAssessment.model');
const SkillMastery = require('../models/SkillMastery.model');
const AppError = require('../utils/AppError');
const assessmentBank = require('../services/assessmentBank.service');
const SUBJECTS: AssessmentSubject[] = assessmentBank.SUBJECTS;
const QUESTION_BANK: Partial<Record<AssessmentSubject, QuestionBankItem[]>> = assessmentBank.QUESTION_BANK;
const selectQuestions: (input: { subject: AssessmentSubject; difficulty: string; topics: string[]; count: number }) => AssessmentQuestion[] =
  assessmentBank.selectQuestions;
const validateQuestionBank = assessmentBank.validateQuestionBank;
const { generateAssessmentQuestions } = require('../services/assessmentGeneration.service');
const { awardActivity } = require('../services/gamification.service');

exports.getSubjects = async (req: ExpressRequest, res: ExpressResponse) => {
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
    const pool = QUESTION_BANK[subject] || [];
    const topics = [...new Set(pool.map((q) => q.topic))].sort();
    const topicAnalytics = topics.map((topic) => {
      const topicAttempts = attempts.filter((attempt) =>
        Array.isArray(attempt.weakTopics) && attempt.weakTopics.includes(topic),
      );
      return {
        topic,
        weakAttemptCount: topicAttempts.length,
      };
    });
    const difficultyBreakdown = ['Beginner', 'Intermediate', 'Advanced'].map((difficulty) => ({
      difficulty,
      attempts: attempts.filter((attempt) => attempt.difficulty === difficulty).length,
    }));
    return {
      subject,
      topics,
      topicCounts: Object.fromEntries(topics.map((topic) => [
        topic,
        pool.filter((q) => q.topic === topic).length,
      ])),
      availableQuestionCounts: [4, 6, 8].filter((count) => pool.length >= count),
      attempts: attempts.length,
      latestAccuracy: latest?.accuracy ?? null,
      averageAccuracy: avgAccuracy,
      lastAttemptAt: latest?.completedAt ?? null,
      difficultyBreakdown,
      topicAnalytics,
    };
  });

  res.status(200).json({
    success: true,
    subjects,
    questionQuality: validateQuestionBank(),
  });
};

exports.startAssessment = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const {
    subject,
    difficulty = 'Intermediate',
    durationMinutes,
    topics = [],
    questionCount = 4,
  } = req.body || {};
  if (!SUBJECTS.includes(subject)) {
    return next(new AppError('Invalid assessment subject.', 400));
  }
  if (!['Beginner', 'Intermediate', 'Advanced'].includes(difficulty)) {
    return next(new AppError('Invalid difficulty level.', 400));
  }
  if (![4, 6, 8].includes(Number(questionCount))) {
    return next(new AppError('Question count must be 4, 6, or 8.', 400));
  }
  if (!Array.isArray(topics) || topics.some((topic) => typeof topic !== 'string')) {
    return next(new AppError('Topics must be an array of topic names.', 400));
  }

  let selected = selectQuestions({
    subject,
    difficulty,
    topics,
    count: Number(questionCount),
  });
  if (selected.length < Number(questionCount)) {
    selected = await generateAssessmentQuestions({
      subject,
      difficulty,
      topics,
      count: Number(questionCount),
    });
  }

  const resolvedDuration = durationMinutes
    ? Math.max(5, Math.min(60, Number(durationMinutes) || 15))
    : Number(questionCount) * 2;
  const startedAt = new Date();

  const assessment = await TechnicalAssessment.create({
    userId: req.user._id,
    subject,
    difficulty,
    durationMinutes: resolvedDuration,
    status: 'in_progress',
    questions: selected,
    startedAt,
    expiresAt: new Date(startedAt.getTime() + resolvedDuration * 60 * 1000),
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
      topics: topics.length ? topics : ['All topics'],
      questionCount: assessment.questions.length,
      durationMinutes: assessment.durationMinutes,
      startedAt: assessment.startedAt,
      questions: safeQuestions,
    },
  });
};

exports.submitAssessment = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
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
  const expiresAt = assessment.expiresAt
    ? new Date(assessment.expiresAt)
    : assessment.startedAt
      ? new Date(new Date(assessment.startedAt).getTime() + (assessment.durationMinutes || 15) * 60 * 1000)
      : null;
  if (expiresAt && expiresAt.getTime() <= Date.now()) {
    return next(new AppError('The assessment deadline has passed.', 410));
  }

  const submittedMap = new Map<number, number | null>();
  for (const row of Array.isArray(req.body?.answers) ? req.body.answers : []) {
    if (Number.isInteger(row?.questionIndex)) {
      submittedMap.set(row.questionIndex, Number.isInteger(row.selectedIndex) ? row.selectedIndex : null);
    }
  }

  let correctCount = 0;
  const weakTopicSet = new Set<string>();
  const gradedAnswers: GradedAnswer[] = [];
  const review: ReviewAnswer[] = [];

  assessment.questions.forEach((q, idx) => {
    const selectedIndex = submittedMap.get(idx) ?? null;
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

exports.getHistory = async (req: ExpressRequest, res: ExpressResponse) => {
  const assessments = await TechnicalAssessment.find({
    userId: req.user._id,
    status: 'completed',
  })
    .sort({ completedAt: -1 })
    .limit(20)
    .select('subject difficulty score accuracy weakTopics startedAt expiresAt completedAt')
    .lean();

  res.status(200).json({ success: true, assessments });
};
