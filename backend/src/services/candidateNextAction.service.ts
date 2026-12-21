type CandidateActionInput = {
  parsedResumeCount?: number;
  completedSessions?: number;
  practiceNeedsRevision?: number;
  applicationActivity?: { recent?: Array<{ deadline?: Date | string; jobTitle?: string }> };
  recentSessions?: Array<{ interviewId?: { jobTitle?: string } }>;
};

const deriveCandidateNextAction = ({
  parsedResumeCount = 0,
  completedSessions = 0,
  practiceNeedsRevision = 0,
  applicationActivity = {},
  recentSessions = [],
}: CandidateActionInput) => {
  const recentApplication = (applicationActivity.recent || [])
    .filter((application): application is { deadline: Date | string; jobTitle?: string } => Boolean(application.deadline))
    .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime())[0];

  if (parsedResumeCount === 0) {
    return {
      key: 'upload_resume',
      title: 'Upload and parse a resume',
      description: 'A parsed resume gives interview questions, ATS matching, and readiness scores a reliable source of evidence.',
      reason: 'No parsed resume is available yet.',
      path: '/resumes',
      label: 'Prepare my resume',
      priority: 'high',
    };
  }

  if (completedSessions === 0) {
    return {
      key: 'start_interview',
      title: 'Complete your first role-tailored interview',
      description: 'Use your parsed resume and target role to create a grounded interview baseline.',
      reason: 'No completed interview evidence is available yet.',
      path: '/interviews/new',
      label: 'Start a mock interview',
      priority: 'high',
    };
  }

  if (practiceNeedsRevision > 0) {
    return {
      key: 'review_practice',
      title: 'Review your due practice questions',
      description: 'Revisit the questions marked for revision to strengthen the skills that are fading.',
      reason: `${practiceNeedsRevision} practice question${practiceNeedsRevision === 1 ? '' : 's'} need revision.`,
      path: '/student/coding-practice',
      label: 'Review due questions',
      priority: 'medium',
    };
  }

  if (recentApplication?.deadline) {
    const deadline = new Date(recentApplication.deadline);
    if (deadline.getTime() >= Date.now() && deadline.getTime() - Date.now() <= 7 * 86400000) {
      return {
        key: 'prepare_application',
        title: `Prepare for ${recentApplication.jobTitle || 'your upcoming application'}`,
        description: 'Review the role, resume alignment, and interview questions before the deadline.',
        reason: `The application deadline is within 7 days.`,
        path: '/applications',
        label: 'Prepare this application',
        priority: 'high',
      };
    }
  }

  const recentRole = recentSessions[0]?.interviewId?.jobTitle;
  return {
    key: 'continue_interview',
    title: recentRole ? `Continue preparing for ${recentRole}` : 'Build a fresh interview baseline',
    description: 'Practice another role-tailored interview and compare the result with your previous evidence.',
    reason: 'Your latest interview evidence can be strengthened with another targeted attempt.',
    path: '/interviews/new',
    label: 'Practice another interview',
    priority: 'medium',
  };
};

module.exports = { deriveCandidateNextAction };
