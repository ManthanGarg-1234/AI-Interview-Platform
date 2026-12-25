const crypto = require('crypto');
const axios = require('axios');
const { runChatCompletion, DEFAULT_MODEL } = require('./aiClient');

const SYSTEM_DESIGN_PROBLEMS = [
  {
    key: 'url_shortener',
    title: 'Design a URL Shortener',
    prompt: 'Design a scalable URL shortening service such as a custom short-link platform.',
    functionalRequirements: ['Create short links', 'Redirect by short code', 'Configure optional expiration', 'Provide usage statistics'],
    nonFunctionalRequirements: ['Low redirect latency', 'High availability', 'Global scale', 'Data durability'],
  },
  {
    key: 'news_feed',
    title: 'Design a Social News Feed',
    prompt: 'Design a personalized social feed service for posts from followed users.',
    functionalRequirements: ['Publish posts', 'Follow users', 'Fetch ranked feeds', 'React and comment'],
    nonFunctionalRequirements: ['Read-heavy scale', 'Low feed latency', 'Eventual consistency', 'Fault tolerance'],
  },
  {
    key: 'ride_matching',
    title: 'Design Ride Matching',
    prompt: 'Design a real-time rider and driver matching platform.',
    functionalRequirements: ['Find nearby drivers', 'Create trips', 'Update live locations', 'Process trip completion'],
    nonFunctionalRequirements: ['Real-time updates', 'Geo replication', 'Strong location consistency', 'High availability'],
  },
];

const PREPARATION_PACKS = [
  {
    roleKey: 'sde-intern',
    title: 'SDE Intern',
    description: 'Foundational software engineering preparation for internship placements.',
    competencies: ['DSA', 'Object-oriented programming', 'Core CS', 'Projects', 'Communication'],
    technicalConcepts: ['Time complexity', 'Data structures', 'SQL', 'REST APIs', 'Git'],
    dsaTopics: ['Arrays', 'Strings', 'Searching', 'Trees', 'Dynamic programming basics'],
    coreCsTopics: ['Operating Systems', 'DBMS', 'Computer Networks', 'OOP'],
    resumeRecommendations: ['Lead with projects', 'Quantify improvements where truthful', 'Highlight technologies used'],
    mockInterview: { difficulty: 'beginner', numberOfQuestions: 8, questionTypes: ['technical', 'behavioral'] },
    behavioralTopics: ['Teamwork', 'Learning quickly', 'Ownership', 'Conflict resolution'],
    systemDesignTopics: ['Scale estimation basics', 'Load balancing', 'Caching fundamentals'],
  },
  {
    roleKey: 'graduate-software-engineer',
    title: 'Graduate Software Engineer',
    description: 'Balanced preparation for entry-level full-time engineering roles.',
    competencies: ['Problem solving', 'Programming fundamentals', 'Core CS', 'Projects', 'Interview communication'],
    technicalConcepts: ['Algorithms', 'Databases', 'APIs', 'Concurrency basics', 'Testing'],
    dsaTopics: ['Arrays', 'Linked lists', 'Trees', 'Graphs', 'Dynamic programming'],
    coreCsTopics: ['DBMS', 'Operating Systems', 'Computer Networks', 'OOP'],
    resumeRecommendations: ['Connect projects to measurable outcomes', 'List concrete technical ownership'],
    mockInterview: { difficulty: 'intermediate', numberOfQuestions: 10, questionTypes: ['technical', 'behavioral', 'situational'] },
    behavioralTopics: ['Ownership', 'Teamwork', 'Deadlines', 'Failure and learning'],
    systemDesignTopics: ['Components', 'Database choice', 'Caching', 'Reliability'],
  },
  {
    roleKey: 'backend-developer',
    title: 'Backend Developer',
    description: 'Backend APIs, data systems, reliability, and distributed-system fundamentals.',
    competencies: ['Backend architecture', 'API design', 'Databases', 'DSA', 'System reliability'],
    technicalConcepts: ['REST', 'HTTP', 'SQL', 'Redis', 'Queues', 'Authentication'],
    dsaTopics: ['Hashing', 'Graphs', 'Heaps', 'Trees', 'Concurrency-adjacent problems'],
    coreCsTopics: ['DBMS', 'Operating Systems', 'Computer Networks', 'Data structures'],
    resumeRecommendations: ['Show API, database, reliability, and scale evidence'],
    mockInterview: { difficulty: 'intermediate', numberOfQuestions: 10, questionTypes: ['technical', 'situational'] },
    behavioralTopics: ['Production incident ownership', 'Technical trade-offs', 'Cross-team collaboration'],
    systemDesignTopics: ['API gateways', 'Caching', 'Queues', 'Data partitioning', 'Observability'],
  },
  {
    roleKey: 'frontend-developer',
    title: 'Frontend Developer',
    description: 'Modern UI engineering, web performance, accessibility, and state management.',
    competencies: ['JavaScript', 'React', 'Web performance', 'Accessibility', 'Testing'],
    technicalConcepts: ['DOM', 'Browser networking', 'State', 'Rendering', 'TypeScript', 'CSS'],
    dsaTopics: ['Arrays', 'Strings', 'Trees', 'State search', 'UI-focused coding'],
    coreCsTopics: ['HTTP', 'Browser internals', 'Data structures', 'OOP'],
    resumeRecommendations: ['Demonstrate user impact, performance improvements, and accessible UI'],
    mockInterview: { difficulty: 'intermediate', numberOfQuestions: 10, questionTypes: ['technical', 'behavioral'] },
    behavioralTopics: ['Cross-functional teamwork', 'Design trade-offs', 'User feedback'],
    systemDesignTopics: ['Frontend architecture', 'CDN', 'Caching', 'Component boundaries'],
  },
  {
    roleKey: 'full-stack-developer',
    title: 'Full Stack Developer',
    description: 'End-to-end application development across frontend, backend, data, and deployment.',
    competencies: ['Frontend', 'Backend', 'Databases', 'DevOps fundamentals', 'Testing'],
    technicalConcepts: ['REST', 'React', 'Node.js', 'SQL', 'Authentication', 'Deployment'],
    dsaTopics: ['Arrays', 'Hashing', 'Trees', 'Graphs', 'Dynamic programming'],
    coreCsTopics: ['DBMS', 'Operating Systems', 'Networks', 'OOP'],
    resumeRecommendations: ['Explain the complete project lifecycle and personal contribution'],
    mockInterview: { difficulty: 'intermediate', numberOfQuestions: 12, questionTypes: ['technical', 'situational', 'behavioral'] },
    behavioralTopics: ['Ownership', 'Ambiguity', 'Cross-stack debugging', 'Team collaboration'],
    systemDesignTopics: ['Monolith versus services', 'Caching', 'Queues', 'Deployment', 'Observability'],
  },
  {
    roleKey: 'data-analyst',
    title: 'Data Analyst',
    description: 'SQL, analytics, metrics, data quality, visualization, and stakeholder communication.',
    competencies: ['SQL', 'Data analysis', 'Visualization', 'Statistics', 'Business communication'],
    technicalConcepts: ['Window functions', 'Data cleaning', 'ETL', 'Metrics', 'Dashboards'],
    dsaTopics: ['Arrays', 'Hashing', 'SQL query patterns'],
    coreCsTopics: ['DBMS', 'SQL', 'Data modeling'],
    resumeRecommendations: ['Use known business metrics and explain analytical decisions'],
    mockInterview: { difficulty: 'intermediate', numberOfQuestions: 10, questionTypes: ['technical', 'situational', 'behavioral'] },
    behavioralTopics: ['Stakeholder ambiguity', 'Data quality', 'Decision communication'],
    systemDesignTopics: ['Analytics pipelines', 'Warehouse design', 'Batch and streaming trade-offs'],
  },
].map((pack) => ({
  ...pack,
  checklist: [
    { key: 'fundamentals', label: 'Review required technical concepts', complete: false },
    { key: 'dsa', label: 'Practice recommended DSA topics', complete: false },
    { key: 'resume', label: 'Tailor resume evidence', complete: false },
    { key: 'interview', label: 'Complete a role-specific mock interview', complete: false },
    { key: 'behavioral', label: 'Prepare behavioral STAR stories', complete: false },
  ],
  sources: [
    { title: 'General role guidance', url: 'https://github.com/topics/software-engineering', accessedAt: new Date().toISOString(), scope: 'general' },
  ],
}));

const AI_JSON_MODEL = process.env.GROQ_MODEL || DEFAULT_MODEL;

async function aiJson(systemPrompt: string, payload: unknown, operation: string, maxTokens = 1200) {
  try {
    const response = await runChatCompletion({
      model: AI_JSON_MODEL,
      messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: JSON.stringify(payload) }],
      temperature: 0.3,
      max_tokens: maxTokens,
      response_format: { type: 'json_object' },
    }, { attempts: 2, operation });
    return JSON.parse(response.choices?.[0]?.message?.content || '{}');
  } catch {
    return null;
  }
}

const normalizeStringArray = (value: unknown, limit = 20, maxLength = 300) =>
  Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string').map((item) => item.trim().slice(0, maxLength)).filter(Boolean).slice(0, limit)
    : [];

async function evaluateSystemDesignSession(session: {
  title: string;
  prompt: string;
  functionalRequirements: string[];
  nonFunctionalRequirements: string[];
  estimations: unknown;
  apiDesign: unknown;
  databaseDesign: unknown;
  nodes: unknown[];
  edges: unknown[];
  transcript: unknown[];
}) {
  const ai = await aiJson(
    'You are a senior system-design interviewer. Evaluate only submitted evidence. Return strict JSON. Do not invent candidate experience.',
    session,
    'system_design_evaluation',
  );
  if (!ai) {
    const componentCount = session.nodes?.length || 0;
    const edgeCount = session.edges?.length || 0;
    return {
      overallScore: Math.max(20, Math.min(90, 35 + componentCount * 5 + edgeCount * 3)),
      dimensions: [
        { name: 'Functional requirements', score: session.functionalRequirements.length ? 70 : 30, evidence: `${session.functionalRequirements.length} requirement(s) identified.` },
        { name: 'Architecture', score: componentCount >= 4 ? 75 : 40, evidence: `${componentCount} component(s) and ${edgeCount} connection(s) submitted.` },
      ],
      bottlenecks: ['Review database hotspots and single points of failure.'],
      tradeOffs: ['Compare consistency, availability, and latency based on stated requirements.'],
      followUpQuestions: ['What happens to this design during a regional outage?', 'How would caching preserve correctness after writes?'],
      evaluationSource: 'deterministic-fallback',
    };
  }
  const score = Number(ai.overallScore ?? ai.score);
  return {
    overallScore: Number.isFinite(score) ? Math.max(0, Math.min(100, Math.round(score))) : 50,
    dimensions: Array.isArray(ai.dimensions) ? ai.dimensions : [],
    bottlenecks: normalizeStringArray(ai.bottlenecks, 12, 500),
    tradeOffs: normalizeStringArray(ai.tradeOffs ?? ai.trade_offs, 12, 500),
    followUpQuestions: normalizeStringArray(ai.followUpQuestions ?? ai.follow_up_questions, 12, 500),
    feedback: typeof ai.feedback === 'string' ? ai.feedback.slice(0, 3000) : '',
    evaluationSource: 'ai_generated',
  };
}

async function suggestStoryMissingDetails(story: { category: string; title: string; situation: string; task: string; action: string; result: string }) {
  const ai = await aiJson(
    'Improve a candidate STAR story by identifying missing details. Never invent achievements or metrics. Return strict JSON with missingDetails, suggestedQuestions, and editSuggestions.',
    story,
    'behavior_story_analysis',
  );
  if (!ai) {
    return {
      missingDetails: [
        ...(story.situation ? [] : ['Situation and context']),
        ...(story.task ? [] : ['Specific responsibility']),
        ...(story.action ? [] : ['Concrete actions taken']),
        ...(story.result ? [] : ['Observable outcome']),
      ],
      suggestedQuestions: [`Tell me more about the ${story.category} experience described in "${story.title}".`],
      editSuggestions: ['Use only facts you can substantiate; add metrics only if known.'],
      evaluationSource: 'deterministic-fallback',
    };
  }
  const missingDetails = normalizeStringArray(ai.missingDetails ?? ai.missing_details, 12, 500);
  if (!story.task) missingDetails.push('Specific responsibility or task');
  if (!story.action) missingDetails.push('Concrete actions taken');
  if (!story.result) missingDetails.push('Observable outcome or result');
  return {
    missingDetails,
    suggestedQuestions: normalizeStringArray(ai.suggestedQuestions ?? ai.suggested_questions, 12, 500),
    editSuggestions: normalizeStringArray(ai.editSuggestions ?? ai.edit_suggestions, 12, 500),
    evaluationSource: 'ai_generated',
  };
}

function redactGithubRepository(repo: Record<string, unknown>) {
  return {
    name: repo.name,
    full_name: repo.full_name,
    private: repo.private,
    html_url: repo.html_url,
    default_branch: repo.default_branch,
    language: repo.language,
    description: repo.description,
    size: repo.size,
    stargazers_count: repo.stargazers_count,
    forks_count: repo.forks_count,
    updated_at: repo.updated_at,
  };
}

async function analyzeGithubRepository(accessToken: string, repositoryFullName: string) {
  const [owner, repoName] = String(repositoryFullName).split('/');
  if (!owner || !repoName || repositoryFullName.split('/').length !== 2) throw new Error('Invalid repository name.');
  const headers = { Authorization: `Bearer ${accessToken}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'HirePulseAI' };
  const repoResponse = await axios.get(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}`, { headers, timeout: 10000 });
  const repo = repoResponse.data;
  const contents = await axios.get(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/contents`, { headers, timeout: 10000 }).catch(() => ({ data: [] }));
  const topLevel = Array.isArray(contents.data) ? contents.data.map((item: Record<string, unknown>) => String(item.name || '')).filter((name: string) => Boolean(name)) : [];
  const readme = await axios.get(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/readme`, { headers, timeout: 10000 }).catch(() => null);
  let readmeText = '';
  if (readme?.data?.content) {
    try { readmeText = Buffer.from(String(readme.data.content), 'base64').toString('utf8'); } catch { readmeText = ''; }
  }
  const hasReadme = topLevel.some((name: string) => /^readme/i.test(name));
  const testFiles = topLevel.filter((name: string) => /^(test|tests|__tests__|spec)$/i.test(name));
  const ciFiles = topLevel.filter((name: string) => /^(\\.github|\\.gitlab-ci\\.yml|azure-pipelines\\.yml)$/i.test(name));
  const docsFiles = topLevel.filter((name: string) => /^(docs|documentation)$/i.test(name));
  const analysis = {
    repository: redactGithubRepository(repo),
    structure: {
      topLevel,
      likelyEntryPoints: topLevel.filter((name: string) => /^(src|app|lib|pages|main)/i.test(name)),
    },
    readme: {
      present: hasReadme,
      length: readmeText.length,
      quality: readmeText.length >= 500 ? 'strong' : readmeText.length >= 150 ? 'basic' : 'weak',
      sectionsDetected: ['install', 'usage', 'test', 'contributing'].filter((section) => new RegExp(section, 'i').test(readmeText)),
    },
    technology: {
      primaryLanguage: repo.language || null,
      detectedFiles: topLevel.filter((name: string) => /\.(json|ya?ml|toml|lock)$/i.test(name) || ['Dockerfile', 'Makefile'].includes(name)),
    },
    testAndDocumentation: {
      testDirectoriesPresent: testFiles.length > 0,
      documentationPresent: docsFiles.length > 0,
      ciConfigPresent: ciFiles.length > 0,
    },
    maintainabilityIndicators: {
      descriptionPresent: Boolean(repo.description),
      licensePresent: Boolean(repo.license),
      sizeBytes: repo.size || 0,
      archived: Boolean(repo.archived),
    },
  };
  const ai = await aiJson(
    'Generate repository-grounded interview questions from the supplied repository metadata. Do not execute code. Do not claim code was inspected beyond supplied structure. Return strict JSON with questions.',
    analysis,
    'github_repository_questions',
  );
  return {
    analysis,
    questions: ai?.questions && Array.isArray(ai.questions)
      ? normalizeStringArray(ai.questions, 12, 500)
      : [
          `Explain the role of ${analysis.technology.primaryLanguage || 'the primary technology'} in this repository.`,
          'Which architecture and module boundaries are visible from the repository structure?',
          'How would you improve test coverage and CI/CD for this project?',
        ],
  };
}

module.exports = {
  SYSTEM_DESIGN_PROBLEMS,
  PREPARATION_PACKS,
  evaluateSystemDesignSession,
  suggestStoryMissingDetails,
  analyzeGithubRepository,
  normalizeStringArray,
};
