import type { Request as ExpressRequest, Response as ExpressResponse, NextFunction as ExpressNextFunction } from 'express';

const Interview = require('../models/Interview.model');
const Resume = require('../models/Resume.model');
const AppError = require('../utils/AppError');
const { generateInterviewQuestions } = require('../services/ai.service');
const { enqueueNotification } = require('../services/notification.service');

// ─── POST /api/interviews ─────────────────────────────────────────
exports.createInterview = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const {
    jobTitle,
    jobDescription,
    company,
    experienceLevel,
    questionTypes,
    numberOfQuestions,
    resumeId,
    difficulty,
    interviewMode,
    interviewerPersonality,
    adaptiveDifficultyEnabled,
    durationMinutes,
    interviewLanguage,
    explanationLanguage,
    creationRequestId,
  } = req.body;

  let resume = null;
  if (resumeId) {
    resume = await Resume.findOne({ _id: resumeId, userId: req.user._id }).select('_id originalName parseStatus parsedData');
    if (!resume) return next(new AppError('Resume not found.', 404));
  }

  const interviewData = {
    userId: req.user._id,
    jobTitle,
    jobDescription,
    company,
    experienceLevel,
    questionTypes,
    numberOfQuestions,
    resumeId: resumeId || null,
    difficulty,
    interviewMode: interviewMode || 'standard',
    interviewerPersonality: interviewerPersonality || 'balanced',
    adaptiveDifficultyEnabled: adaptiveDifficultyEnabled !== undefined ? Boolean(adaptiveDifficultyEnabled) : true,
    durationMinutes,
    interviewLanguage: interviewLanguage || req.user.languagePreferences?.interviewLanguage || 'English',
    explanationLanguage: explanationLanguage || req.user.languagePreferences?.explanationLanguage || 'English',
    blueprint: {
      targetRole: jobTitle,
      company: company || null,
      interviewTypes: questionTypes || ['technical', 'behavioral'],
      difficulty: difficulty || 'intermediate',
      interviewMode: interviewMode || 'standard',
      interviewerPersonality: interviewerPersonality || 'balanced',
      adaptiveDifficultyEnabled: adaptiveDifficultyEnabled !== undefined ? Boolean(adaptiveDifficultyEnabled) : true,
      durationMinutes: durationMinutes || 30,
      resumeName: resume?.originalName || null,
      resumeAnalysisStatus: resume?.parseStatus || null,
      candidateContext: resume?.parsedData ? { skills: resume.parsedData.skills || [], projects: resume.parsedData.projects || [], experience: resume.parsedData.experience || [] } : null,
    },
    status: 'draft',
    generationStatus: 'pending',
  };
  let interview;
  if (creationRequestId) {
    try {
      interview = await Interview.findOneAndUpdate(
        { userId: req.user._id, creationRequestId },
        { $setOnInsert: { ...interviewData, creationRequestId } },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
      );
    } catch (error) {
      if (!(error && typeof error === 'object' && 'code' in error && error.code === 11000)) throw error;
      interview = await Interview.findOne({ userId: req.user._id, creationRequestId });
      if (!interview) throw error;
    }
  } else {
    interview = await Interview.create(interviewData);
  }

  enqueueNotification({
    userId: req.user._id,
    type: 'interview_created',
    category: 'interview',
    title: `Interview created: ${interview.jobTitle}`,
    message: `Your mock interview${interview.company ? ` for ${interview.company}` : ''} is ready to generate and start.`,
    link: '/interviews',
    dedupeKey: `interview-created:${interview._id}`,
  }).catch(() => {});

  res.status(201).json({ success: true, interview });
};

// ─── POST /api/interviews/:id/generate ────────────────────────────
exports.generateQuestions = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  let interview = await Interview.findOne({ _id: req.params.id, userId: req.user._id });
  if (!interview) return next(new AppError('Interview not found.', 404));

  if (interview.generationStatus === 'generating') {
    return next(new AppError('Questions are already being generated.', 400));
  }
  if (interview.questions?.length) {
    return res.status(200).json({
      success: true,
      message: `${interview.questions.length} questions are already available.`,
      interview,
    });
  }

  // Fetch resume text if linked
  let resumeText = null;
  if (interview.resumeId) {
    const resume = await Resume.findOne({ _id: interview.resumeId, userId: req.user._id }).select('extractedText');
    if (!resume) return next(new AppError('Selected resume is no longer available.', 404));
    resumeText = resume?.extractedText ?? null;
  }

  const generationClaim = await Interview.findOneAndUpdate(
    {
      _id: req.params.id,
      userId: req.user._id,
      generationStatus: { $ne: 'generating' },
      questions: { $size: 0 },
    },
    { $set: { generationStatus: 'generating', generationError: null } },
    { new: true },
  );
  if (!generationClaim) {
    const latestInterview = await Interview.findOne({ _id: req.params.id, userId: req.user._id });
    if (!latestInterview) return next(new AppError('Interview not found.', 404));
    if (latestInterview.questions?.length) {
      return res.status(200).json({ success: true, message: `${latestInterview.questions.length} questions are already available.`, interview: latestInterview });
    }
    if (latestInterview.generationStatus === 'generating') {
      return next(new AppError('Questions are already being generated.', 400));
    }
    return next(new AppError('Could not start question generation. Please retry.', 409));
  }
  interview = generationClaim;

  try {
    const questions: { category: string }[] = await generateInterviewQuestions({
      jobTitle: interview.jobTitle,
      jobDescription: interview.jobDescription,
      company: interview.company,
      experienceLevel: interview.experienceLevel,
      numberOfQuestions: interview.numberOfQuestions,
      resumeText,
      questionTypes: interview.questionTypes,
      difficulty: interview.difficulty,
      interviewMode: interview.interviewMode || 'standard',
      interviewerPersonality: interview.interviewerPersonality || 'balanced',
      interviewLanguage: interview.interviewLanguage,
    });

    interview.questions = questions;
    const questionDistribution = questions.reduce((acc: Record<string, number>, q) => {
      acc[q.category] = (acc[q.category] || 0) + 1;
      return acc;
    }, {});
    interview.blueprint = { ...(interview.blueprint || {}), questionDistribution, questionCount: questions.length, generatedAt: new Date() };
    interview.generationStatus = 'generated';
    interview.status = 'ready';
    await interview.save();

    res.status(200).json({
      success: true,
      message: `${questions.length} questions generated successfully.`,
      interview,
    });
  } catch (err) {
    const providerError: { name?: string; status?: number; code?: string; response?: { status?: number } } =
      typeof err === 'object' && err !== null
        ? err as { name?: string; status?: number; code?: string; response?: { status?: number } }
        : {};
    // Provider failures can be transient (for example, rate limits or outages).
    // Keep logs useful without recording prompts, resume text, or provider payloads.
    console.error(`[Interview generation] ${providerError.name || 'Error'} status=${providerError.status || 'unknown'} code=${providerError.code || 'unknown'}`);
    interview.generationStatus = 'failed';
    const status = providerError.status || providerError.response?.status;
    const generationError = providerError.code === 'AI_NOT_CONFIGURED'
      ? 'AI question generation is not configured. Please contact support.'
      : status !== undefined && [401, 403].includes(status)
        ? 'AI provider authentication failed. Please contact support.'
        : status !== undefined && [402, 429].includes(status)
          ? 'AI question generation has reached a provider limit. Please retry later.'
          : 'AI question generation failed. Your interview settings are saved; retry generation.';
    interview.generationError = generationError;
    await interview.save();
    return next(new AppError(generationError, 503));
  }
};

// ─── GET /api/interviews ──────────────────────────────────────────
exports.getMyInterviews = async (req: ExpressRequest, res: ExpressResponse) => {
  const page = parseInt(String(req.query.page)) || 1;
  const limit = parseInt(String(req.query.limit)) || 10;
  const skip = (page - 1) * limit;

  const [interviews, total] = await Promise.all([
    Interview.find({ userId: req.user._id })
      .sort('-createdAt')
      .skip(skip)
      .limit(limit)
      .select('-questions'),
    Interview.countDocuments({ userId: req.user._id }),
  ]);

  res.status(200).json({
    success: true,
    count: interviews.length,
    total,
    page,
    totalPages: Math.ceil(total / limit),
    interviews,
  });
};

// ─── GET /api/interviews/:id ──────────────────────────────────────
exports.getInterviewById = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const interview = await Interview.findOne({ _id: req.params.id, userId: req.user._id })
    .populate({ path: 'resumeId', select: 'originalName fileUrl' });

  if (!interview) return next(new AppError('Interview not found.', 404));
  res.status(200).json({ success: true, interview });
};

// ─── DELETE /api/interviews/:id ───────────────────────────────────
exports.deleteInterview = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const interview = await Interview.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!interview) return next(new AppError('Interview not found.', 404));
  res.status(200).json({ success: true, message: 'Interview deleted.' });
};
