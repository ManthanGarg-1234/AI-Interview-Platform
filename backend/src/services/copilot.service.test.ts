jest.mock('../models/User.model', () => ({ findById: jest.fn() }));
jest.mock('../models/Resume.model', () => ({ find: jest.fn() }));
jest.mock('../models/Session.model', () => ({ find: jest.fn() }));
jest.mock('../models/PracticeProgress.model', () => ({ find: jest.fn() }));
jest.mock('../models/PreparationPlan.model', () => ({ find: jest.fn(), findOne: jest.fn(), create: jest.fn() }));
jest.mock('../models/JobApplication.model', () => ({ find: jest.fn() }));
jest.mock('../models/CopilotConversation.model', () => ({ findOne: jest.fn() }));
jest.mock('./careerIntelligence.service', () => ({ getReadinessReport: jest.fn() }));
jest.mock('./aiClient', () => ({ runChatCompletion: jest.fn(), DEFAULT_MODEL: 'llama-3.3-70b-versatile' }));

const User = require('../models/User.model');
const Resume = require('../models/Resume.model');
const Session = require('../models/Session.model');
const PracticeProgress = require('../models/PracticeProgress.model');
const PreparationPlan = require('../models/PreparationPlan.model');
const JobApplication = require('../models/JobApplication.model');
const CopilotConversation = require('../models/CopilotConversation.model');
const { getReadinessReport } = require('./careerIntelligence.service');
const { runChatCompletion } = require('./aiClient');
const { assembleCandidateContext, generateCopilotReply, applyConfirmedLearningTasks } = require('./copilot.service');

const chain = (val: unknown) => ({
  select: jest.fn().mockReturnThis(),
  sort: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(),
  populate: jest.fn().mockReturnThis(),
  lean: jest.fn().mockResolvedValue(val),
});

describe('copilot.service security & isolation', () => {
  beforeEach(() => jest.clearAllMocks());

  test('assembles context strictly scoped to candidate userId', async () => {
    User.findById.mockReturnValue(chain({ _id: 'user-a', name: 'Alice', profile: { targetRoles: ['Backend Engineer'], skills: [] } }));
    Resume.find.mockReturnValue(chain([]));
    Session.find.mockReturnValue(chain([]));
    PracticeProgress.find.mockReturnValue(chain([]));
    PreparationPlan.find.mockReturnValue(chain([]));
    JobApplication.find.mockReturnValue(chain([]));
    getReadinessReport.mockResolvedValue({ readiness: { overallScore: 72, confidence: 'medium', missingAssessments: [], pillars: [], weaknesses: [], recommendedActions: [] } });

    const ctx = await assembleCandidateContext('user-a');
    expect(User.findById).toHaveBeenCalledWith('user-a');
    expect(Resume.find).toHaveBeenCalledWith({ userId: 'user-a' });
    expect(Session.find).toHaveBeenCalledWith({ userId: 'user-a', status: 'completed' });
    expect(ctx.readiness.overallScore).toBe(72);
  });

  test('validates copilot JSON output and filters disallowed action paths', async () => {
    User.findById.mockReturnValue(chain({ _id: 'user-a', name: 'Alice', profile: {} }));
    Resume.find.mockReturnValue(chain([]));
    Session.find.mockReturnValue(chain([]));
    PracticeProgress.find.mockReturnValue(chain([]));
    PreparationPlan.find.mockReturnValue(chain([]));
    JobApplication.find.mockReturnValue(chain([]));
    getReadinessReport.mockResolvedValue({ readiness: null });

    runChatCompletion.mockResolvedValue({
      choices: [{
        message: {
          content: JSON.stringify({
            reply: 'Focus on Trees and Graphs.',
            suggestedActions: [
              { label: 'Practice DSA', path: '/student/coding-practice' },
              { label: 'Evil', path: 'https://evil.example.com' },
            ],
            proposedTasks: [{ title: 'Solve 5 Tree problems', subject: 'DSA', topic: 'Trees', minutes: 45, reason: 'Weakness' }],
          }),
        },
      }],
    });

    const result = await generateCopilotReply({
      userId: 'user-a',
      conversation: { messages: [] },
      userMessage: 'What should I study?',
    });

    expect(result.suggestedActions).toEqual([{ label: 'Practice DSA', path: '/student/coding-practice' }]);
    expect(result.proposedTasks).toHaveLength(1);
  });

  test('enforces ownership when confirming learning tasks', async () => {
    CopilotConversation.findOne.mockResolvedValue(null);
    const outcome = await applyConfirmedLearningTasks('user-b', 'conv-owned-by-user-a');
    expect(CopilotConversation.findOne).toHaveBeenCalledWith({ _id: 'conv-owned-by-user-a', userId: 'user-b' });
    expect(outcome.status).toBe(404);
  });
});
