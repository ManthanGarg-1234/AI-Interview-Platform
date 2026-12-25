import type { Model, Types } from 'mongoose';

type PillarKey = 'dsa' | 'technical_interview' | 'core_cs' | 'resume' | 'communication' | 'role_alignment';
type SkillEvidenceRecord = {
  userId: Types.ObjectId | string;
  skill: string;
  normalizedSkill: string;
  pillar: PillarKey;
  sourceType: string;
  sourceId: string;
  score: number;
  confidence: 'high' | 'medium' | 'low';
  evidenceText: string;
  observedAt: Date;
};
type UserRecord = {
  profile?: {
    analysis?: { communicationHistory?: { score?: number; id?: string; createdAt?: Date }[] };
    targetRoles?: string[];
    skills?: unknown[];
    projects?: unknown[];
  };
  updatedAt?: Date;
};
type InterviewRecord = { jobTitle?: string; questionTypes?: string[]; questions?: unknown[] };
type SessionRecord = {
  _id: Types.ObjectId;
  interviewId?: InterviewRecord | null;
  evaluationStatus?: string;
  overallScore?: number | null;
  completedAt?: Date | null;
  updatedAt?: Date;
  createdAt: Date;
  evaluationSummary?: { averageConfidence?: 'high' | 'medium' | 'low' };
  skillEvaluation?: { name?: string; score?: number; evidence?: string; assessment?: string }[];
};
type ResumeRecord = {
  _id: Types.ObjectId;
  isDefault?: boolean;
  updatedAt?: Date;
  createdAt: Date;
  atsAnalysis?: { score?: number; targetRole?: string; missingKeywords?: string[] };
  parseStatus?: string;
  originalName?: string;
};
type PracticeProgressRecord = {
  _id: Types.ObjectId;
  questionId?: { category?: string; sheet?: string; topic?: string; title?: string; difficulty?: string } | null;
  status?: string;
  isCorrect?: boolean;
  attemptCount?: number;
  lastActiveAt?: Date;
  updatedAt?: Date;
  createdAt: Date;
};
type AssessmentRecord = {
  _id: Types.ObjectId;
  subject: string;
  score?: number;
  accuracy?: number;
  difficulty?: string;
  completedAt?: Date;
  createdAt: Date;
};
type PreparationPlanRecord = { tasks?: { status?: string }[] };
type ApplicationRecord = { updatedAt?: Date };
type PillarRecord = {
  key: PillarKey;
  label: string;
  score: number | null;
  status: 'assessed' | 'limited' | 'missing';
  confidence: string;
  freshness: string;
  evidenceCount: number;
  sampleSize: number;
  weakSubtopics: string[];
  lastObservedAt: Date | null;
  explanation: string;
};
type ReadinessSnapshotValue = {
  createdAt: Date;
  overallScore: number | null;
  coverageRatio: number;
  confidence: string;
  pillars: PillarRecord[];
};
type ReadinessSnapshotRecord = {
  userId?: Types.ObjectId | string;
  createdAt?: Date;
  overallScore?: number | null;
  coverageRatio?: number;
  confidence?: string;
  pillars?: PillarRecord[];
  missingAssessments?: string[];
  weaknesses?: unknown[];
  skillGaps?: unknown[];
  recommendedActions?: unknown[];
  explanation?: string;
};

const User = require('../models/User.model');
const Resume: Model<ResumeRecord> = require('../models/Resume.model');
const Session: Model<SessionRecord> = require('../models/Session.model');
const PracticeProgress: Model<PracticeProgressRecord> = require('../models/PracticeProgress.model');
const PreparationPlan: Model<PreparationPlanRecord> = require('../models/PreparationPlan.model');
const JobApplication: Model<ApplicationRecord> = require('../models/JobApplication.model');
const SkillEvidence: Model<SkillEvidenceRecord> = require('../models/SkillEvidence.model');
const ReadinessSnapshot: Model<ReadinessSnapshotRecord> = require('../models/ReadinessSnapshot.model');
const { analyzeRecurringWeaknesses } = require('./interviewInsights.service');

const PILLAR_DEFINITIONS: { key: PillarKey; label: string; actionPath: string }[] = [
  { key: 'dsa', label: 'DSA & Problem Solving', actionPath: '/student/coding-practice' },
  { key: 'technical_interview', label: 'Technical Interview Performance', actionPath: '/interviews/new' },
  { key: 'core_cs', label: 'Core CS Knowledge', actionPath: '/assessments' },
  { key: 'resume', label: 'Resume Quality & ATS', actionPath: '/resumes' },
  { key: 'communication', label: 'Communication & Clarity', actionPath: '/interviews/new' },
  { key: 'role_alignment', label: 'Target-Role Alignment', actionPath: '/job-match' },
];

const normalizeSkillName = (value: string) => String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');

const computeFreshness = (dateValue: Date | string | null | undefined, now = Date.now()) => {
  if (!dateValue) return 'none';
  const ageDays = (now - new Date(dateValue).getTime()) / (1000 * 60 * 60 * 24);
  if (ageDays <= 14) return 'fresh';
  if (ageDays <= 45) return 'aging';
  return 'stale';
};

const computeConfidence = (count: number, freshness: string) => {
  if (!count) return 'none';
  if (count >= 4 && freshness === 'fresh') return 'high';
  if (count >= 2 && freshness !== 'stale') return 'medium';
  return 'low';
};

const recencyWeight = (dateValue: Date | string | null | undefined, now = Date.now()) => {
  if (!dateValue) return 0.7;
  const ageDays = Math.max(0, (now - new Date(dateValue).getTime()) / (1000 * 60 * 60 * 24));
  if (ageDays <= 14) return 1;
  if (ageDays <= 45) return 0.85;
  return 0.65;
};

async function collectCandidateEvidence(userId: Types.ObjectId | string) {
  const GithubAnalysis = require('../models/GithubAnalysis.model');
  const SystemDesignSession = require('../models/SystemDesignSession.model');
  const validUserId = /^[a-f\d]{24}$/i.test(String(userId));
  const githubPromise = validUserId
    ? GithubAnalysis.find({ userId }).sort({ createdAt: -1 }).limit(10).lean()
    : Promise.resolve([]);
  const systemDesignPromise = validUserId
    ? SystemDesignSession.find({ userId, status: 'completed' }).sort({ completedAt: -1 }).limit(10).lean()
    : Promise.resolve([]);
  const [user, resumes, sessions, practiceRows, plans, applications, githubReports, systemDesignSessions] = await Promise.all([
    User.findById(userId).lean(),
    Resume.find({ userId }).sort({ isDefault: -1, updatedAt: -1 }).limit(10).lean(),
    Session.find({ userId, status: 'completed' })
      .sort({ completedAt: -1 })
      .limit(20)
      .populate({ path: 'interviewId', select: 'jobTitle questionTypes questions' })
      .lean(),
    PracticeProgress.find({ userId, status: { $ne: 'not_started' } })
      .populate({ path: 'questionId', select: 'title category sheet topic difficulty' })
      .lean(),
    PreparationPlan.find({ userId }).sort({ weekStart: -1 }).limit(4).lean(),
    JobApplication.find({ userId }).sort({ updatedAt: -1 }).limit(20).lean(),
    githubPromise,
    systemDesignPromise,
  ]);

  let technicalAssessments: AssessmentRecord[] = [];
  try {
    const TechnicalAssessment: Model<AssessmentRecord> = require('../models/TechnicalAssessment.model');
    technicalAssessments = await TechnicalAssessment.find({ userId, status: 'completed' })
      .sort({ completedAt: -1 })
      .limit(20)
      .lean();
  } catch {
    // TechnicalAssessment model added in B08
  }

  const evidenceRecords: SkillEvidenceRecord[] = [];
  const now = Date.now();

  // 1. Interview sessions -> technical_interview + communication
  for (const session of sessions) {
    if (session.evaluationStatus === 'failed' || session.overallScore == null) continue;
    const observedAt = session.completedAt || session.updatedAt || session.createdAt;
    const roleTitle = session.interviewId?.jobTitle || 'Technical Interview';
    evidenceRecords.push({
      userId,
      skill: roleTitle,
      normalizedSkill: normalizeSkillName(roleTitle),
      pillar: 'technical_interview',
      sourceType: 'interview_session',
      sourceId: String(session._id),
      score: Math.round(session.overallScore),
      confidence: session.evaluationSummary?.averageConfidence || 'medium',
      evidenceText: `Completed interview for ${roleTitle} (${session.overallScore}%).`,
      observedAt,
    });

    for (const dim of session.skillEvaluation || []) {
      if (!dim?.name || typeof dim.score !== 'number' || !Number.isFinite(dim.score)) continue;
      const isComm = /communicat|clarity|structur|star|articulation/i.test(dim.name);
      evidenceRecords.push({
        userId,
        skill: dim.name,
        normalizedSkill: normalizeSkillName(dim.name),
        pillar: isComm ? 'communication' : 'technical_interview',
        sourceType: 'interview_session',
        sourceId: `${session._id}:${normalizeSkillName(dim.name)}`,
        score: Math.round(dim.score * 10),
        confidence: 'medium',
        evidenceText: String(dim.evidence || dim.assessment || '').slice(0, 500),
        observedAt,
      });
    }
  }

  // 2. Resume & ATS -> resume + role_alignment
  const primaryResume = resumes.find((r) => r.isDefault) || resumes[0];
  if (primaryResume) {
    const atsScore = Number(primaryResume.atsAnalysis?.score);
    const observedAt = primaryResume.updatedAt || primaryResume.createdAt;
    if (Number.isFinite(atsScore)) {
      evidenceRecords.push({
        userId,
        skill: 'ATS Resume Quality',
        normalizedSkill: 'ats resume quality',
        pillar: 'resume',
        sourceType: 'resume_ats',
        sourceId: String(primaryResume._id),
        score: Math.max(0, Math.min(100, Math.round(atsScore))),
        confidence: 'medium',
        evidenceText: `ATS analysis on ${primaryResume.originalName}: ${Math.round(atsScore)}/100.`,
        observedAt,
      });
      evidenceRecords.push({
        userId,
        skill: primaryResume.atsAnalysis?.targetRole || 'Target Role Match',
        normalizedSkill: normalizeSkillName(primaryResume.atsAnalysis?.targetRole || 'target role match'),
        pillar: 'role_alignment',
        sourceType: 'resume_ats',
        sourceId: `${primaryResume._id}:alignment`,
        score: Math.max(0, Math.min(100, Math.round(atsScore))),
        confidence: 'medium',
        evidenceText: `Resume keyword alignment for ${primaryResume.atsAnalysis?.targetRole || 'target role'}.`,
        observedAt,
      });
    } else if (primaryResume.parseStatus === 'parsed') {
      evidenceRecords.push({
        userId,
        skill: 'Resume Parsed',
        normalizedSkill: 'resume parsed',
        pillar: 'resume',
        sourceType: 'resume_ats',
        sourceId: String(primaryResume._id),
        score: 65,
        confidence: 'low',
        evidenceText: `Resume ${primaryResume.originalName} uploaded and parsed; run ATS job match for a full score.`,
        observedAt,
      });
    }
  }

  // 3. DSA & Core CS PracticeProgress
  for (const row of practiceRows) {
    const q = row.questionId;
    if (!q) continue;
    const isDsa = q.category === 'dsa';
    const isCoreCs = q.category === 'core-cs' || q.category === 'sql' || q.category === 'fundamentals';
    if (!isDsa && !isCoreCs) continue;

    let itemScore = 40;
    if (row.status === 'solved') itemScore = 85;
    else if (row.status === 'revision') itemScore = 55;
    else if (row.isCorrect === true) itemScore = 90;
    else if (row.isCorrect === false) itemScore = 35;

    const topicName = q.sheet || q.topic || q.title || 'Problem Solving';
    evidenceRecords.push({
      userId,
      skill: topicName,
      normalizedSkill: normalizeSkillName(topicName),
      pillar: isDsa ? 'dsa' : 'core_cs',
      sourceType: isDsa ? 'dsa_practice' : 'core_cs_practice',
      sourceId: String(row._id),
      score: itemScore,
      confidence: (row.attemptCount ?? 0) >= 2 ? 'high' : 'medium',
      evidenceText: `${q.title} (${q.difficulty}) — status: ${row.status}.`,
      observedAt: row.lastActiveAt || row.updatedAt || row.createdAt,
    });
  }

  // 4. Technical Assessments (B08)
  for (const assessment of technicalAssessments) {
    evidenceRecords.push({
      userId,
      skill: assessment.subject,
      normalizedSkill: normalizeSkillName(assessment.subject),
      pillar: 'core_cs',
      sourceType: 'technical_assessment',
      sourceId: String(assessment._id),
      score: Math.round(assessment.score || assessment.accuracy || 0),
      confidence: 'high',
      evidenceText: `${assessment.subject} assessment (${assessment.difficulty}): ${Math.round(assessment.accuracy || 0)}% accuracy.`,
      observedAt: assessment.completedAt || assessment.createdAt,
    });
  }

  // GitHub portfolio evidence
  for (const report of githubReports as Array<{ _id: unknown; repositoryFullName: string; readinessEvidence?: { score?: number; evidence?: string }; createdAt?: Date }>) {
    const score = Number(report.readinessEvidence?.score);
    if (!Number.isFinite(score)) continue;
    evidenceRecords.push({
      userId,
      skill: `GitHub: ${report.repositoryFullName}`,
      normalizedSkill: normalizeSkillName(report.repositoryFullName),
      pillar: 'technical_interview',
      sourceType: 'github_portfolio',
      sourceId: String(report._id),
      score: Math.max(0, Math.min(100, Math.round(score))),
      confidence: 'medium',
      evidenceText: report.readinessEvidence?.evidence || `GitHub repository ${report.repositoryFullName} was analyzed.`,
      observedAt: report.createdAt || new Date(),
    });
  }

  // System design interview evidence
  for (const designSession of systemDesignSessions as Array<{ _id: unknown; title: string; evaluation?: { overallScore?: number; dimensions?: unknown[] }; completedAt?: Date; updatedAt?: Date }>) {
    const score = Number(designSession.evaluation?.overallScore);
    if (!Number.isFinite(score)) continue;
    evidenceRecords.push({
      userId,
      skill: designSession.title,
      normalizedSkill: normalizeSkillName(designSession.title),
      pillar: 'technical_interview',
      sourceType: 'system_design',
      sourceId: String(designSession._id),
      score: Math.max(0, Math.min(100, Math.round(score))),
      confidence: 'medium',
      evidenceText: `Completed system design session "${designSession.title}" with a ${Math.round(score)}/100 evaluation.`,
      observedAt: designSession.completedAt || designSession.updatedAt || new Date(),
    });
  }

  // 5. Profile target-role alignment & Communication history
  const commHistory = user?.profile?.analysis?.communicationHistory || [];
  for (const entry of commHistory.slice(-10)) {
    if (!Number.isFinite(entry?.score)) continue;
    evidenceRecords.push({
      userId,
      skill: 'Verbal Communication',
      normalizedSkill: 'verbal communication',
      pillar: 'communication',
      sourceType: 'communication_round',
      sourceId: String(entry.id || entry.createdAt || Math.random()),
      score: Math.max(0, Math.min(100, Math.round(entry.score * 10))),
      confidence: 'medium',
      evidenceText: `Communication round response scored ${entry.score}/10.`,
      observedAt: entry.createdAt || new Date(),
    });
  }

  const targetRoles = user?.profile?.targetRoles || [];
  if (targetRoles.length && (user?.profile?.skills?.length || applications.length)) {
    const profileCompleteness = Math.min(
      100,
      40
        + Math.min(30, (user.profile.skills?.length || 0) * 5)
        + Math.min(20, (user.profile.projects?.length || 0) * 10)
        + Math.min(10, applications.length * 2),
    );
    evidenceRecords.push({
      userId,
      skill: targetRoles[0],
      normalizedSkill: normalizeSkillName(targetRoles[0]),
      pillar: 'role_alignment',
      sourceType: 'profile',
      sourceId: `profile:${normalizeSkillName(targetRoles[0])}`,
      score: profileCompleteness,
      confidence: 'low',
      evidenceText: `Target role "${targetRoles[0]}" backed by ${user.profile.skills?.length || 0} profile skills and ${applications.length} tracked applications.`,
      observedAt: user.updatedAt || new Date(),
    });
  }

  // Persist SkillEvidence idempotently
  if (evidenceRecords.length && typeof SkillEvidence.bulkWrite === 'function') {
    const ops = evidenceRecords.map((rec) => ({
      updateOne: {
        filter: {
          userId: rec.userId,
          sourceType: rec.sourceType,
          sourceId: rec.sourceId,
          normalizedSkill: rec.normalizedSkill,
        },
        update: { $set: rec },
        upsert: true,
      },
    }));
    await SkillEvidence.bulkWrite(ops, { ordered: false }).catch(() => {});
  }

  // Build 6-pillar breakdown (NEVER treat missing as 0)
  const pillars: PillarRecord[] = PILLAR_DEFINITIONS.map((def) => {
    const rows = evidenceRecords.filter((r) => r.pillar === def.key);
    if (!rows.length) {
      return {
        key: def.key,
        label: def.label,
        score: null,
        status: 'missing',
        confidence: 'none',
        freshness: 'none',
        evidenceCount: 0,
        sampleSize: 0,
        weakSubtopics: [],
        lastObservedAt: null,
        explanation: `No ${def.label.toLowerCase()} evidence recorded yet. Complete an activity to assess this pillar.`,
      };
    }

    let weightedSum = 0;
    let totalWeight = 0;
    let latestDate: Date | null = null;
    for (const row of rows) {
      const w = recencyWeight(row.observedAt, now);
      weightedSum += row.score * w;
      totalWeight += w;
      if (!latestDate || new Date(row.observedAt) > new Date(latestDate)) {
        latestDate = row.observedAt;
      }
    }

    const score = Math.round(weightedSum / (totalWeight || 1));
    const freshness = computeFreshness(latestDate, now);
    const confidence = computeConfidence(rows.length, freshness);
    const status = rows.length >= 2 ? 'assessed' : 'limited';
    const weakSubtopics = rows
      .filter((row) => row.score < 65)
      .map((row) => row.skill)
      .filter((value, index, values) => values.indexOf(value) === index)
      .slice(0, 5);

    return {
      key: def.key,
      label: def.label,
      score,
      status,
      confidence,
      freshness,
      evidenceCount: rows.length,
      sampleSize: rows.length,
      weakSubtopics,
      lastObservedAt: latestDate,
      explanation: `Calculated from ${rows.length} persisted evidence record(s); latest activity is ${freshness}.`,
    };
  });

  const assessedPillars = pillars.filter((p): p is PillarRecord & { score: number } => p.score !== null);
  const missingAssessments = pillars.filter((p) => p.score === null).map((p) => p.label);
  const overallScore = assessedPillars.length
    ? Math.round(assessedPillars.reduce((sum, p) => sum + p.score, 0) / assessedPillars.length)
    : null;
  const coverageRatio = Number((assessedPillars.length / PILLAR_DEFINITIONS.length).toFixed(2));
  const overallConfidence = assessedPillars.length >= 5
    ? 'high'
    : assessedPillars.length >= 3
      ? 'medium'
      : assessedPillars.length >= 1
        ? 'low'
        : 'none';

  // Recurring weaknesses & skill gaps
  const recurringWeaknesses = analyzeRecurringWeaknesses(sessions).slice(0, 6);
  const missingKeywords = primaryResume?.atsAnalysis?.missingKeywords || [];
  const skillGaps = missingKeywords.slice(0, 8).map((kw) => ({
    skill: kw,
    source: 'resume_ats',
    note: 'Present in target job description but not detected in your resume text (verify if you already have this skill).',
  }));

  // Recommended next actions (evidence-based)
  const recommendedActions = [];
  for (const pillar of pillars) {
    if (pillar.status === 'missing') {
      const def = PILLAR_DEFINITIONS.find((d) => d.key === pillar.key);
      recommendedActions.push({
        title: `Establish baseline for ${pillar.label}`,
        reason: `No evidence recorded yet for ${pillar.label}.`,
        pillar: pillar.key,
        path: def?.actionPath || '/dashboard',
        priority: 'high',
      });
    } else if (pillar.score !== null && pillar.score < 65) {
      const def = PILLAR_DEFINITIONS.find((d) => d.key === pillar.key);
      recommendedActions.push({
        title: `Strengthen ${pillar.label} (${pillar.score}%)`,
        reason: pillar.explanation,
        pillar: pillar.key,
        path: def?.actionPath || '/dashboard',
        priority: 'high',
      });
    }
  }
  if (recurringWeaknesses.length) {
    recommendedActions.push({
      title: `Address recurring gap: ${recurringWeaknesses[0].topic}`,
      reason: `Observed ${recurringWeaknesses[0].supportingObservations} times across interviews (${recurringWeaknesses[0].trend}).`,
      pillar: 'technical_interview',
      path: '/interviews/new',
      priority: 'medium',
    });
  }

  const explanation = assessedPillars.length
    ? `Overall readiness (${overallScore}%) averages ${assessedPillars.length} of ${PILLAR_DEFINITIONS.length} assessed pillars. Unassessed pillars (${missingAssessments.length}) are excluded rather than treated as zero.`
    : 'No candidate assessments or practice evidence recorded yet. Complete an interview, DSA practice, or resume ATS check to generate your readiness baseline.';

  return {
    overallScore,
    coverageRatio,
    confidence: overallConfidence,
    pillars,
    missingAssessments,
    weaknesses: recurringWeaknesses,
    skillGaps,
    recommendedActions: recommendedActions.slice(0, 6),
    explanation,
    evidenceCount: evidenceRecords.length,
    activePlanTasks: plans[0]?.tasks?.filter((t) => t.status === 'planned').length || 0,
  };
}

async function getReadinessReport(userId: Types.ObjectId | string, { forceRefresh = false }: { forceRefresh?: boolean } = {}) {
  let latestSnapshot = await ReadinessSnapshot.findOne({ userId }).sort({ createdAt: -1 }).lean<ReadinessSnapshotValue>();

  const shouldCompute = forceRefresh
    || !latestSnapshot
    || (Date.now() - new Date(latestSnapshot.createdAt).getTime()) > 15 * 60 * 1000;

  let current: ReadinessSnapshotValue | null = latestSnapshot;
  if (shouldCompute) {
    const computed = await collectCandidateEvidence(userId);
    const created = await ReadinessSnapshot.create({
      userId,
      overallScore: computed.overallScore,
      coverageRatio: computed.coverageRatio,
      confidence: computed.confidence,
      pillars: computed.pillars,
      missingAssessments: computed.missingAssessments,
      weaknesses: computed.weaknesses,
      skillGaps: computed.skillGaps,
      recommendedActions: computed.recommendedActions,
      explanation: computed.explanation,
    });
    current = created.toObject() as ReadinessSnapshotValue;
  }

  const history = await ReadinessSnapshot.find({ userId })
    .sort({ createdAt: -1 })
    .limit(12)
    .select('overallScore coverageRatio confidence pillars createdAt')
    .lean<ReadinessSnapshotValue[]>();

  const orderedHistory = history.reverse();
  let scoreChange = null;
  if (orderedHistory.length >= 2) {
    const prev = orderedHistory[orderedHistory.length - 2];
    const curr = orderedHistory[orderedHistory.length - 1];
    if (typeof curr?.overallScore === 'number' && Number.isFinite(curr.overallScore)
      && typeof prev?.overallScore === 'number' && Number.isFinite(prev.overallScore)) {
      const delta = curr.overallScore - prev.overallScore;
      const prevPillars = new Map((prev.pillars || []).map((p) => [p.key, p.score]));
      const pillarDeltas = (curr.pillars || [])
        .map((p) => {
          const oldScore = prevPillars.get(p.key);
          if (typeof p.score !== 'number' || !Number.isFinite(p.score)
            || typeof oldScore !== 'number' || !Number.isFinite(oldScore)) return null;
          return { key: p.key, label: p.label, delta: p.score - oldScore };
        })
        .filter((d) => d && d.delta !== 0);

      scoreChange = {
        delta,
        previousScore: prev.overallScore,
        currentScore: curr.overallScore,
        pillarDeltas,
        summary:
          delta === 0
            ? 'Overall readiness score is unchanged since your last snapshot.'
            : `Overall readiness ${delta > 0 ? 'improved' : 'decreased'} by ${Math.abs(delta)} points (${prev.overallScore} → ${curr.overallScore}).`,
      };
    }
  }

  return {
    readiness: current,
    scoreChange,
    history: orderedHistory.map(({ overallScore, coverageRatio, confidence, createdAt }) => ({
      overallScore,
      coverageRatio,
      confidence,
      createdAt,
    })),
  };
}

async function getSkillProficiency(userId: Types.ObjectId | string) {
  let records = await SkillEvidence.find({ userId }).sort({ observedAt: -1 }).limit(200).lean();
  if (!records.length) {
    await collectCandidateEvidence(userId);
    records = await SkillEvidence.find({ userId }).sort({ observedAt: -1 }).limit(200).lean();
  }

  const grouped = new Map<string, {
    skill: string;
    normalizedSkill: string;
    pillar: PillarKey;
    scores: number[];
    evidence: { sourceType: string; sourceId: string; score: number; confidence: string; evidenceText: string; observedAt: Date }[];
    latestObservedAt: Date;
  }>();
  for (const rec of records) {
    const key = rec.normalizedSkill;
    if (!grouped.has(key)) {
      grouped.set(key, {
        skill: rec.skill,
        normalizedSkill: key,
        pillar: rec.pillar,
        scores: [],
        evidence: [],
        latestObservedAt: rec.observedAt,
      });
    }
    const bucket = grouped.get(key)!;
    bucket.scores.push(rec.score);
    bucket.evidence.push({
      sourceType: rec.sourceType,
      sourceId: rec.sourceId,
      score: rec.score,
      confidence: rec.confidence,
      evidenceText: rec.evidenceText,
      observedAt: rec.observedAt,
    });
    if (new Date(rec.observedAt) > new Date(bucket.latestObservedAt)) {
      bucket.latestObservedAt = rec.observedAt;
    }
  }

  return [...grouped.values()].map((item) => ({
    skill: item.skill,
    pillar: item.pillar,
    proficiencyScore: Math.round(item.scores.reduce((s, n) => s + n, 0) / item.scores.length),
    evidenceCount: item.evidence.length,
    freshness: computeFreshness(item.latestObservedAt),
    lastObservedAt: item.latestObservedAt,
    evidence: item.evidence.slice(0, 5),
  })).sort((a, b) => b.proficiencyScore - a.proficiencyScore);
}

module.exports = {
  collectCandidateEvidence,
  getReadinessReport,
  getSkillProficiency,
  computeFreshness,
  computeConfidence,
};
