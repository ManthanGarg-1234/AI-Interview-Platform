import type { Request as ExpressRequest, Response as ExpressResponse, NextFunction as ExpressNextFunction } from 'express';

const crypto = require('crypto');
const axios = require('axios');
const mongoose = require('mongoose');
const AppError = require('../utils/AppError');
const SystemDesignSession = require('../models/SystemDesignSession.model');
const GithubConnection = require('../models/GithubConnection.model');
const GithubAnalysis = require('../models/GithubAnalysis.model');
const BehaviorStory = require('../models/BehaviorStory.model');
const PreparationPack = require('../models/PreparationPack.model');
const { encryptSecret, decryptSecret } = require('../utils/crypto.utils');
const { getReadinessReport } = require('../services/careerIntelligence.service');
const {
  SYSTEM_DESIGN_PROBLEMS,
  PREPARATION_PACKS,
  evaluateSystemDesignSession,
  suggestStoryMissingDetails,
  analyzeGithubRepository,
  normalizeStringArray,
} = require('../services/phase3.service');

const isProd = () => process.env.NODE_ENV === 'production';

const getCookie = (req: ExpressRequest, name: string) => {
  const match = String(req.headers.cookie || '').split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
};

exports.listSystemDesignProblems = async (_req: ExpressRequest, res: ExpressResponse) =>
  res.status(200).json({ success: true, problems: SYSTEM_DESIGN_PROBLEMS });

exports.createSystemDesignSession = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const problem = SYSTEM_DESIGN_PROBLEMS.find((item: { key: string }) => item.key === req.body?.problemKey);
  if (!problem) return next(new AppError('Valid system design problem is required.', 400));
  const title = String(req.body?.title || problem.title).trim().slice(0, 160);
  const session = await SystemDesignSession.create({
    userId: req.user._id,
    title,
    prompt: problem.prompt,
    functionalRequirements: normalizeStringArray(problem.functionalRequirements),
    nonFunctionalRequirements: normalizeStringArray(problem.nonFunctionalRequirements),
  });
  res.status(201).json({ success: true, session });
};

exports.listSystemDesignSessions = async (req: ExpressRequest, res: ExpressResponse) => {
  const sessions = await SystemDesignSession.find({ userId: req.user._id }).sort({ updatedAt: -1 }).limit(30)
    .select('title status prompt nodes edges evaluation completedAt createdAt updatedAt');
  res.status(200).json({ success: true, sessions });
};

exports.getSystemDesignSession = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid session ID.', 400));
  const session = await SystemDesignSession.findOne({ _id: req.params.id, userId: req.user._id });
  if (!session) return next(new AppError('System design session not found.', 404));
  res.status(200).json({ success: true, session });
};

exports.updateSystemDesignSession = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid session ID.', 400));
  const session = await SystemDesignSession.findOne({ _id: req.params.id, userId: req.user._id });
  if (!session) return next(new AppError('System design session not found.', 404));
  if (session.status === 'completed') return next(new AppError('Completed sessions cannot be edited.', 409));
  const body = req.body || {};
  if (Array.isArray(body.functionalRequirements)) session.functionalRequirements = normalizeStringArray(body.functionalRequirements);
  if (Array.isArray(body.nonFunctionalRequirements)) session.nonFunctionalRequirements = normalizeStringArray(body.nonFunctionalRequirements);
  if (body.estimations && typeof body.estimations === 'object') session.estimations = body.estimations;
  if (Array.isArray(body.apiDesign)) session.apiDesign = body.apiDesign.slice(0, 50);
  if (body.databaseDesign && typeof body.databaseDesign === 'object') session.databaseDesign = body.databaseDesign;
  if (Array.isArray(body.nodes)) session.nodes = body.nodes.slice(0, 30);
  if (Array.isArray(body.edges)) session.edges = body.edges.slice(0, 60);
  if (Array.isArray(body.transcript)) session.transcript = body.transcript.slice(-100);
  await session.save();
  res.status(200).json({ success: true, session });
};

exports.evaluateAndCompleteSystemDesign = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid session ID.', 400));
  const session = await SystemDesignSession.findOne({ _id: req.params.id, userId: req.user._id });
  if (!session) return next(new AppError('System design session not found.', 404));
  if (session.status === 'completed') return res.status(200).json({ success: true, session, idempotent: true });
  session.evaluation = await evaluateSystemDesignSession(session);
  session.status = 'completed';
  session.completedAt = new Date();
  await session.save();
  res.status(200).json({ success: true, session });
};

exports.startGithubOAuth = (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!process.env.GITHUB_CLIENT_ID || !process.env.GITHUB_CLIENT_SECRET) {
    return next(new AppError('GitHub integration is not configured.', 503));
  }
  if (req.query.consent !== 'true') return next(new AppError('Explicit GitHub consent is required.', 400));
  const state = crypto.randomBytes(24).toString('hex');
  res.setHeader('Set-Cookie', `github_oauth_state=${state}; HttpOnly; SameSite=Lax; Path=/; Max-Age=600${isProd() ? '; Secure' : ''}`);
  const params = new URLSearchParams({
    client_id: process.env.GITHUB_CLIENT_ID,
    redirect_uri: process.env.GITHUB_REDIRECT_URI || 'http://localhost:5000/api/github/callback',
    scope: 'read:user',
    state,
  });
  res.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`);
};

exports.githubOAuthCallback = async (req: ExpressRequest, res: ExpressResponse) => {
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  if (req.query.error || req.query.state !== getCookie(req, 'github_oauth_state') || !req.query.code) {
    return res.redirect(`${clientUrl}/github?githubError=cancelled`);
  }
  try {
    const tokenResponse = await axios.post('https://github.com/login/oauth/access_token', {
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code: String(req.query.code),
      redirect_uri: process.env.GITHUB_REDIRECT_URI || 'http://localhost:5000/api/github/callback',
    }, { headers: { Accept: 'application/json' }, timeout: 10000 });
    const accessToken = tokenResponse.data?.access_token;
    if (!accessToken) return res.redirect(`${clientUrl}/github?githubError=failed`);
    const userResponse = await axios.get('https://api.github.com/user', {
      headers: { Authorization: `Bearer ${accessToken}`, 'User-Agent': 'HirePulseAI', Accept: 'application/vnd.github+json' },
      timeout: 10000,
    });
    const connection = await GithubConnection.findOneAndUpdate(
      { userId: req.user?._id },
      {
        $set: {
          githubUserId: String(userResponse.data.id),
          login: String(userResponse.data.login),
          encryptedAccessToken: encryptSecret(accessToken),
          scopes: ['read:user'],
          consentedAt: new Date(),
          revokedAt: null,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    if (!connection) throw new Error('Could not save GitHub connection.');
    return res.redirect(`${clientUrl}/github`);
  } catch {
    return res.redirect(`${clientUrl}/github?githubError=failed`);
  }
};

exports.getGithubConnection = async (req: ExpressRequest, res: ExpressResponse) => {
  const connection = await GithubConnection.findOne({ userId: req.user._id, revokedAt: null })
    .select('login githubUserId scopes consentedAt');
  res.status(200).json({ success: true, connected: Boolean(connection), connection: connection || null });
};

exports.disconnectGithub = async (req: ExpressRequest, res: ExpressResponse) => {
  await GithubConnection.findOneAndUpdate(
    { userId: req.user._id },
    { $set: { revokedAt: new Date(), encryptedAccessToken: '' } },
  );
  res.status(200).json({ success: true, message: 'GitHub access revoked.' });
};

exports.listGithubRepositories = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const connection = await GithubConnection.findOne({ userId: req.user._id, revokedAt: null }).select('+encryptedAccessToken');
  if (!connection) return next(new AppError('Connect GitHub before listing repositories.', 400));
  const accessToken = decryptSecret(connection.encryptedAccessToken);
  if (!accessToken) return next(new AppError('GitHub connection is invalid. Reconnect your account.', 401));
  try {
    const response = await axios.get('https://api.github.com/user/repos', {
      headers: { Authorization: `Bearer ${accessToken}`, 'User-Agent': 'HirePulseAI', Accept: 'application/vnd.github+json' },
      params: { affiliation: 'owner,collaborator', sort: 'updated', per_page: 50 },
      timeout: 10000,
    });
    const repos = response.data.map((repo: Record<string, unknown>) => ({
      id: repo.id,
      name: repo.name,
      full_name: repo.full_name,
      private: repo.private,
      html_url: repo.html_url,
      default_branch: repo.default_branch,
      language: repo.language,
      description: repo.description,
      updated_at: repo.updated_at,
    }));
    res.status(200).json({ success: true, repositories: repos });
  } catch {
    return next(new AppError('Could not load GitHub repositories.', 502));
  }
};

exports.analyzeGithubRepository = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const repositoryFullName = String(req.body?.repositoryFullName || '').trim();
  const consent = req.body?.consent === true;
  if (!consent) return next(new AppError('Repository analysis consent is required.', 400));
  if (!/^[^/\s]+\/[^/\s]+$/.test(repositoryFullName)) return next(new AppError('Valid repository owner/name is required.', 400));
  const connection = await GithubConnection.findOne({ userId: req.user._id, revokedAt: null }).select('+encryptedAccessToken');
  if (!connection) return next(new AppError('Connect GitHub before analyzing repositories.', 400));
  const accessToken = decryptSecret(connection.encryptedAccessToken);
  if (!accessToken) return next(new AppError('GitHub connection is invalid. Reconnect your account.', 401));
  try {
    const result = await analyzeGithubRepository(accessToken, repositoryFullName);
    const report = await GithubAnalysis.create({
      userId: req.user._id,
      githubUserId: connection.githubUserId,
      githubLogin: connection.login,
      repositoryFullName,
      repositoryUrl: `https://github.com/${repositoryFullName}`,
      defaultBranch: result.analysis.repository.default_branch || 'main',
      consentedAt: new Date(),
      accessScope: connection.scopes,
      analysis: result.analysis,
      questions: result.questions,
      readinessEvidence: {
        source: 'github_repository',
        score: result.analysis.readme.quality === 'strong' ? 80 : result.analysis.readme.quality === 'basic' ? 65 : 50,
        evidence: `${repositoryFullName}: README ${result.analysis.readme.quality}, CI ${result.analysis.testAndDocumentation.ciConfigPresent ? 'detected' : 'not detected'}, tests ${result.analysis.testAndDocumentation.testDirectoriesPresent ? 'detected' : 'not detected'}.`,
      },
    });
    res.status(201).json({ success: true, report });
  } catch (error) {
    return next(new AppError(error instanceof Error ? error.message : 'Repository analysis failed.', 502));
  }
};

exports.listGithubAnalyses = async (req: ExpressRequest, res: ExpressResponse) => {
  const reports = await GithubAnalysis.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(30)
    .select('repositoryFullName repositoryUrl defaultBranch analysis questions readinessEvidence createdAt');
  res.status(200).json({ success: true, reports });
};

exports.listStories = async (req: ExpressRequest, res: ExpressResponse) => {
  const stories = await BehaviorStory.find({ userId: req.user._id }).sort({ updatedAt: -1 }).limit(100);
  res.status(200).json({ success: true, stories });
};

exports.createStory = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const body = req.body || {};
  const title = String(body.title || '').trim();
  if (title.length < 3 || title.length > 160) return next(new AppError('Story title must be 3-160 characters.', 400));
  const category = ['project', 'internship', 'leadership', 'teamwork', 'conflict', 'problem_solving', 'other'].includes(body.category) ? body.category : 'project';
  const story = await BehaviorStory.create({
    userId: req.user._id,
    title,
    category,
    situation: String(body.situation || '').slice(0, 4000),
    task: String(body.task || '').slice(0, 4000),
    action: String(body.action || '').slice(0, 8000),
    result: String(body.result || '').slice(0, 4000),
    tags: normalizeStringArray(body.tags, 20, 60),
  });
  res.status(201).json({ success: true, story });
};

exports.updateStory = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid story ID.', 400));
  const story = await BehaviorStory.findOne({ _id: req.params.id, userId: req.user._id });
  if (!story) return next(new AppError('Behavior story not found.', 404));
  const body = req.body || {};
  if (body.title !== undefined) {
    const title = String(body.title).trim();
    if (title.length < 3 || title.length > 160) return next(new AppError('Story title must be 3-160 characters.', 400));
    story.title = title;
  }
  for (const field of ['category', 'situation', 'task', 'action', 'result']) {
    if (body[field] !== undefined) story[field] = String(body[field]).slice(0, field === 'action' ? 8000 : 4000);
  }
  if (Array.isArray(body.tags)) story.tags = normalizeStringArray(body.tags, 20, 60);
  await story.save();
  res.status(200).json({ success: true, story });
};

exports.analyzeStory = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid story ID.', 400));
  const story = await BehaviorStory.findOne({ _id: req.params.id, userId: req.user._id });
  if (!story) return next(new AppError('Behavior story not found.', 404));
  const suggestions = await suggestStoryMissingDetails({
    category: story.category,
    title: story.title,
    situation: story.situation,
    task: story.task,
    action: story.action,
    result: story.result,
  });
  story.aiSuggestions = suggestions;
  story.generatedQuestions = normalizeStringArray(suggestions.suggestedQuestions, 8, 500);
  await story.save();
  res.status(200).json({ success: true, story, suggestions });
};

exports.generateBehavioralInterview = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid story ID.', 400));
  const story = await BehaviorStory.findOne({ _id: req.params.id, userId: req.user._id });
  if (!story) return next(new AppError('Behavior story not found.', 404));
  const baseQuestion = story.generatedQuestions?.[0] || `Describe a specific ${story.category.replace('_', ' ')} experience and explain your result.`;
  res.status(200).json({
    success: true,
    interviewConfiguration: {
      difficulty: 'intermediate',
      numberOfQuestions: 6,
      questionTypes: ['behavioral', 'situational'],
      storyContext: {
        storyId: story._id,
        title: story.title,
        category: story.category,
      },
      seedQuestions: [
        baseQuestion,
        'What was your personal responsibility in this situation?',
        'Which action had the greatest measurable effect?',
        'What did you learn and what would you change next time?',
      ],
    },
  });
};

exports.deleteStory = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) return next(new AppError('Invalid story ID.', 400));
  const result = await BehaviorStory.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!result) return next(new AppError('Behavior story not found.', 404));
  res.status(200).json({ success: true, message: 'Behavior story deleted.' });
};

exports.listPreparationPacks = async (req: ExpressRequest, res: ExpressResponse) => {
  await PreparationPack.bulkWrite(
    PREPARATION_PACKS.map((pack: { roleKey: string }) => ({
      updateOne: {
        filter: { roleKey: pack.roleKey },
        update: { $set: pack },
        upsert: true,
      },
    })),
    { ordered: false },
  );
  const packs = await PreparationPack.find({}).sort({ title: 1 }).lean();
  res.status(200).json({ success: true, packs });
};

exports.getPersonalizedPreparationPack = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  const roleKey = String(req.params.roleKey || '').toLowerCase();
  const base = PREPARATION_PACKS.find((pack: { roleKey: string }) => pack.roleKey === roleKey);
  if (!base) return next(new AppError('Preparation pack not found.', 404));
  const readinessData = await getReadinessReport(req.user._id, { forceRefresh: false }).catch(() => ({ readiness: null }));
  const readiness = readinessData.readiness;
  const weakPillars = (readiness?.pillars || []).filter((pillar: { score?: number | null }) => typeof pillar.score === 'number' && pillar.score < 65).slice(0, 4);
  const weakTopics = (readiness?.weaknesses || []).map((item: { topic?: string }) => item.topic).filter(Boolean).slice(0, 8);
  const personalizedChecklist = base.checklist.map((item: { key: string; label: string }) => ({
    ...item,
    complete: item.key === 'fundamentals' ? false : false,
  }));
  res.status(200).json({
    success: true,
    pack: {
      ...base,
      checklist: personalizedChecklist,
    },
    personalization: {
      readinessScore: readiness?.overallScore ?? null,
      confidence: readiness?.confidence ?? 'none',
      weakPillars: weakPillars.map((pillar: { key: string; label: string; score: number | null }) => ({ key: pillar.key, label: pillar.label, score: pillar.score })),
      weakTopics,
      resumePersonalization: 'Use your resume ATS report to tailor projects and required skills before practicing.',
    },
  });
};
