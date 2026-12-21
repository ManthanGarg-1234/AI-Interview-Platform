import type { Request as ExpressRequest, Response as ExpressResponse, NextFunction as ExpressNextFunction } from 'express';

const AppError = require("../utils/AppError");
const {
  stepNegotiationTurn,
  evaluateNegotiationSession,
} = require("../services/salaryNegotiation.service");
const { awardActivity } = require("../services/gamification.service");

exports.negotiateTurn = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  try {
    const {
      role = "Software Engineer",
      company = "",
      offeredComp = "12 LPA",
      targetComp = "16 LPA",
      history = [],
      candidateMessage = "",
    } = req.body || {};

    if (!candidateMessage || !String(candidateMessage).trim()) {
      return next(new AppError("Candidate message is required.", 400));
    }

    const turnResult = await stepNegotiationTurn({
      role,
      company,
      offeredComp,
      targetComp,
      history: Array.isArray(history) ? history : [],
      candidateMessage: String(candidateMessage).trim(),
    });

    return res.status(200).json({
      success: true,
      data: turnResult,
    });
  } catch (err) {
    next(err);
  }
};

exports.completeNegotiation = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  try {
    const {
      role = "Software Engineer",
      offeredComp = "12 LPA",
      targetComp = "16 LPA",
      history = [],
    } = req.body || {};

    const cleanHistory = Array.isArray(history) ? history : [];
    const evaluation = await evaluateNegotiationSession({
      role,
      offeredComp,
      targetComp,
      history: cleanHistory,
    });

    const xpEarned = evaluation.score >= 75 ? 40 : 20;
    const gamification = await awardActivity({
      userId: req.user._id,
      xpEarned,
      source: "salary_negotiation",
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
