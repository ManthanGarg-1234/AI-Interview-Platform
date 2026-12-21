const User = require('../models/User.model');
const Interview = require('../models/Interview.model');
const Session = require('../models/Session.model');
const Resume = require('../models/Resume.model');
const PracticeProgress = require('../models/PracticeProgress.model');
const PreparationPlan = require('../models/PreparationPlan.model');
const JobApplication = require('../models/JobApplication.model');
const CopilotConversation = require('../models/CopilotConversation.model');
const Notification = require('../models/Notification.model');
const ReadinessSnapshot = require('../models/ReadinessSnapshot.model');
const SkillEvidence = require('../models/SkillEvidence.model');
const SkillMastery = require('../models/SkillMastery.model');
const TechnicalAssessment = require('../models/TechnicalAssessment.model');
const SupportCase = require('../models/SupportCase.model');
const BackgroundJob = require('../models/BackgroundJob.model');
const cloudinary = require('../config/cloudinary');
const { isCloudinaryConfigured } = require('../config/cloudinary');
const logger = require('../config/logger');

const RECOVERY_PERIOD_MS = 30 * 24 * 60 * 60 * 1000;
const PURGE_INTERVAL_MS = 60 * 60 * 1000;

type AccountUser = {
  _id: unknown;
  avatarPublicId?: string | null;
};
type ResumeAsset = { publicId: string };
type SessionReference = { _id: unknown };
type ErrorDetails = { code?: unknown; name?: unknown };

const errorCode = (error: unknown): string =>
  typeof error === 'object' && error !== null
    ? String((error as ErrorDetails).code || (error as ErrorDetails).name || 'unknown')
    : 'unknown';

const purgeUserData = async (user: AccountUser, cutoff: Date): Promise<void> => {
  const userId = user._id;
  const [resumes, sessions] = await Promise.all([
    Resume.find({ userId }).select('publicId').lean(),
    Session.find({ userId }).select('_id').lean(),
  ]) as [ResumeAsset[], SessionReference[]];
  const hasAssets = resumes.length > 0 || Boolean(user.avatarPublicId);
  if (hasAssets && !isCloudinaryConfigured()) {
    throw new Error('Cloudinary storage is not configured for deleting account assets.');
  }

  await Promise.all([
    ...resumes.map((resume: ResumeAsset) => cloudinary.uploader.destroy(resume.publicId, { resource_type: 'raw' })),
    ...(user.avatarPublicId ? [cloudinary.uploader.destroy(user.avatarPublicId, { resource_type: 'image' })] : []),
  ]);

  await Promise.all([
    Interview.deleteMany({ userId }),
    Session.deleteMany({ userId }),
    Resume.deleteMany({ userId }),
    PracticeProgress.deleteMany({ userId }),
    PreparationPlan.deleteMany({ userId }),
    JobApplication.deleteMany({ userId }),
    CopilotConversation.deleteMany({ userId }),
    Notification.deleteMany({ userId }),
    ReadinessSnapshot.deleteMany({ userId }),
    SkillEvidence.deleteMany({ userId }),
    SkillMastery.deleteMany({ userId }),
    TechnicalAssessment.deleteMany({ userId }),
    SupportCase.deleteMany({ userId }),
    BackgroundJob.deleteMany({ type: 'session_evaluation', 'payload.sessionId': { $in: sessions.map(({ _id }) => String(_id)) } }),
  ]);
  const result = await User.deleteOne({ _id: userId, accountDeletionRequestedAt: { $lte: cutoff } });
  if (result.deletedCount !== 1) throw new Error('Account deletion request changed while purging user data.');
};

const purgeExpiredAccountRequests = async ({ now = new Date() }: { now?: Date } = {}): Promise<{ eligible: number; purged: number }> => {
  const cutoff = new Date(now.getTime() - RECOVERY_PERIOD_MS);
  const users = await User.find({
    role: 'candidate',
    accountDeletionRequestedAt: { $lte: cutoff },
  }).select('_id +avatarPublicId').lean();

  let purged = 0;
  for (const user of users) {
    try {
      await purgeUserData(user, cutoff);
      purged += 1;
    } catch (error) {
      logger.error(`[Account deletion] purge failed userId=${user._id} code=${errorCode(error)}`);
    }
  }
  return { eligible: users.length, purged };
};

let purgeTimer: ReturnType<typeof setInterval> | null = null;
const startAccountDeletionPurgeWorker = (): void => {
  if (purgeTimer) return;
  const run = () => purgeExpiredAccountRequests().catch((error: unknown) => {
    logger.error(`[Account deletion] purge sweep failed code=${errorCode(error)}`);
  });
  run();
  purgeTimer = setInterval(run, PURGE_INTERVAL_MS);
  if (typeof purgeTimer.unref === 'function') purgeTimer.unref();
};

const stopAccountDeletionPurgeWorker = (): void => {
  if (purgeTimer) clearInterval(purgeTimer);
  purgeTimer = null;
};

module.exports = {
  RECOVERY_PERIOD_MS,
  purgeExpiredAccountRequests,
  startAccountDeletionPurgeWorker,
  stopAccountDeletionPurgeWorker,
};
