const normalize = (value) => String(value || '').toLowerCase().replace(/[^a-z0-9+#.]+/g, ' ').trim();

const getComparableKey = (interview = {}) => {
  const record = interview || {};
  return JSON.stringify({
    types: [...(record.questionTypes || [])].sort(),
    role: normalize(record.jobTitle),
  });
};

function analyzeRecurringWeaknesses(sessions) {
  const groups = new Map();
  for (const session of sessions || []) {
    if (session.status !== 'completed' || session.evaluationStatus === 'failed') continue;
    const interview = session.interviewId || {};
    const rubric = getComparableKey(interview);
    for (const answer of session.answers || []) {
      if (answer.evaluationStatus !== 'complete' || answer.skipped || !answer.answerText?.trim() || !answer.evaluation) continue;
      const question = (interview.questions || []).find((item) => String(item._id) === String(answer.questionId));
      const category = question?.category || 'unknown';
      const evidenceRows = [];
      for (const text of [...(answer.evaluation.weaknesses || []), ...(answer.evaluation.missingConcepts || [])]) {
        if (typeof text === 'string' && text.trim()) evidenceRows.push({ topic: text.trim(), evidence: answer.answerText.slice(0, 240), score: answer.aiScore });
      }
      for (const dimension of answer.evaluation.dimensions || []) {
        if (Number.isFinite(dimension.score) && dimension.score < 6 && dimension.name) evidenceRows.push({ topic: dimension.name.trim(), evidence: dimension.evidence || '', score: dimension.score });
      }
      for (const row of evidenceRows) {
        const topic = row.topic.slice(0, 120);
        const key = `${rubric}|${category}|${normalize(topic)}`;
        if (!groups.has(key)) groups.set(key, { topic, rubric, category, observations: [] });
        groups.get(key).observations.push({ sessionId: session._id, interviewId: interview._id || session.interviewId?._id || session._id, answerId: answer._id, date: session.completedAt || session.createdAt, ...row });
      }
    }
  }
  return [...groups.values()].filter((group) => new Set(group.observations.map((o) => String(o.interviewId))).size >= 2)
    .map((group) => {
      const observations = group.observations.sort((a, b) => new Date(a.date) - new Date(b.date));
      const scores = observations.map((o) => o.score).filter(Number.isFinite);
      const first = scores.slice(0, Math.ceil(scores.length / 2));
      const last = scores.slice(Math.floor(scores.length / 2));
      const avg = (list) => list.length ? list.reduce((sum, n) => sum + n, 0) / list.length : null;
      const firstAvg = avg(first); const lastAvg = avg(last);
      const trend = firstAvg === null || lastAvg === null ? 'insufficient data' : lastAvg - firstAvg >= 1 ? 'improving' : firstAvg - lastAvg >= 1 ? 'worsening' : 'stable';
      return {
        topic: group.topic, skillOrTopic: group.topic, category: group.category,
        supportingObservations: observations.length,
        evidenceReferences: observations.map(({ sessionId, interviewId, answerId, date, evidence }) => ({ sessionId, interviewId, answerId, date, evidence })),
        firstObserved: observations[0].date, mostRecent: observations.at(-1).date,
        severity: avg(scores) !== null && avg(scores) < 4 ? 'high' : avg(scores) !== null && avg(scores) < 6 ? 'moderate' : 'emerging',
        trend,
        recommendedAction: `Review ${group.topic} and practice explaining or applying it in a new interview answer.`,
        rubric: JSON.parse(group.rubric),
      };
    }).sort((a, b) => b.supportingObservations - a.supportingObservations);
}

function compareCompatibleSessions(sessions, { interviewType, targetRole, from, to } = {}) {
  const role = normalize(targetRole);
  const type = normalize(interviewType);
  const filtered = (sessions || []).filter((session) => {
    const interview = session.interviewId || {};
    // A completed session can outlive its interview if that interview is deleted.
    // It cannot be compared meaningfully without the interview's role/type.
    if (!session.interviewId || session.status !== 'completed' || session.overallScore == null || session.evaluationStatus === 'failed') return false;
    if (type && !(interview.questionTypes || []).some((item) => normalize(item) === type)) return false;
    if (role && !normalize(interview.jobTitle).includes(role)) return false;
    const date = new Date(session.completedAt || session.createdAt);
    if (from && date < new Date(from)) return false;
    if (to && date > new Date(`${to}T23:59:59.999Z`)) return false;
    return true;
  });
  const buckets = new Map();
  for (const session of filtered) {
    const key = getComparableKey(session.interviewId);
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(session);
  }
  return [...buckets.entries()].filter(([, rows]) => rows.length >= 2).map(([key, rows]) => {
    rows.sort((a, b) => new Date(a.completedAt || a.createdAt) - new Date(b.completedAt || b.createdAt));
    const previous = rows.at(-2); const latest = rows.at(-1);
    const previousSkills = new Map((previous.skillEvaluation || []).map((skill) => [normalize(skill.name), skill]));
    const skillChanges = (latest.skillEvaluation || []).flatMap((skill) => {
      const old = previousSkills.get(normalize(skill.name));
      return old ? [{ skill: skill.name, previous: old.score, latest: skill.score, change: Number((skill.score - old.score).toFixed(1)) }] : [];
    });
    return { interviewType: JSON.parse(key).types, targetRole: latest.interviewId?.jobTitle, comparableCount: rows.length,
      previousScore: previous.overallScore, latestScore: latest.overallScore,
      change: Number((latest.overallScore - previous.overallScore).toFixed(1)), skillChanges,
      history: rows.map((session) => ({ sessionId: session._id, score: session.overallScore, completedAt: session.completedAt || session.createdAt })) };
  });
}

module.exports = { analyzeRecurringWeaknesses, compareCompatibleSessions, getComparableKey };
