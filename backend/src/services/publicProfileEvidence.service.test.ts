jest.mock('axios', () => ({ get: jest.fn() }));
jest.mock('../config/logger', () => ({ warn: jest.fn() }));

const axios = require('axios');
const { fetchPublicProfileEvidence, getProfileHandle } = require('./publicProfileEvidence.service');

describe('publicProfileEvidence.service', () => {
  beforeEach(() => jest.clearAllMocks());

  it('only extracts handles from the fixed, supported public profile hosts', () => {
    expect(getProfileHandle('github', 'https://github.com/octocat')).toBe('octocat');
    expect(getProfileHandle('codeforces', 'https://codeforces.com/profile/tourist')).toBe('tourist');
    expect(getProfileHandle('github', 'https://attacker.example/octocat')).toBeNull();
    expect(getProfileHandle('codeforces', 'https://codeforces.com.evil.example/profile/tourist')).toBeNull();
  });

  it('uses official public API data and labels unsupported platforms as manual-only', async () => {
    axios.get
      .mockResolvedValueOnce({ data: { public_repos: 2, followers: 5, created_at: '2020-01-01T00:00:00Z' } })
      .mockResolvedValueOnce({ data: [{ name: 'api', language: 'JavaScript', description: 'API project', stargazers_count: 3, forks_count: 1, updated_at: '2026-01-01T00:00:00Z' }] });

    const evidence = await fetchPublicProfileEvidence([
      { platform: 'github', url: 'https://github.com/octocat' },
      { platform: 'linkedin', url: 'https://linkedin.com/in/candidate' },
    ]);

    expect(evidence[0]).toMatchObject({
      platform: 'github',
      status: 'available',
      source: 'GitHub public REST API',
      publicRepositories: 2,
      repositoryLanguageCounts: [{ language: 'JavaScript', repositoryCount: 1 }],
    });
    expect(evidence[1]).toMatchObject({ platform: 'linkedin', status: 'manual_only' });
    expect(axios.get).toHaveBeenCalledWith(
      'https://api.github.com/users/octocat',
      expect.objectContaining({ timeout: 7000, maxRedirects: 0 }),
    );
    expect(axios.get).toHaveBeenCalledTimes(2);
  });

  it('returns an explicit unavailable status when a public API is rate-limited', async () => {
    axios.get.mockRejectedValueOnce(Object.assign(new Error('rate limited'), { response: { status: 403 } }));

    const [evidence] = await fetchPublicProfileEvidence([
      { platform: 'github', url: 'https://github.com/octocat' },
    ]);

    expect(evidence).toMatchObject({ platform: 'github', status: 'unavailable' });
  });

  it('retrieves public GitLab and Stack Exchange profile evidence through their official APIs', async () => {
    axios.get.mockImplementation(async (url: string) => {
      if (url.endsWith('/api/v4/users')) return { data: [{ id: 21, username: 'developer' }] };
      if (url.includes('/projects')) return { data: [{ name: 'portfolio', description: 'Public project', star_count: 2, forks_count: 1 }] };
      return { data: { items: [{ reputation: 1200, question_count: 4, answer_count: 8, badge_counts: { gold: 0, silver: 1, bronze: 3 } }] } };
    });

    const evidence = await fetchPublicProfileEvidence([
      { platform: 'gitlab', url: 'https://gitlab.com/developer' },
      { platform: 'stackoverflow', url: 'https://stackoverflow.com/users/12345/developer' },
    ]);

    expect(evidence[0]).toMatchObject({ platform: 'gitlab', status: 'available', publicProjects: 1 });
    expect(evidence[1]).toMatchObject({
      platform: 'stackoverflow',
      status: 'available',
      reputation: 1200,
      questionCount: 4,
      answerCount: 8,
    });
    expect(axios.get).toHaveBeenCalledWith(
      'https://api.stackexchange.com/2.3/users/12345',
      expect.objectContaining({ params: { site: 'stackoverflow' } }),
    );
  });
});
