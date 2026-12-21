import type { Request as ExpressRequest, Response as ExpressResponse, NextFunction as ExpressNextFunction } from 'express';

const crypto = require("crypto");
const Session = require("../models/Session.model");
const AppError = require("../utils/AppError");

exports.createShareLink = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  try {
    const session = await Session.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!session) {
      return next(new AppError("Session not found.", 404));
    }

    if (!session.shareToken) {
      session.shareToken = crypto.randomBytes(18).toString("hex");
    }
    session.isPubliclyShared = true;
    session.sharedAt = session.sharedAt || new Date();
    session.shareExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await session.save();

    const baseUrl =
      process.env.CLIENT_URL ||
      process.env.FRONTEND_URL ||
      "http://localhost:5173";

    return res.status(200).json({
      success: true,
      data: {
        shareToken: session.shareToken,
        isPubliclyShared: session.isPubliclyShared,
        shareExpiresAt: session.shareExpiresAt,
        shareUrl: `${baseUrl.replace(/\/$/, "")}/reports/public/${session.shareToken}`,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.revokeShareLink = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  try {
    const session = await Session.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!session) {
      return next(new AppError("Session not found.", 404));
    }

    session.isPubliclyShared = false;
    session.shareExpiresAt = null;
    await session.save();

    return res.status(200).json({
      success: true,
      data: {
        shareToken: session.shareToken,
        isPubliclyShared: false,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getPublicReportByToken = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  try {
    const token = String(req.params.token || "").trim();
    if (!/^[a-f0-9]{24,64}$/i.test(token)) {
      return next(new AppError("Invalid or expired report link.", 404));
    }

    const session = await Session.findOne({
      shareToken: token,
      isPubliclyShared: true,
      $or: [
        { shareExpiresAt: null },
        { shareExpiresAt: { $gt: new Date() } },
      ],
    })
      .populate({ path: "userId", select: "name profile.headline level badges" })
      .populate({
        path: "interviewId",
        select: "jobTitle company experienceLevel difficulty",
      })
      .lean();

    if (!session) {
      return next(new AppError("Shared report not found or is private.", 404));
    }

    const sanitizedAnswers = (session.answers || []).map((ans: { questionText?: string; aiScore?: number | null; aiFeedback?: string; evaluationStatus?: string; skipped?: boolean; evaluation?: { strengths?: string[]; weaknesses?: string[] } }) => ({
      questionText: ans.questionText,
      aiScore: ans.aiScore ?? null,
      aiFeedback: ans.aiFeedback || "",
      evaluationStatus: ans.evaluationStatus || "not_assessed",
      skipped: Boolean(ans.skipped),
      strengths: ans.evaluation?.strengths || [],
      weaknesses: ans.evaluation?.weaknesses || [],
    }));

    return res.status(200).json({
      success: true,
      data: {
        candidateName: session.userId?.name || "Candidate",
        candidateHeadline: session.userId?.profile?.headline || "",
        candidateLevel: session.userId?.level || 1,
        role: session.interviewId?.jobTitle || "Mock Interview",
        company: session.interviewId?.company || "",
        experienceLevel: session.interviewId?.experienceLevel || "",
        overallScore: session.overallScore ?? null,
        overallFeedback: session.overallFeedback || "",
        strengths: session.strengths || [],
        areasForImprovement: session.areasForImprovement || [],
        skillEvaluation: session.skillEvaluation || [],
        totalTimeTaken: session.totalTimeTaken || 0,
        completedAt: session.completedAt || session.updatedAt,
        sharedAt: session.sharedAt || null,
        shareExpiresAt: session.shareExpiresAt || null,
        answers: sanitizedAnswers,
      },
    });
  } catch (err) {
    next(err);
  }
};
