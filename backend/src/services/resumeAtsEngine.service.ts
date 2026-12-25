const ATS_ENGINE_VERSION = '2.0';

type RequirementPriority = 'required' | 'preferred';
type Requirement = {
  requirement: string;
  aliases: string[];
  priority: RequirementPriority;
  source: string;
};
type RequirementMatch = Omit<Requirement, 'aliases'> & { aliases?: string[] } & {
  evidence: string;
  matchType: 'exact_or_alias' | 'missing';
  confidence: number;
};
type Readability = ReturnType<typeof scoreReadability>;
type ResumeAnalysisInput = {
  resumeText: string;
  jobDescription: string;
  jobTitle?: string | string[];
};

const SKILL_CATALOG: [string, string[]][] = [
  ['JavaScript', ['javascript', 'js', 'ecmascript']],
  ['TypeScript', ['typescript', 'ts']],
  ['React', ['react', 'react.js', 'reactjs']],
  ['Next.js', ['next.js', 'nextjs']],
  ['Node.js', ['node.js', 'nodejs']],
  ['Express.js', ['express', 'express.js']],
  ['MongoDB', ['mongodb', 'mongo']],
  ['SQL', ['sql', 'structured query language']],
  ['PostgreSQL', ['postgresql', 'postgres']],
  ['MySQL', ['mysql']],
  ['Python', ['python']],
  ['Java', ['java']],
  ['Go', ['go', 'golang']],
  ['C++', ['c++', 'cpp']],
  ['C#', ['c#', 'csharp']],
  ['Spring Boot', ['spring boot', 'springboot']],
  ['Docker', ['docker', 'containerization']],
  ['Kubernetes', ['kubernetes', 'k8s']],
  ['AWS', ['aws', 'amazon web services']],
  ['Azure', ['azure', 'microsoft azure']],
  ['GCP', ['gcp', 'google cloud platform']],
  ['Git', ['git']],
  ['CI/CD', ['ci/cd', 'continuous integration', 'continuous delivery']],
  ['Linux', ['linux']],
  ['REST API', ['rest api', 'restful api', 'restful', 'rest']],
  ['GraphQL', ['graphql']],
  ['Redis', ['redis']],
  ['Kafka', ['kafka', 'apache kafka']],
  ['RabbitMQ', ['rabbitmq']],
  ['Terraform', ['terraform']],
  ['HTML', ['html', 'html5']],
  ['CSS', ['css', 'css3']],
  ['Tailwind CSS', ['tailwind', 'tailwindcss']],
  ['Vue.js', ['vue', 'vue.js']],
  ['Angular', ['angular']],
  ['Redux', ['redux']],
  ['Jest', ['jest']],
  ['Cypress', ['cypress']],
  ['Playwright', ['playwright']],
  ['Selenium', ['selenium']],
  ['Agile', ['agile']],
  ['Scrum', ['scrum']],
  ['Jira', ['jira']],
  ['Machine Learning', ['machine learning', 'ml']],
  ['Deep Learning', ['deep learning']],
  ['NLP', ['natural language processing', 'nlp']],
  ['TensorFlow', ['tensorflow']],
  ['PyTorch', ['pytorch']],
  ['Pandas', ['pandas']],
  ['NumPy', ['numpy']],
  ['Tableau', ['tableau']],
  ['Power BI', ['power bi', 'powerbi']],
  ['Excel', ['excel', 'microsoft excel']],
  ['Data Analysis', ['data analysis', 'data analytics']],
  ['Data Structures', ['data structures']],
  ['Algorithms', ['algorithms', 'algorithm design']],
  ['OOP', ['object oriented programming', 'oop']],
  ['DBMS', ['dbms', 'database management systems']],
  ['Operating Systems', ['operating systems', 'os concepts']],
  ['Computer Networks', ['computer networks', 'networking']],
  ['System Design', ['system design', 'distributed systems']],
  ['Microservices', ['microservices', 'microservice architecture']],
  ['OAuth', ['oauth', 'oauth2']],
  ['JWT', ['jwt', 'json web token']],
  ['Security', ['application security', 'cyber security', 'cybersecurity']],
];

const canonicalize = (value: string | string[] = '') => String(value)
  .toLowerCase()
  .replace(/[^a-z0-9+#./\s-]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const escapeRegex = (value: string) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const hasPhrase = (text: string, phrase: string) => {
  const normalized = canonicalize(text);
  const target = canonicalize(phrase);
  if (!target) return false;
  return new RegExp(`(^|[^a-z0-9+#])${escapeRegex(target)}(?=$|[^a-z0-9+#])`, 'i').test(normalized);
};

const clamp = (value: number, min = 0, max = 100) => Math.min(max, Math.max(min, Math.round(value)));

const extractEvidence = (text: string, terms: string[]) => {
  const lines = String(text || '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);

  for (const line of lines) {
    if (terms.some((term) => hasPhrase(line, term))) {
      return line.replace(/^[-*•]\s*/, '').slice(0, 240);
    }
  }

  const normalized = String(text || '').replace(/\s+/g, ' ').trim();
  for (const term of terms) {
    const match = normalized.match(new RegExp(`.{0,55}${escapeRegex(term)}.{0,85}`, 'i'));
    if (match) return match[0].trim().slice(0, 240);
  }
  return '';
};

const extractRequirements = (jdText: string): Requirement[] => {
  const entries: Requirement[] = [];
  const seen = new Set();
  const normalizedJd = String(jdText || '');
  const lines = normalizedJd.split(/\n+/).map((line) => line.trim()).filter(Boolean);

  for (const [canonical, aliases] of SKILL_CATALOG) {
    const terms = [canonical, ...aliases];
    const matchingTerm = terms.find((term) => hasPhrase(normalizedJd, term));
    if (!matchingTerm) continue;
    const matchingLine = lines.find((line) => terms.some((term) => hasPhrase(line, term))) || normalizedJd;
    const normalizedMatch = canonicalize(matchingTerm);
    const termIndex = canonicalize(normalizedJd).indexOf(normalizedMatch);
    const normalizedText = canonicalize(normalizedJd);
    const beforeTerm = normalizedText.slice(0, termIndex);
    const lastPreferred = Math.max(
      beforeTerm.lastIndexOf('preferred'),
      beforeTerm.lastIndexOf('nice to have'),
      beforeTerm.lastIndexOf('optional'),
      beforeTerm.lastIndexOf('bonus'),
      beforeTerm.lastIndexOf('desirable'),
    );
    const lastRequired = Math.max(
      beforeTerm.lastIndexOf('required'),
      beforeTerm.lastIndexOf('must'),
      beforeTerm.lastIndexOf('mandatory'),
      beforeTerm.lastIndexOf('essential'),
      beforeTerm.lastIndexOf('minimum'),
      beforeTerm.lastIndexOf('need to have'),
    );
    const preferred = lastPreferred > lastRequired;
    const required = lastRequired >= 0;
    const priority = preferred ? 'preferred' : required ? 'required' : 'required';
    const key = canonical.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push({ requirement: canonical, aliases: terms, priority, source: matchingLine.slice(0, 240) });
  }

  return entries;
};

const extractResumeSections = (resumeText: string) => {
  const text = String(resumeText || '');
  return {
    summary: /\b(summary|profile|objective|professional overview)\b/i.test(text),
    experience: /\b(experience|employment|work history|professional experience)\b/i.test(text),
    skills: /\b(skills|technologies|technical skills|core competencies)\b/i.test(text),
    education: /\b(education|academic|qualifications)\b/i.test(text),
    projects: /\b(projects|selected projects|academic projects|portfolio)\b/i.test(text),
    certifications: /\b(certifications?|licenses?)\b/i.test(text),
  };
};

const countQuantifiedAchievements = (text: string) => {
  const matches = String(text || '').match(/\b\d+(?:\.\d+)?\s*(?:%|percent|x|k|million|billion)(?=\s|$|[,.])/gi) || [];
  return matches.length;
};

const extractYears = (text: string) => {
  const matches = [...String(text || '').matchAll(/(\d+(?:\.\d+)?)\s*(?:\+)?\s*(?:years?|yrs?)\b/gi)];
  return matches.map((match) => Number(match[1])).filter(Number.isFinite);
};

const extractDateRanges = (text: string) => {
  const ranges = [...String(text || '').matchAll(/(20\d{2}|19\d{2})\s*(?:-|–|—|to)\s*(20\d{2}|19\d{2}|present|current)/gi)];
  return ranges.map((match) => {
    const start = Number(match[1]);
    const end = /present|current/i.test(match[2]) ? new Date().getFullYear() : Number(match[2]);
    return Math.max(0, end - start);
  });
};

const scoreReadability = (resumeText: string) => {
  const text = String(resumeText || '').trim();
  const sections = extractResumeSections(text);
  const sectionCount = Object.values(sections).filter(Boolean).length;
  const email = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text);
  const phone = /(?:\+?\d[\d\s().-]{7,}\d)/.test(text);
  const bullets = (text.match(/^[-*•]\s+/gm) || []).length;
  const quantified = countQuantifiedAchievements(text);
  const dates = extractDateRanges(text);

  const dimensions = {
    contact: clamp((email ? 10 : 0) + (phone ? 5 : 0), 0, 15),
    sections: clamp((sectionCount / 6) * 35, 0, 35),
    bullets: clamp(Math.min(10, bullets * 1.5), 0, 10),
    quantifiedImpact: clamp(Math.min(20, quantified * 5), 0, 20),
    length: clamp(text.length >= 400 && text.length <= 9000 ? 10 : text.length >= 180 ? 6 : 2, 0, 10),
    dates: clamp(dates.length ? Math.min(10, 5 + dates.length * 2) : 4, 0, 10),
  };

  return {
    score: clamp(Object.values(dimensions).reduce((sum, value) => sum + value, 0), 0, 100),
    dimensions,
    sections,
    issues: [
      ...(!email ? ['Add a professional email address.'] : []),
      ...(!phone ? ['Add a phone number for recruiter contact.'] : []),
      ...(sectionCount < 4 ? ['Use standard sections: Summary, Skills, Experience, Education, and Projects.'] : []),
      ...(bullets < 3 ? ['Use bullet points to make accomplishments easier to parse.'] : []),
      ...(quantified === 0 ? ['Add measurable outcomes such as percentages, time saved, revenue, or scale.'] : []),
      ...(dates.length === 0 ? ['Add clear employment or project dates.'] : []),
    ],
  };
};

const calculateExperienceScore = (resumeText: string, jdText: string) => {
  const jdYears = extractYears(jdText);
  const resumeYears = extractYears(resumeText);
  const resumeDateYears = extractDateRanges(resumeText);
  const candidateYears = Math.max(...resumeYears, ...resumeDateYears, 0);
  const requiredYears = jdYears.length ? Math.max(...jdYears) : null;

  if (requiredYears === null) {
    return { score: 70, evidence: 'No minimum experience requirement was explicitly stated in the job description.' };
  }
  if (!candidateYears) {
    return {
      score: 35,
      evidence: 'The resume does not clearly state years of experience or date ranges.',
    };
  }

  return {
    score: clamp((candidateYears / requiredYears) * 100, 0, 100),
    evidence: `Resume indicates about ${candidateYears} year(s) of experience; job description requires ${requiredYears}.`,
  };
};

const scoreRoleRelevance = (resumeText: string, jobTitle: string | string[]) => {
  const title = canonicalize(jobTitle);
  if (!title) return { score: 70, evidence: 'No target role title was supplied.' };
  const titleTerms = title.split(' ').filter((term) => term.length >= 3 && !['engineer', 'developer', 'specialist', 'manager'].includes(term));
  if (!titleTerms.length) return { score: 70, evidence: 'The target role title was too generic for precise matching.' };
  const matched = titleTerms.filter((term) => hasPhrase(resumeText, term));
  return {
    score: clamp((matched.length / titleTerms.length) * 100, 0, 100),
    evidence: matched.length
      ? `Resume text includes target-role terms: ${matched.join(', ')}.`
      : 'The resume does not clearly repeat target-role terminology.',
  };
};

const buildPriorityActions = ({
  missingRequirements,
  readability,
  strengths,
  weaknesses,
}: {
  missingRequirements: RequirementMatch[];
  readability: Readability;
  strengths: { title: string; detail: string; evidence: string }[];
  weaknesses: { title: string; detail: string; impact: string; priority: string }[];
}) => {
  const actions = [];
  for (const item of missingRequirements.filter((entry) => entry.priority === 'required').slice(0, 5)) {
    actions.push({
      priority: 'critical',
      title: `Add truthful evidence for ${item.requirement}`,
      detail: 'Only add this skill if you genuinely have experience. Place it in Skills and support it with a project or work bullet.',
      reason: 'It is a required job-description requirement.',
    });
  }
  if (readability.dimensions.quantifiedImpact < 12) {
    actions.push({
      priority: 'high',
      title: 'Quantify your strongest achievements',
      detail: 'Add percentages, time saved, users, revenue, throughput, or team scale only when facts are known.',
      reason: 'The resume currently has weak measurable evidence.',
    });
  }
  const sectionCount = Object.values(readability.sections || {}).filter(Boolean).length;
  if (sectionCount < 4) {
    actions.push({
      priority: 'high',
      title: 'Use standard ATS-friendly sections',
      detail: 'Use clear headings for Summary, Skills, Experience, Education, and Projects.',
      reason: 'The current section structure may reduce parsing reliability.',
    });
  }
  if (weaknesses.length > strengths.length) {
    actions.push({
      priority: 'medium',
      title: 'Reorder your resume around the target role',
      detail: 'Move the most relevant skills, projects, and achievements near the top.',
      reason: 'The target-role evidence is not currently concentrated enough.',
    });
  }
  return actions.slice(0, 8);
};

const buildBulletRewrites = (resumeText: string, matchedRequirements: RequirementMatch[]) => {
  const verbMap = [
    [/^worked on\b/i, 'Developed'],
    [/^responsible for\b/i, 'Led'],
    [/^helped\b/i, 'Contributed to'],
    [/^did\b/i, 'Delivered'],
    [/^was involved in\b/i, 'Contributed to'],
  ] as [RegExp, string][];
  const matchedTerms = matchedRequirements.flatMap((item) => item.aliases ?? []);
  const bullets = String(resumeText || '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => /^[-*•]\s/.test(line))
    .map((line) => line.replace(/^[-*•]\s*/, '').trim());

  return bullets
    .filter((bullet) => matchedTerms.some((term) => hasPhrase(bullet, term)))
    .slice(0, 5)
    .map((original) => {
      let rewritten = original;
      for (const [pattern, verb] of verbMap) {
        if (pattern.test(rewritten)) {
          rewritten = rewritten.replace(pattern, verb);
          break;
        }
      }
      return {
        original,
        rewritten,
        rationale: 'Strengthened the action verb without adding facts, metrics, or technologies.',
        truthful: true,
      };
    })
    .filter((item) => item.original !== item.rewritten);
};

const buildRecommendedPractice = (missingRequirements: RequirementMatch[]) => {
  const joined = missingRequirements.map((item) => item.requirement).join(' ').toLowerCase();
  const suggestions = [];
  if (/sql|postgres|mysql|database|dbms/.test(joined)) {
    suggestions.push({ title: 'Practice SQL & Database Queries', path: '/student/coding-practice?category=sql', reason: 'The target role requires database skills.' });
  }
  if (/algorithm|data structures|java|python|c\+\+|system design/.test(joined)) {
    suggestions.push({ title: 'Sharpen DSA & Problem Solving', path: '/student/coding-practice?category=dsa', reason: 'The target role highlights algorithmic or language proficiency.' });
  }
  if (/operating systems|computer networks|dbms|oop/.test(joined)) {
    suggestions.push({ title: 'Review Core CS Fundamentals', path: '/student/coding-practice?category=core-cs', reason: 'Core CS requirements appear in the job description.' });
  }
  suggestions.push({ title: 'Run a Role-Tailored Mock Interview', path: '/interviews/new', reason: 'Practice explaining the missing requirements with truthful evidence.' });
  return suggestions.slice(0, 4);
};

const analyzeResumeSections = (resumeText: string) => {
  const sections = extractResumeSections(resumeText);
  const missing = Object.entries(sections)
    .filter(([, present]) => !present)
    .map(([name]) => name);
  const lines = String(resumeText || '').split(/\n+/).map((line) => line.trim()).filter(Boolean);
  const weakBullets = lines
    .filter((line) => /^[-*•]\s/.test(line))
    .map((line) => line.replace(/^[-*•]\s*/, '').trim())
    .filter((bullet) => {
      const hasActionVerb = /^(developed|built|created|led|designed|implemented|delivered|optimized|reduced|increased|launched|managed|improved)\b/i.test(bullet);
      const hasMetric = /\b\d+(?:\.\d+)?\s*(?:%|percent|x|users?|customers?|requests?|million|billion)\b/i.test(bullet);
      return !hasActionVerb || (!hasMetric && bullet.length < 180);
    })
    .slice(0, 8)
    .map((bullet) => ({
      bullet,
      issue: 'Weak action or measurable-impact structure',
      recommendation: 'Start with a truthful action verb and add a known metric only if it exists in your experience.',
    }));
  const formattingIssues = [
    ...(!/^[-*•]/m.test(resumeText) ? ['No recognizable bullet points detected.'] : []),
    ...(!/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2}/i.test(resumeText) ? ['Professional email address is missing or not clearly parsed.'] : []),
    ...(!/20\d{2}|19\d{2}/.test(resumeText) ? ['Employment or project dates could not be detected.'] : []),
  ];
  return { sections, missingSections: missing, weakBullets, formattingIssues };
};

function analyzeResumeAgainstJd({ resumeText, jobDescription, jobTitle = '' }: ResumeAnalysisInput) {
  const resume = String(resumeText || '').trim();
  const jd = String(jobDescription || '').trim();
  const requirements = extractRequirements(jd);
  const required = requirements.filter((item) => item.priority === 'required');
  const preferred = requirements.filter((item) => item.priority === 'preferred');

  const matchedRequirements: RequirementMatch[] = [];
  const missingRequirements: RequirementMatch[] = [];

  for (const requirement of requirements) {
    const evidence = extractEvidence(resume, requirement.aliases);
    const matched = Boolean(evidence);
    const entry: RequirementMatch = {
      requirement: requirement.requirement,
      priority: requirement.priority,
      source: requirement.source,
      evidence,
      matchType: matched ? 'exact_or_alias' : 'missing',
      confidence: matched ? 0.92 : 0,
    };
    (matched ? matchedRequirements : missingRequirements).push(entry);
  }

  const requiredCoverage = required.length
    ? (required.filter((item) => matchedRequirements.some((match) => match.requirement === item.requirement)).length / required.length) * 100
    : 70;
  const preferredCoverage = preferred.length
    ? (preferred.filter((item) => matchedRequirements.some((match) => match.requirement === item.requirement)).length / preferred.length) * 100
    : 70;

  const experience = calculateExperienceScore(resume, jd);
  const roleRelevance = scoreRoleRelevance(resume, jobTitle);
  const projectEvidence = /\b(projects?|portfolio|built|developed|created)\b/i.test(resume) ? 80 : 45;
  const roleMatchScore = clamp(
    (requiredCoverage * 0.45) +
    (experience.score * 0.25) +
    (projectEvidence * 0.15) +
    (roleRelevance.score * 0.15),
  );

  const readability = scoreReadability(resume);
  const overallScore = clamp((roleMatchScore * 0.7) + (readability.score * 0.3));
  const confidence = resume.length >= 700 && requirements.length >= 4
    ? 'high'
    : resume.length >= 300 && requirements.length >= 2
      ? 'medium'
      : 'low';

  const dimensions = [
    { key: 'requiredSkills', label: 'Required skill coverage', score: clamp(requiredCoverage), weight: 45, status: requiredCoverage >= 80 ? 'strong' : requiredCoverage >= 55 ? 'fair' : 'weak', summary: `${matchedRequirements.filter((item) => item.priority === 'required').length} of ${required.length} required requirements have resume evidence.` },
    { key: 'experience', label: 'Experience alignment', score: experience.score, weight: 25, status: experience.score >= 80 ? 'strong' : experience.score >= 55 ? 'fair' : 'weak', summary: experience.evidence },
    { key: 'projects', label: 'Project evidence', score: projectEvidence, weight: 15, status: projectEvidence >= 80 ? 'strong' : 'fair', summary: projectEvidence >= 80 ? 'Resume contains project or implementation evidence.' : 'Project evidence is limited or unclear.' },
    { key: 'roleRelevance', label: 'Target-role relevance', score: roleRelevance.score, weight: 15, status: roleRelevance.score >= 80 ? 'strong' : roleRelevance.score >= 55 ? 'fair' : 'weak', summary: roleRelevance.evidence },
  ];

  const strengths = dimensions
    .filter((item) => item.score >= 80)
    .map((item) => ({ title: item.label, detail: item.summary, evidence: item.summary }));
  const weaknesses = dimensions
    .filter((item) => item.score < 55)
    .map((item) => ({ title: item.label, detail: item.summary, impact: 'high', priority: 'high' }));

  if (readability.dimensions.quantifiedImpact >= 12) {
    strengths.push({ title: 'Measurable impact', detail: 'Resume includes quantified achievements.', evidence: `${countQuantifiedAchievements(resume)} measurable result(s) detected.` });
  } else {
    weaknesses.push({ title: 'Quantified achievements', detail: 'Few or no measurable outcomes were detected.', impact: 'high', priority: 'high' });
  }

  const priorityActions = buildPriorityActions({
    missingRequirements,
    readability,
    strengths,
    weaknesses,
  });

  const matchedKeywords = matchedRequirements.map((item) => item.requirement);
  const missingKeywords = missingRequirements.map((item) => item.requirement);
  const sectionAnalysis = analyzeResumeSections(resume);

  return {
    engineVersion: ATS_ENGINE_VERSION,
    atsScore: overallScore,
    overallScore,
    roleMatchScore,
    atsReadabilityScore: readability.score,
    confidence,
    evaluationMode: 'evidence_based',
    aiAvailable: false,
    summary: `Overall ${overallScore}/100: ${roleMatchScore}/100 role match and ${readability.score}/100 ATS readability.`,
    matchExplanation: `${matchedRequirements.length} of ${requirements.length} job requirements have resume evidence.`,
    matchedKeywords,
    missingKeywords,
    matchedSkills: matchedKeywords,
    missingSkills: missingKeywords,
    matchedRequirements,
    missingRequirements,
    requiredRequirements: required.map((item) => ({
      ...item,
      evidence: matchedRequirements.find((match) => match.requirement === item.requirement)?.evidence || '',
      matchType: matchedRequirements.some((match) => match.requirement === item.requirement) ? 'exact_or_alias' : 'missing',
    })),
    preferredRequirements: preferred.map((item) => ({
      ...item,
      evidence: matchedRequirements.find((match) => match.requirement === item.requirement)?.evidence || '',
      matchType: matchedRequirements.some((match) => match.requirement === item.requirement) ? 'exact_or_alias' : 'missing',
    })),
    sectionAnalysis,
    weakResumeBullets: sectionAnalysis.weakBullets,
    formattingIssues: sectionAnalysis.formattingIssues,
    recommendationExplanation: 'Recommendations are derived only from text present in the resume and job description; no employment experience or achievements were invented.',
    dimensions,
    strengths,
    weaknesses,
    priorityActions,
    atsIssues: readability.issues,
    bulletRewrites: buildBulletRewrites(resume, matchedRequirements),
    recommendedPractice: buildRecommendedPractice(missingRequirements),
    scoreBreakdown: {
      roleMatchWeight: 70,
      atsReadabilityWeight: 30,
      requiredSkillCoverage: clamp(requiredCoverage),
      preferredSkillCoverage: clamp(preferredCoverage),
      experienceScore: experience.score,
      roleRelevanceScore: roleRelevance.score,
    },
  };
}

module.exports = {
  ATS_ENGINE_VERSION,
  analyzeResumeAgainstJd,
  extractRequirements,
  extractResumeSections,
  scoreReadability,
  analyzeResumeSections,
};
