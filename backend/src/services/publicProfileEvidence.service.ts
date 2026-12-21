const axios: typeof import('axios') = require('axios');
const logger = require('../config/logger');

const REQUEST_OPTIONS = {
  timeout: 7000,
  maxRedirects: 0,
  maxContentLength: 500_000,
  headers: { Accept: 'application/json', 'User-Agent': 'HirePulseAI-ProfileAnalysis' },
};

type ProfileLink = { platform?: string; url?: string };
type GitHubRepository = {
  name?: string;
  description?: string | null;
  language?: string | null;
  stargazers_count?: number;
  forks_count?: number;
  updated_at?: string;
};
type CodeforcesContest = { contestName?: string; oldRating?: number; newRating?: number; rank?: number };
type GitLabProject = {
  name?: string;
  description?: string | null;
  star_count?: number;
  forks_count?: number;
  last_activity_at?: string;
  languages?: Record<string, number>;
};

const getProfileHandle = (platform: string, value: string): string | null => {
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }

  const hostname = url.hostname.toLowerCase().replace(/^www\./, '');
  if (platform === 'github' && hostname === 'github.com') {
    const handle = url.pathname.split('/').filter(Boolean)[0];
    return handle && /^[A-Za-z0-9-]{1,39}$/.test(handle) ? handle : null;
  }
  if (platform === 'gitlab' && hostname === 'gitlab.com') {
    const handle = url.pathname.split('/').filter(Boolean)[0];
    return handle && /^[A-Za-z0-9_.-]{1,255}$/.test(handle) ? handle : null;
  }
  if (platform === 'codeforces' && hostname === 'codeforces.com') {
    const parts = url.pathname.split('/').filter(Boolean);
    const handle = parts[0] === 'profile' ? parts[1] : null;
    return handle && /^[A-Za-z0-9_.-]{1,24}$/.test(handle) ? handle : null;
  }
  if (platform === 'stackoverflow' && hostname === 'stackoverflow.com') {
    const parts = url.pathname.split('/').filter(Boolean);
    return parts[0] === 'users' && /^\d+$/.test(parts[1] || '') ? parts[1] : null;
  }
  return null;
};

const fetchGitHubEvidence = async (handle: string) => {
  const [profileResponse, repositoriesResponse] = await Promise.all([
    axios.get<{ public_repos?: number; followers?: number; created_at?: string }>(`https://api.github.com/users/${encodeURIComponent(handle)}`, REQUEST_OPTIONS),
    axios.get<GitHubRepository[]>(`https://api.github.com/users/${encodeURIComponent(handle)}/repos`, {
      ...REQUEST_OPTIONS,
      params: { per_page: 100, sort: 'updated' },
    }),
  ]);
  const repositories = Array.isArray(repositoriesResponse.data) ? repositoriesResponse.data : [];
  const languages = new Map();
  for (const repository of repositories) {
    if (repository.language) languages.set(repository.language, (languages.get(repository.language) || 0) + 1);
  }

  return {
    platform: 'github',
    status: 'available',
    source: 'GitHub public REST API',
    fetchedAt: new Date().toISOString(),
    publicRepositories: Number(profileResponse.data.public_repos) || 0,
    followers: Number(profileResponse.data.followers) || 0,
    accountCreatedAt: typeof profileResponse.data.created_at === 'string' ? profileResponse.data.created_at.slice(0, 10) : null,
    repositoryLanguageCounts: [...languages.entries()]
      .sort((left, right) => right[1] - left[1])
      .slice(0, 10)
      .map(([language, repositoryCount]) => ({ language, repositoryCount })),
    recentlyUpdatedRepositories: repositories.slice(0, 8).map((repository) => ({
      name: String(repository.name || '').slice(0, 100),
      description: String(repository.description || '').slice(0, 300),
      language: repository.language || null,
      stars: Number(repository.stargazers_count) || 0,
      forks: Number(repository.forks_count) || 0,
      updatedAt: typeof repository.updated_at === 'string' ? repository.updated_at.slice(0, 10) : null,
    })),
    limitations: 'Repository metadata is not a code-quality review and does not verify individual contribution.',
  };
};

const fetchCodeforcesEvidence = async (handle: string) => {
  const encodedHandle = encodeURIComponent(handle);
  const [profileResponse, ratingResponse] = await Promise.all([
    axios.get<{ status?: string; result?: Array<{ rank?: string; rating?: number; maxRank?: string; maxRating?: number }> }>(`https://codeforces.com/api/user.info?handles=${encodedHandle}`, REQUEST_OPTIONS),
    axios.get<{ status?: string; result?: CodeforcesContest[] }>(`https://codeforces.com/api/user.rating?handle=${encodedHandle}`, REQUEST_OPTIONS),
  ]);
  if (profileResponse.data?.status !== 'OK' || ratingResponse.data?.status !== 'OK') {
    throw new Error('Public API returned an unsuccessful status.');
  }
  const profile = profileResponse.data.result?.[0] || {};
  const contests = Array.isArray(ratingResponse.data.result) ? ratingResponse.data.result : [];

  return {
    platform: 'codeforces',
    status: 'available',
    source: 'Codeforces public API',
    fetchedAt: new Date().toISOString(),
    rank: profile.rank || null,
    rating: Number.isFinite(profile.rating) ? profile.rating : null,
    maxRank: profile.maxRank || null,
    maxRating: Number.isFinite(profile.maxRating) ? profile.maxRating : null,
    ratedContestCount: contests.length,
    recentContestRatings: contests.slice(-8).map((contest) => ({
      contestName: String(contest.contestName || '').slice(0, 160),
      oldRating: Number(contest.oldRating) || 0,
      newRating: Number(contest.newRating) || 0,
      rank: Number(contest.rank) || 0,
    })),
    limitations: 'Contest rating is one competitive-programming signal, not a measure of overall engineering ability.',
  };
};

const fetchGitLabEvidence = async (handle: string) => {
  const usersResponse = await axios.get<Array<{ id?: number; username?: string }>>('https://gitlab.com/api/v4/users', {
    ...REQUEST_OPTIONS,
    params: { username: handle },
  });
  const user = Array.isArray(usersResponse.data)
    ? usersResponse.data.find((item) => String(item.username).toLowerCase() === handle.toLowerCase())
    : null;
  if (!user?.id) throw new Error('Public API did not return this user.');
  const projectsResponse = await axios.get<GitLabProject[]>(`https://gitlab.com/api/v4/users/${Number(user.id)}/projects`, {
    ...REQUEST_OPTIONS,
    params: { simple: true, per_page: 100, order_by: 'last_activity_at' },
  });
  const projects = Array.isArray(projectsResponse.data) ? projectsResponse.data : [];
  const languages = new Map();
  for (const project of projects) {
    for (const language of Object.keys(project.languages || {})) {
      languages.set(language, (languages.get(language) || 0) + 1);
    }
  }
  return {
    platform: 'gitlab',
    status: 'available',
    source: 'GitLab public REST API',
    fetchedAt: new Date().toISOString(),
    publicProjects: projects.length,
    repositoryLanguageCounts: [...languages.entries()]
      .sort((left, right) => right[1] - left[1])
      .slice(0, 10)
      .map(([language, projectCount]) => ({ language, projectCount })),
    recentlyActiveProjects: projects.slice(0, 8).map((project) => ({
      name: String(project.name || '').slice(0, 100),
      description: String(project.description || '').slice(0, 300),
      stars: Number(project.star_count) || 0,
      forks: Number(project.forks_count) || 0,
      lastActivityAt: typeof project.last_activity_at === 'string' ? project.last_activity_at.slice(0, 10) : null,
    })),
    limitations: 'Public project metadata is not a code-quality review and does not verify individual contribution.',
  };
};

const fetchStackOverflowEvidence = async (userId: string) => {
  const response = await axios.get<{ items?: Array<{
    reputation?: number;
    badge_counts?: { gold?: number; silver?: number; bronze?: number };
    question_count?: number;
    answer_count?: number;
    creation_date?: number;
  }> }>(`https://api.stackexchange.com/2.3/users/${userId}`, {
    ...REQUEST_OPTIONS,
    params: { site: 'stackoverflow' },
  });
  const profile = response.data?.items?.[0];
  if (!profile) throw new Error('Public API did not return this user.');
  return {
    platform: 'stackoverflow',
    status: 'available',
    source: 'Stack Exchange public API',
    fetchedAt: new Date().toISOString(),
    reputation: Number(profile.reputation) || 0,
    badges: {
      gold: Number(profile.badge_counts?.gold) || 0,
      silver: Number(profile.badge_counts?.silver) || 0,
      bronze: Number(profile.badge_counts?.bronze) || 0,
    },
    questionCount: Number(profile.question_count) || 0,
    answerCount: Number(profile.answer_count) || 0,
    creationDate: typeof profile.creation_date === 'number' && Number.isFinite(profile.creation_date)
      ? new Date(profile.creation_date * 1000).toISOString().slice(0, 10)
      : null,
    limitations: 'Community participation is one signal and does not measure overall engineering ability.',
  };
};

const fetchOneProfile = async (link: ProfileLink) => {
  const platform = String(link?.platform || '').toLowerCase();
  const handle = getProfileHandle(platform, link?.url || '');
  if (!['github', 'gitlab', 'codeforces', 'stackoverflow'].includes(platform)) {
    return {
      platform,
      status: 'manual_only',
      source: null,
      reason: 'No supported public official API is configured for this platform. Add candidate-provided evidence to include it.',
    };
  }
  if (!handle) {
    return { platform, status: 'unavailable', source: null, reason: 'The profile URL could not be matched to a public API profile.' };
  }

  try {
    if (platform === 'github') return await fetchGitHubEvidence(handle);
    if (platform === 'gitlab') return await fetchGitLabEvidence(handle);
    if (platform === 'stackoverflow') return await fetchStackOverflowEvidence(handle);
    return await fetchCodeforcesEvidence(handle);
  } catch (error) {
    const apiError = typeof error === 'object' && error !== null
      ? error as { response?: { status?: string | number }; status?: string | number }
      : {};
    const status = apiError.response?.status || apiError.status || 'unavailable';
    logger.warn(`[Profile analysis] platform=${platform} public_api_status=${status}`);
    const sources: Record<string, string> = {
      github: 'GitHub public REST API',
      gitlab: 'GitLab public REST API',
      codeforces: 'Codeforces public API',
      stackoverflow: 'Stack Exchange public API',
    };
    return {
      platform,
      status: 'unavailable',
      source: sources[platform],
      reason: 'The public profile could not be retrieved. Add candidate-provided evidence or retry later.',
    };
  }
};

const fetchPublicProfileEvidence = async (links: ProfileLink[] = []) =>
  Promise.all((Array.isArray(links) ? links : []).slice(0, 10).map(fetchOneProfile));

module.exports = { fetchPublicProfileEvidence, getProfileHandle };
