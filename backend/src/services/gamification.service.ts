import type { Types } from 'mongoose';

const User = require("../models/User.model");

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

type Badge = {
  id: string;
  name: string;
  description: string;
  unlockedAt: Date;
};

type GamificationUser = {
  _id: string | Types.ObjectId;
  xp: number;
  level: number;
  streakCount: number;
  longestStreak: number;
  lastActiveDayKey: string | null;
  badges: Badge[];
  save: () => Promise<unknown>;
};

type BadgeRule = {
  id: string;
  name: string;
  description: string;
  check: (user: GamificationUser, source: string) => boolean;
};

type ActivityInput = {
  userId: string | Types.ObjectId;
  xpEarned: number;
  source?: string;
  now?: Date;
};

type LeaderboardUser = {
  _id: string | Types.ObjectId;
  name?: string | null;
  avatar?: string | null;
  xp?: number;
  level?: number;
  streakCount?: number;
  longestStreak?: number;
  badges?: Badge[];
};

type LeaderboardInput = {
  limit?: number;
  page?: number;
  currentUserId?: string | Types.ObjectId | null;
};

function getIstDayKey(date: Date = new Date()): string {
  const istDate = new Date(date.getTime() + IST_OFFSET_MS);
  return istDate.toISOString().slice(0, 10);
}

function getPreviousIstDayKey(dayKey: string): string {
  const [y, m, d] = dayKey.split("-").map(Number);
  const utcMidnight = Date.UTC(y, m - 1, d) - IST_OFFSET_MS;
  return getIstDayKey(new Date(utcMidnight - 24 * 60 * 60 * 1000));
}

const BADGE_RULES: BadgeRule[] = [
  {
    id: "INTERVIEW_BASELINE",
    name: "Interview Baseline",
    description: "Completed your first full mock interview",
    check: (_u, source) => source === "interview_session",
  },
  {
    id: "PRACTICE_SOLVER",
    name: "Practice Solver",
    description: "Solved a coding or objective practice question",
    check: (_u, source) => ["practice_solve", "practice_objective_solve"].includes(source),
  },
  {
    id: "ASSESSMENT_COMPLETE",
    name: "Knowledge Check",
    description: "Completed a timed technical assessment",
    check: (_u, source) => source === "technical_assessment",
  },
  {
    id: "COMMUNICATION_COACH",
    name: "Communication Coach",
    description: "Completed a communication practice round",
    check: (_u, source) => ["communication_email", "communication_gd"].includes(source),
  },
  {
    id: "FIRST_STEP",
    name: "First Step",
    description: "Earned your first 50 XP",
    check: (u) => u.xp >= 50,
  },
  {
    id: "STREAK_3",
    name: "3-Day Momentum",
    description: "Maintained a 3-day practice streak",
    check: (u) => u.streakCount >= 3,
  },
  {
    id: "STREAK_7",
    name: "Weekly Grinder",
    description: "Maintained a 7-day practice streak",
    check: (u) => u.streakCount >= 7,
  },
  {
    id: "STREAK_30",
    name: "Month of Discipline",
    description: "Maintained a 30-day practice streak",
    check: (u) => u.streakCount >= 30,
  },
  {
    id: "XP_500",
    name: "Sharp Mind",
    description: "Reached 500 total XP",
    check: (u) => u.xp >= 500,
  },
  {
    id: "XP_2000",
    name: "Interview Ready",
    description: "Reached 2,000 total XP",
    check: (u) => u.xp >= 2000,
  },
];

async function awardActivity({ userId, xpEarned, source = "practice", now = new Date() }: ActivityInput) {
  if (!userId || !xpEarned || xpEarned <= 0) return null;

  const user = await User.findById(userId) as GamificationUser | null;
  if (!user) return null;

  const todayKey = getIstDayKey(now);
  const yesterdayKey = getPreviousIstDayKey(todayKey);
  const prevStreak = user.streakCount || 0;

  if (user.lastActiveDayKey === todayKey) {
    // Already active today in IST
  } else if (user.lastActiveDayKey === yesterdayKey) {
    user.streakCount = prevStreak + 1;
    user.lastActiveDayKey = todayKey;
  } else {
    user.streakCount = 1;
    user.lastActiveDayKey = todayKey;
  }

  user.longestStreak = Math.max(user.longestStreak || 0, user.streakCount);
  user.xp = (user.xp || 0) + xpEarned;
  user.level = Math.floor(user.xp / 250) + 1;

  const existingIds = new Set((user.badges || []).map((b) => b.id));
  const newlyUnlocked = [];

  for (const rule of BADGE_RULES) {
    if (!existingIds.has(rule.id) && rule.check(user, source)) {
      const badge = {
        id: rule.id,
        name: rule.name,
        description: rule.description,
        unlockedAt: now,
      };
      user.badges = [...(user.badges || []), badge];
      existingIds.add(rule.id);
      newlyUnlocked.push(badge);
    }
  }

  await user.save();

  return {
    source,
    xpEarned,
    totalXp: user.xp,
    level: user.level,
    streakCount: user.streakCount,
    longestStreak: user.longestStreak,
    lastActiveDayKey: user.lastActiveDayKey,
    newlyUnlocked,
    badges: user.badges,
  };
}

async function getLeaderboard({ limit = 20, page = 1, currentUserId = null }: LeaderboardInput) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const safePage = Math.max(Number(page) || 1, 1);
  const skip = (safePage - 1) * safeLimit;

  const [users, total] = await Promise.all([
    User.find({})
      .sort({ xp: -1, streakCount: -1, updatedAt: 1 })
      .skip(skip)
      .limit(safeLimit)
      .select("name avatar xp level streakCount longestStreak badges")
      .lean(),
    User.countDocuments({}),
  ]);

  const ranked = (users as LeaderboardUser[]).map((u, idx) => ({
    rank: skip + idx + 1,
    id: u._id,
    name: u.name || "Anonymous Learner",
    avatar: u.avatar || null,
    xp: u.xp || 0,
    level: u.level || 1,
    streakCount: u.streakCount || 0,
    longestStreak: u.longestStreak || 0,
    badgeCount: Array.isArray(u.badges) ? u.badges.length : 0,
  }));

  let currentUserRank = null;
  if (currentUserId) {
    const me = await User.findById(currentUserId).select("xp streakCount").lean() as Pick<LeaderboardUser, "xp" | "streakCount"> | null;
    if (me) {
      const ahead = await User.countDocuments({
        $or: [
          { xp: { $gt: me.xp || 0 } },
          { xp: me.xp || 0, streakCount: { $gt: me.streakCount || 0 } },
        ],
      });
      currentUserRank = ahead + 1;
    }
  }

  return {
    items: ranked,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.ceil(total / safeLimit) || 1,
    },
    currentUserRank,
  };
}

module.exports = {
  awardActivity,
  getLeaderboard,
  getIstDayKey,
};
