import type { Request as ExpressRequest, Response as ExpressResponse, NextFunction as ExpressNextFunction } from 'express';

const AppError = require("../utils/AppError");
const User = require("../models/User.model");
const {
  generateCommunicationPrompt,
  evaluateCommunicationSubmission,
} = require("../services/communicationRound.service");
const { awardActivity } = require("../services/gamification.service");

exports.getPrompt = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  try {
    const { mode = "gd", topicHint = "", role = "Software Engineer" } = req.body || {};
    const promptData = await generateCommunicationPrompt({ mode, topicHint, role });
    return res.status(200).json({ success: true, data: promptData });
  } catch (err) {
    next(err);
  }
};

exports.submitResponse = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  try {
    const { mode = "gd", promptContext = "", submissionText = "", durationSeconds = null } = req.body || {};
    if (!submissionText || !String(submissionText).trim()) {
      return next(new AppError("Submission text is required.", 400));
    }

    const evaluation = await evaluateCommunicationSubmission({
      mode,
      promptContext,
      submissionText,
      durationSeconds,
    });

    // Persist progress history for Career Intelligence & Communication Coach trends
    try {
      const user = await User.findById(req.user._id).select("profile.analysis");
      if (user) {
        const analysis = user.profile?.analysis || {};
        const history = Array.isArray(analysis.communicationHistory) ? analysis.communicationHistory : [];
        history.push({
          id: `${Date.now()}`,
          mode,
          score: Math.round(evaluation.score / 10),
          rawScore: evaluation.score,
          totalFillers: evaluation.speechMetrics?.totalFillers ?? 0,
          wordCount: evaluation.speechMetrics?.wordCount ?? 0,
          speakingPaceWpm: evaluation.speechMetrics?.speakingPaceWpm ?? null,
          createdAt: new Date(),
        });
        user.set("profile.analysis", {
          ...analysis,
          communicationHistory: history.slice(-25),
        });
        await user.save({ validateBeforeSave: false });
      }
    } catch {
      // Non-blocking history persistence
    }

    const xpEarned = evaluation.score >= 75 ? 35 : 20;
    const gamification = await awardActivity({
      userId: req.user._id,
      xpEarned,
      source: mode === "email" ? "communication_email" : "communication_gd",
    });

    return res.status(200).json({
      success: true,
      data: {
        evaluation,
        gamification,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getHistory = async (req: ExpressRequest, res: ExpressResponse) => {
  const user = await User.findById(req.user._id).select("profile.analysis").lean();
  const history = Array.isArray(user?.profile?.analysis?.communicationHistory)
    ? user.profile.analysis.communicationHistory
    : [];
  const scores = history.map((h: { rawScore?: number; score: number }) => h.rawScore ?? (h.score * 10)).filter(Number.isFinite);
  const avgScore = scores.length ? Math.round(scores.reduce((s: number, n: number) => s + n, 0) / scores.length) : null;
  res.status(200).json({
    success: true,
    history: history.slice().reverse(),
    summary: {
      attempts: history.length,
      averageScore: avgScore,
    },
  });
};
