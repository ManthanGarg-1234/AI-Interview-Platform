const Session = require("../models/Session.model");
const PracticeProgress = require("../models/PracticeProgress.model");

const INTERVAL_DAYS = [2, 7, 21];
const DAY_MS = 24 * 60 * 60 * 1000;

type ReviewAnswer = {
  _id?: unknown;
  questionId?: unknown;
  questionText: string;
  answerText?: string;
  aiScore?: number | null;
  evaluationStatus?: string;
  bookmarked?: boolean;
  srStage?: number;
  srStatus?: string;
  nextReviewAt?: Date | null;
  lastReviewedAt?: Date | null;
  retryAttempts?: Array<{ answerText?: string; score?: number | null }>;
  skipped?: boolean;
};
type ReviewSession = {
  _id: unknown;
  answers?: ReviewAnswer[];
  interviewId?: { jobTitle?: string; company?: string } | null;
};
type PracticeReviewRow = {
  _id: unknown;
  questionId?: { _id: unknown; title?: string; category?: string; topic?: string; difficulty?: string } | null;
  attemptCount?: number;
  bookmarked?: boolean;
  srStage?: number;
  nextReviewAt: Date;
};

function normalizeScore100(rawScore: number): number | null {
  if (!Number.isFinite(rawScore)) return null;
  return rawScore <= 10 ? rawScore * 10 : rawScore;
}

function computeNextSchedule({ currentStage = 0, passed, now = new Date() }: {
  currentStage?: number;
  passed: boolean;
  now?: Date;
}) {
  if (!passed) {
    return {
      srStage: 1,
      srStatus: "due_scheduled",
      nextReviewAt: new Date(now.getTime() + INTERVAL_DAYS[0] * DAY_MS),
      lastReviewedAt: now,
    };
  }

  const nextStage = currentStage + 1;
  if (nextStage > INTERVAL_DAYS.length) {
    return {
      srStage: nextStage,
      srStatus: "graduated",
      nextReviewAt: null,
      lastReviewedAt: now,
    };
  }

  const days = INTERVAL_DAYS[nextStage - 1];
  return {
    srStage: nextStage,
    srStatus: "due_scheduled",
    nextReviewAt: new Date(now.getTime() + days * DAY_MS),
    lastReviewedAt: now,
  };
}

function applyInitialAnswerSchedule(answer: ReviewAnswer, now = new Date()): void {
  const score100 = answer.aiScore == null ? null : normalizeScore100(answer.aiScore);
  const isWeak =
    answer.evaluationStatus === "complete" &&
    score100 !== null &&
    score100 < 70;

  if (isWeak || answer.bookmarked) {
    const schedule = computeNextSchedule({ currentStage: 0, passed: false, now });
    answer.srStage = schedule.srStage;
    answer.srStatus = schedule.srStatus;
    answer.nextReviewAt = schedule.nextReviewAt;
    answer.lastReviewedAt = schedule.lastReviewedAt;
  }
}

async function getDueReviewItems(userId: string, now = new Date()) {
  const [sessions, practiceRows] = await Promise.all([
    Session.find({
      userId,
      status: "completed",
      "answers.srStatus": "due_scheduled",
      "answers.nextReviewAt": { $lte: now },
    })
      .populate({ path: "interviewId", select: "jobTitle company" })
      .lean(),
    PracticeProgress.find({
      userId,
      srStatus: "due_scheduled",
      nextReviewAt: { $lte: now },
    })
      .populate("questionId")
      .lean(),
  ]) as [ReviewSession[], PracticeReviewRow[]];

  const sessionItems: Array<Record<string, unknown> & { nextReviewAt: Date }> = [];
  for (const session of sessions) {
    for (const ans of session.answers || []) {
      if (
        ans.srStatus === "due_scheduled" &&
        ans.nextReviewAt &&
        new Date(ans.nextReviewAt) <= now
      ) {
        const latestRetry =
          Array.isArray(ans.retryAttempts) && ans.retryAttempts.length
            ? ans.retryAttempts[ans.retryAttempts.length - 1]
            : null;
        sessionItems.push({
          source: "interview",
          sessionId: session._id,
          answerId: ans._id,
          questionId: ans.questionId,
          jobTitle: session.interviewId?.jobTitle || "Mock Interview",
          company: session.interviewId?.company || "",
          questionText: ans.questionText,
          lastAnswerText: latestRetry?.answerText || ans.answerText,
          lastScore: latestRetry?.score ?? ans.aiScore,
          retryCount: ans.retryAttempts?.length || 0,
          bookmarked: Boolean(ans.bookmarked),
          srStage: ans.srStage || 1,
          intervalDays: INTERVAL_DAYS[(ans.srStage || 1) - 1] || 2,
          nextReviewAt: ans.nextReviewAt,
        });
      }
    }
  }

  const practiceItems = practiceRows
    .filter((row): row is PracticeReviewRow & { questionId: NonNullable<PracticeReviewRow['questionId']> } => Boolean(row.questionId))
    .map((row) => ({
      source: "practice",
      progressId: row._id,
      questionId: row.questionId._id,
      title: row.questionId.title,
      category: row.questionId.category,
      topic: row.questionId.topic,
      difficulty: row.questionId.difficulty,
      attemptCount: row.attemptCount || 0,
      bookmarked: Boolean(row.bookmarked),
      srStage: row.srStage || 1,
      intervalDays: INTERVAL_DAYS[(row.srStage || 1) - 1] || 2,
      nextReviewAt: row.nextReviewAt,
    }));

  const all = [...sessionItems, ...practiceItems].sort((a, b) =>
    new Date(a.nextReviewAt).getTime() - new Date(b.nextReviewAt).getTime(),
  );

  return {
    dueCount: all.length,
    interviewDueCount: sessionItems.length,
    practiceDueCount: practiceItems.length,
    items: all,
  };
}

module.exports = {
  INTERVAL_DAYS,
  normalizeScore100,
  computeNextSchedule,
  applyInitialAnswerSchedule,
  getDueReviewItems,
};
