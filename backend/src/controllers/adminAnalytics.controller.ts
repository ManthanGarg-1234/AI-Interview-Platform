import type { Request as ExpressRequest, Response as ExpressResponse } from 'express';

/**
 * controllers/adminAnalytics.controller.js
 *
 * Implements Platform-wide Analytics Aggregations.
 * Evaluates candidates signup growth, transaction conversions, mock interview durations,
 * completion scores, and active cohort retention rates.
 */

const User        = require('../models/User.model');
const Session     = require('../models/Session.model');
const Transaction = require('../models/Transaction.model');
const AppError    = require('../utils/AppError');
const Interview = require('../models/Interview.model');
const PracticeProgress = require('../models/PracticeProgress.model');

// Helper to stagger date intervals
type AnalyticsTrend = { _id: string; count?: number; amount?: number };

const getStartDateFromRange = (range: string) => {
  const now = new Date();
  switch (range) {
    case '7d':
      return new Date(now.setDate(now.getDate() - 7));
    case '90d':
      return new Date(now.setDate(now.getDate() - 90));
    case '1y':
      return new Date(now.setFullYear(now.getFullYear() - 1));
    case '30d':
    default:
      return new Date(now.setDate(now.getDate() - 30));
  }
};

// ─── GET /api/admin/analytics ──────────────────────────────────────
exports.getAnalytics = async (req: ExpressRequest, res: ExpressResponse) => {
  const range = typeof req.query.range === 'string' ? req.query.range : '30d';
  if (!['7d', '30d', '90d', '1y'].includes(range)) return res.status(400).json({ success: false, message: 'Invalid analytics date range.' });
  const start = getStartDateFromRange(range);

  // 1. General Cohorts Counts
  const [totalCandidates, premiumCandidates, activeSessionsCount, completedSessionsCount, evaluationFailures, generationFailures, practiceMetrics] = await Promise.all([
    User.countDocuments({ role: 'candidate' }),
    User.countDocuments({ role: 'candidate', isPremium: true }),
    Session.countDocuments({ createdAt: { $gte: start } }),
    Session.countDocuments({ status: 'completed', completedAt: { $gte: start } }),
    Session.countDocuments({ evaluationStatus: { $in: ['partial', 'failed'] }, updatedAt: { $gte: start } }),
    Interview.countDocuments({ generationStatus: 'failed', updatedAt: { $gte: start } }),
    PracticeProgress.aggregate([
      { $match: { lastActiveAt: { $gte: start } } },
      { $group: {
        _id: null,
        attempts: { $sum: '$attemptCount' },
        solved: { $sum: { $cond: [{ $eq: ['$status', 'solved'] }, 1, 0] } },
      } },
    ]),
  ]);
  // No jobs collection or job telemetry is configured in this application.
  const totalJobs = null;

  // Calculations
  const conversionRate = totalCandidates > 0 ? parseFloat(((premiumCandidates / totalCandidates) * 100).toFixed(2)) : 0;
  const completionRate = activeSessionsCount > 0 ? parseFloat(((completedSessionsCount / activeSessionsCount) * 100).toFixed(2)) : 0;

  // Average Mock Score
  const avgScoreRes = await Session.aggregate([
    { $match: { status: 'completed', completedAt: { $gte: start }, overallScore: { $ne: null } } },
    { $group: { _id: null, avg: { $avg: '$overallScore' } } }
  ]);
  const averageMockScore = avgScoreRes.length ? parseFloat(avgScoreRes[0].avg.toFixed(1)) : null;
  const durationAgg = await Session.aggregate([{ $match: { status: 'completed', completedAt: { $gte: start }, totalTimeTaken: { $gt: 0 } } }, { $group: { _id: null, avgSeconds: { $avg: '$totalTimeTaken' } } }]);

  // 2. Growth Registrations Trend (Daily grouping)
  const registrationsTrend = await User.aggregate([
    { $match: { createdAt: { $gte: start }, role: 'candidate' } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        count: { $sum: 1 },
      }
    },
    { $sort: { _id: 1 } }
  ]);

  // 3. Subscription Revenue Trend (Daily sum)
  const revenueTrend = await Transaction.aggregate([
    { $match: { createdAt: { $gte: start }, status: 'success' } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        amount: { $sum: '$amount' },
      }
    },
    { $sort: { _id: 1 } }
  ]);

  // 4. Interviews Sessions Trend (Daily runs)
  const sessionsTrend = await Session.aggregate([
    { $match: { createdAt: { $gte: start } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        count: { $sum: 1 },
      }
    },
    { $sort: { _id: 1 } }
  ]);

  // Helper function to fill missing date entries with zero-counts
  const fillMissingDates = (trendData: AnalyticsTrend[], field: 'count' | 'amount' = 'count') => {
    const datesMap: Record<string, number> = {};
    trendData.forEach(item => {
      datesMap[item._id] = item[field] || 0;
    });

    const result = [];
    const endRange = new Date();
    const curr = new Date(start);
    while (curr <= endRange) {
      const dateStr = curr.toISOString().split('T')[0];
      result.push({
        date: dateStr,
        [field]: datesMap[dateStr] || 0,
      });
      curr.setDate(curr.getDate() + 1);
    }
    return result;
  };

  const formattedUsersTrend     = fillMissingDates(registrationsTrend, 'count');
  const formattedRevenueTrend   = fillMissingDates(revenueTrend, 'amount');
  const formattedSessionsTrend  = fillMissingDates(sessionsTrend, 'count');
  const formattedJobsTrend: { date: string; count: number }[] = [];

  // Retention is omitted until calculated from real cohorts; never display sample values.
  const retentionCohort: { cohort: string; retained: number }[] = [];

  res.status(200).json({
    success: true,
    data: {
      metrics: {
        totalCandidates,
        premiumCandidates,
        conversionRate,
        totalJobs,
        activeSessionsCount,
        completedSessionsCount,
        completionRate,
        averageMockScore,
        averageInterviewDurationMinutes: durationAgg[0]?.avgSeconds ? Math.round(durationAgg[0].avgSeconds / 60) : null,
        aiEvaluationFailures: evaluationFailures,
        interviewGenerationFailures: generationFailures,
        practiceSubmissions: practiceMetrics[0]?.attempts || 0,
        practiceSolved: practiceMetrics[0]?.solved || 0,
      },
      trends: {
        users: formattedUsersTrend,
        revenue: formattedRevenueTrend,
        sessions: formattedSessionsTrend,
        jobs: formattedJobsTrend,
      },
      retention: retentionCohort,
    }
  });
};
