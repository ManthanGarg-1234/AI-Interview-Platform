const { analyzeRecurringWeaknesses, compareCompatibleSessions } = require('./interviewInsights.service');

const makeSession = (id: string, overrides: Record<string, unknown> = {}) => ({
  _id: id, status: 'completed', evaluationStatus: 'complete', completedAt: new Date(`2026-01-0${id}T00:00:00Z`), overallScore: 60 + Number(id),
  interviewId: { _id: `i${id}`, jobTitle: 'Backend Engineer', questionTypes: ['technical'], questions: [{ _id: `q${id}`, category: 'technical' }] },
  answers: [{ _id: `a${id}`, questionId: `q${id}`, answerText: 'I would use a hash map.', aiScore: 4,
    evaluationStatus: 'complete', evaluation: { weaknesses: ['SQL joins'], missingConcepts: [], dimensions: [] } }],
  skillEvaluation: [{ name: 'Problem solving', score: Number(id) }], ...overrides,
});

test('requires evidence across multiple completed interviews and excludes failed or unanswered evaluations', () => {
  const one = makeSession('1');
  expect(analyzeRecurringWeaknesses([one])).toHaveLength(0);
  const failed = makeSession('2', { evaluationStatus: 'failed' });
  const unanswered = makeSession('3', { answers: [{ evaluationStatus: 'not_assessed', skipped: true, answerText: '' }] });
  const recurring = analyzeRecurringWeaknesses([one, failed, unanswered]);
  expect(recurring).toHaveLength(0);
  const result = analyzeRecurringWeaknesses([one, makeSession('4')]);
  expect(result).toHaveLength(1);
  expect(result[0].supportingObservations).toBe(2);
  expect(result[0].evidenceReferences).toHaveLength(2);
});

test('does not mix interview rubrics and compares only compatible completed scored sessions', () => {
  const first = makeSession('1');
  const second = makeSession('2');
  const incompatible = makeSession('3', { interviewId: { ...first.interviewId, questionTypes: ['behavioral'] } });
  const incomplete = makeSession('4', { status: 'in_progress' });
  const comparisons = compareCompatibleSessions([first, second, incompatible, incomplete]);
  expect(comparisons).toHaveLength(1);
  expect(comparisons[0].comparableCount).toBe(2);
  expect(comparisons[0].change).toBe(1);
  expect(comparisons[0].skillChanges).toEqual([{ skill: 'Problem solving', previous: 1, latest: 2, change: 1 }]);
});
