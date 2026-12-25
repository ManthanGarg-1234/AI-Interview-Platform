jest.mock('../models/SystemDesignSession.model', () => ({ create: jest.fn(), find: jest.fn(), findOne: jest.fn() }));
jest.mock('../models/GithubConnection.model', () => ({ findOne: jest.fn(), findOneAndUpdate: jest.fn() }));
jest.mock('../models/GithubAnalysis.model', () => ({ create: jest.fn(), find: jest.fn() }));
jest.mock('../models/BehaviorStory.model', () => ({ find: jest.fn(), create: jest.fn(), findOne: jest.fn(), findOneAndDelete: jest.fn() }));
jest.mock('../models/PreparationPack.model', () => ({ bulkWrite: jest.fn(), find: jest.fn() }));
jest.mock('../services/careerIntelligence.service', () => ({ getReadinessReport: jest.fn().mockResolvedValue({ readiness: null }) }));
jest.mock('../services/phase3.service', () => ({
  SYSTEM_DESIGN_PROBLEMS: [{ key: 'url_shortener', title: 'URL Shortener', prompt: 'Design it.', functionalRequirements: [], nonFunctionalRequirements: [] }],
  PREPARATION_PACKS: [{ roleKey: 'backend-developer', title: 'Backend', description: 'Backend preparation', checklist: [] }],
  evaluateSystemDesignSession: jest.fn().mockResolvedValue({ overallScore: 70, dimensions: [] }),
  suggestStoryMissingDetails: jest.fn().mockResolvedValue({ missingDetails: ['Result'], suggestedQuestions: ['What changed?'] }),
  analyzeGithubRepository: jest.fn(),
  normalizeStringArray: (value: unknown) => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [],
}));

const SystemDesignSession = require('../models/SystemDesignSession.model');
const BehaviorStory = require('../models/BehaviorStory.model');
const { createSystemDesignSession, createStory, updateStory, analyzeStory } = require('./phase3.controller');

describe('Phase 3 candidate controllers', () => {
  beforeEach(() => jest.clearAllMocks());

  test('creates a system design session owned by the authenticated candidate', async () => {
    SystemDesignSession.create.mockImplementation(async (doc: Record<string, unknown>) => ({ _id: 'design-1', ...doc }));
    const req = { user: { _id: 'user-1' }, body: { problemKey: 'url_shortener' } };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    await createSystemDesignSession(req, res, jest.fn());
    expect(SystemDesignSession.create).toHaveBeenCalledWith(expect.objectContaining({ userId: 'user-1', title: 'URL Shortener' }));
    expect(res.status).toHaveBeenCalledWith(201);
  });

  test('creates and updates STAR stories for the authenticated candidate', async () => {
    BehaviorStory.create.mockImplementation(async (doc: Record<string, unknown>) => ({ _id: 'story-1', ...doc }));
    const createReq = {
      user: { _id: 'user-1' },
      body: { title: 'Migrated API', category: 'project', situation: 'Slow API', task: 'Improve it', action: 'Added caching', result: 'Latency fell' },
    };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    await createStory(createReq, res, jest.fn());
    expect(BehaviorStory.create).toHaveBeenCalledWith(expect.objectContaining({ userId: 'user-1', title: 'Migrated API' }));

    const story = { _id: 'story-1', category: 'project', title: 'Migrated API', situation: '', task: '', action: '', result: '', save: jest.fn() };
    BehaviorStory.findOne.mockResolvedValue(story);
    await updateStory({ params: { id: '507f1f77bcf86cd799439011' }, user: { _id: 'user-1' }, body: { result: 'Latency improved' } }, res, jest.fn());
    expect(story.result).toBe('Latency improved');
  });

  test('adds AI STAR suggestions and generated questions to the owned story', async () => {
    const story = { _id: 'story-1', category: 'project', title: 'Migration', situation: 'Context', task: '', action: '', result: '', save: jest.fn() };
    BehaviorStory.findOne.mockResolvedValue(story);
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    await analyzeStory({ params: { id: '507f1f77bcf86cd799439011' }, user: { _id: 'user-1' } }, res, jest.fn());
    expect(story.save).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
  });
});
