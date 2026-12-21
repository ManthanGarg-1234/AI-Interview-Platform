import type { Request as ExpressRequest, Response as ExpressResponse, NextFunction as ExpressNextFunction } from 'express';

const Session = require("../models/Session.model");
const AppError = require("../utils/AppError");
const {
  getDueReviewItems,
  computeNextSchedule,
  normalizeScore100,
} = require("../services/spacedRepetition.service");
const { awardActivity } = require("../services/gamification.service");

exports.getReviewQueue = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  try {
    const data = await getDueReviewItems(req.user._id, new Date());
    return res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

exports.recordInterviewReview = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  try {
    const { sessionId, answerId, score } = req.body || {};
    if (!sessionId || !answerId) {
      return next(new AppError("sessionId and answerId are required.", 400));
    }

    const session = await Session.findOne({
      _id: sessionId,
      userId: req.user._id,
    });
    if (!session) {
      return next(new AppError("Session not found.", 404));
    }

    const answer = session.answers.id(answerId);
    if (!answer) {
      return next(new AppError("Answer not found in session.", 404));
    }

    const score100 = normalizeScore100(Number(score));
    const passed = score100 !== null && score100 >= 70;
    const schedule = computeNextSchedule({
      currentStage: answer.srStage || 1,
      passed,
      now: new Date(),
    });

    answer.srStage = schedule.srStage;
    answer.srStatus = schedule.srStatus;
    answer.nextReviewAt = schedule.nextReviewAt;
    answer.lastReviewedAt = schedule.lastReviewedAt;
    await session.save();

    const gamification = await awardActivity({
      userId: req.user._id,
      xpEarned: passed ? 25 : 10,
      source: "spaced_repetition_review",
    });

    return res.status(200).json({
      success: true,
      data: {
        passed,
        srStage: answer.srStage,
        srStatus: answer.srStatus,
        nextReviewAt: answer.nextReviewAt,
        gamification,
      },
    });
  } catch (err) {
    next(err);
  }
};
