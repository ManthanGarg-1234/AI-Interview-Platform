const Interview = require('../models/Interview.model');
const Resume = require('../models/Resume.model');
const AppError = require('../utils/AppError');
const { generateInterviewQuestions } = require('../services/ai.service');
const { enqueueNotification } = require('../services/notification.service');

// ─── POST /api/interviews ─────────────────────────────────────────
exports.createInterview = async (req, res, next) => {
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
  } = req.body;

  let resume = null;
  if (resumeId) {
    resume = await Resume.findOne({ _id: resumeId, userId: req.user._id }).select('_id originalName parseStatus parsedData');
    if (!resume) return next(new AppError('Resume not found.', 404));
  }

  const interview = await Interview.create({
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
  });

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
exports.generateQuestions = async (req, res, next) => {
  const interview = await Interview.findOne({ _id: req.params.id, userId: req.user._id });
  if (!interview) return next(new AppError('Interview not found.', 404));

  if (interview.generationStatus === 'generating') {
    return next(new AppError('Questions are already being generated.', 400));
  }
  if (interview.questions?.length) return next(new AppError('This interview already has generated questions. Create a new interview to preserve its history.', 409));

  // Fetch resume text if linked
  let resumeText = null;
  if (interview.resumeId) {
    const resume = await Resume.findOne({ _id: interview.resumeId, userId: req.user._id }).select('extractedText');
    if (!resume) return next(new AppError('Selected resume is no longer available.', 404));
    resumeText = resume?.extractedText ?? null;
  }

  // Update status
  interview.generationStatus = 'generating';
  await interview.save();

  try {
    const questions = await generateInterviewQuestions({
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
    interview.blueprint = { ...(interview.blueprint || {}), questionDistribution: questions.reduce((acc, q) => ({ ...acc, [q.category]: (acc[q.category] || 0) + 1 }), {}), questionCount: questions.length, generatedAt: new Date() };
    interview.generationStatus = 'generated';
    interview.status = 'ready';
    await interview.save();

    res.status(200).json({
      success: true,
      message: `${questions.length} questions generated successfully.`,
      interview,
    });
  } catch (err) {
    // Provider failures can be transient (for example, rate limits or outages).
    // Keep logs useful without recording prompts, resume text, or provider payloads.
    console.error(`[Interview generation] ${err.name || 'Error'} status=${err.status || 'unknown'} code=${err.code || 'unknown'}`);
    interview.generationStatus = 'failed';
    interview.generationError = 'Question generation is temporarily unavailable.';
    await interview.save();
    return next(new AppError('AI question generation failed. Your interview settings are saved; retry generation.', 503));
  }
};

// ─── GET /api/interviews ──────────────────────────────────────────
exports.getMyInterviews = async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 10;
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
exports.getInterviewById = async (req, res, next) => {
  const interview = await Interview.findOne({ _id: req.params.id, userId: req.user._id })
    .populate({ path: 'resumeId', select: 'originalName fileUrl' });

  if (!interview) return next(new AppError('Interview not found.', 404));
  res.status(200).json({ success: true, interview });
};

// ─── DELETE /api/interviews/:id ───────────────────────────────────
exports.deleteInterview = async (req, res, next) => {
  const interview = await Interview.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!interview) return next(new AppError('Interview not found.', 404));
  res.status(200).json({ success: true, message: 'Interview deleted.' });
};
