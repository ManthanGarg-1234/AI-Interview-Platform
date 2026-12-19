const { deriveCandidateNextAction } = require('./candidateNextAction.service');

describe('deriveCandidateNextAction', () => {
  test('prioritizes parsing a resume before other preparation steps', () => {
    expect(deriveCandidateNextAction({
      parsedResumeCount: 0,
      completedSessions: 0,
      practiceNeedsRevision: 3,
    })).toEqual(expect.objectContaining({
      key: 'upload_resume',
      path: '/resumes',
      priority: 'high',
    }));
  });

  test('prioritizes a first interview after a resume is ready', () => {
    expect(deriveCandidateNextAction({
      parsedResumeCount: 1,
      completedSessions: 0,
    })).toEqual(expect.objectContaining({
      key: 'start_interview',
      path: '/interviews/new',
    }));
  });

  test('prioritizes due revision questions after a baseline exists', () => {
    expect(deriveCandidateNextAction({
      parsedResumeCount: 1,
      completedSessions: 2,
      practiceNeedsRevision: 4,
    })).toEqual(expect.objectContaining({
      key: 'review_practice',
      path: '/student/coding-practice',
      reason: '4 practice questions need revision.',
    }));
  });
});
