import type { Request as ExpressRequest, Response as ExpressResponse, NextFunction as ExpressNextFunction } from 'express';

const User = require("../models/User.model");
const { getLeaderboard, getIstDayKey } = require("../services/gamification.service");

async function getMyGamification(req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) {
  try {
    const user = await User.findById(req.user.id)
      .select("xp level streakCount longestStreak lastActiveDayKey badges")
      .lean();
    if (!user) return res.status(404).json({ message: "User not found" });

    const todayKey = getIstDayKey(new Date());
    const xp = user.xp || 0;
    const level = user.level || 1;
    const currentLevelFloor = (level - 1) * 250;
    const nextLevelXp = level * 250;

    return res.json({
      xp,
      level,
      xpIntoLevel: xp - currentLevelFloor,
      xpForNextLevel: nextLevelXp - currentLevelFloor,
      streakCount: user.streakCount || 0,
      longestStreak: user.longestStreak || 0,
      activeToday: user.lastActiveDayKey === todayKey,
      badges: user.badges || [],
    });
  } catch (err) {
    next(err);
  }
}

async function fetchLeaderboard(req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) {
  try {
    const data = await getLeaderboard({
      limit: req.query.limit,
      page: req.query.page,
      currentUserId: req.user?.id || null,
    });
    return res.json(data);
  } catch (err) {
    next(err);
  }
}

module.exports = { getMyGamification, fetchLeaderboard };
