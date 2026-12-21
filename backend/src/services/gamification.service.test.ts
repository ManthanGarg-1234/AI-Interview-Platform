jest.mock('../models/User.model', () => ({
  findById: jest.fn(),
}));

const User = require('../models/User.model');
const { awardActivity } = require('./gamification.service');

describe('gamification.service skill badges', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('unlocks a badge for completing a real interview baseline', async () => {
    const user = {
      _id: 'user-1',
      xp: 0,
      level: 1,
      streakCount: 0,
      longestStreak: 0,
      badges: [],
      save: jest.fn().mockResolvedValue(true),
    };
    User.findById.mockResolvedValue(user);

    const result = await awardActivity({
      userId: 'user-1',
      xpEarned: 75,
      source: 'interview_session',
    });

    expect(result.newlyUnlocked).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'INTERVIEW_BASELINE',
          name: 'Interview Baseline',
        }),
      ]),
    );
  });

  test('does not award the interview badge for a generic XP event', async () => {
    const user = {
      _id: 'user-2',
      xp: 0,
      level: 1,
      streakCount: 0,
      longestStreak: 0,
      badges: [],
      save: jest.fn().mockResolvedValue(true),
    };
    User.findById.mockResolvedValue(user);

    const result = await awardActivity({
      userId: 'user-2',
      xpEarned: 10,
      source: 'practice_attempt',
    });

    expect(result.newlyUnlocked.some((badge: { id: string }) => badge.id === 'INTERVIEW_BASELINE')).toBe(false);
  });
});
