jest.mock('../models/User.model', () => ({ findById: jest.fn() }));
jest.mock('../models/Resume.model', () => ({ find: jest.fn() }));
jest.mock('../models/Session.model', () => ({ find: jest.fn() }));
jest.mock('../models/PracticeProgress.model', () => ({ find: jest.fn() }));
jest.mock('../models/PreparationPlan.model', () => ({ find: jest.fn() }));
jest.mock('../models/JobApplication.model', () => ({ find: jest.fn() }));
jest.mock('../models/SkillEvidence.model', () => ({ bulkWrite: jest.fn().mockResolvedValue({}), find: jest.fn() }));
jest.mock('../models/ReadinessSnapshot.model', () => ({ findOne: jest.fn(), create: jest.fn(), find: jest.fn() }));

const User = require('../models/User.model');
const Resume = require('../models/Resume.model');
const Session = require('../models/Session.model');
const PracticeProgress = require('../models/PracticeProgress.model');
const PreparationPlan = require('../models/PreparationPlan.model');
const JobApplication = require('../models/JobApplication.model');
const { collectCandidateEvidence } = require('./careerIntelligence.service');

const mockChain = (val: unknown) => ({
  sort: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(),
  populate: jest.fn().mockReturnThis(),
  lean: jest.fn().mockResolvedValue(val),
});

describe('careerIntelligence.service', () => {
  beforeEach(() => jest.clearAllMocks());

  test('never treats missing pillars as zero proficiency', async () => {
    User.findById.mockReturnValue({ lean: jest.fn().mockResolvedValue({ _id: 'u1', profile: {} }) });
    Resume.find.mockReturnValue(mockChain([]));
    Session.find.mockReturnValue(mockChain([
      {
        _id: 's1',
        status: 'completed',
        evaluationStatus: 'complete',
        overallScore: 80,
        completedAt: new Date(),
        interviewId: { jobTitle: 'Backend Engineer' },
        skillEvaluation: [],
      },
    ]));
    PracticeProgress.find.mockReturnValue(mockChain([]));
    PreparationPlan.find.mockReturnValue(mockChain([]));
    JobApplication.find.mockReturnValue(mockChain([]));

    const result = await collectCandidateEvidence('u1');

    expect(result.overallScore).toBe(80);
    expect(result.coverageRatio).toBeCloseTo(1 / 6, 2);
    expect(result.missingAssessments).toContain('DSA & Problem Solving');
    const dsaPillar = result.pillars.find((p: { key: string }) => p.key === 'dsa');
    expect(dsaPillar.status).toBe('missing');
    expect(dsaPillar.score).toBeNull();
  });

  test('returns null overallScore when no evidence exists', async () => {
    User.findById.mockReturnValue({ lean: jest.fn().mockResolvedValue({ _id: 'u2', profile: {} }) });
    Resume.find.mockReturnValue(mockChain([]));
    Session.find.mockReturnValue(mockChain([]));
    PracticeProgress.find.mockReturnValue(mockChain([]));
    PreparationPlan.find.mockReturnValue(mockChain([]));
    JobApplication.find.mockReturnValue(mockChain([]));

    const result = await collectCandidateEvidence('u2');

    expect(result.overallScore).toBeNull();
    expect(result.coverageRatio).toBe(0);
    expect(result.confidence).toBe('none');
    expect(result.missingAssessments).toHaveLength(6);
  });
});
