import type { PracticeCategoryDefinition, PracticeQuestion } from './practiceCatalog.types';

const { categories, knownQuestions } = require('./practiceCatalog') as {
  categories: PracticeCategoryDefinition[];
  knownQuestions: PracticeQuestion[];
};

describe('curated practice catalog', () => {
  test('has unique stable slugs and valid mode-specific answer/destination data', () => {
    const slugs = knownQuestions.map((question) => question.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const question of knownQuestions) {
      if (question.mode === 'INTERNAL') {
        expect(question.content).toBeTruthy();
        expect(question.explanation).toBeTruthy();
        expect(question.destinations).toHaveLength(0);
        if (question.practiceType === 'single_choice' || question.practiceType === 'multiple_choice') {
          const options = question.options || [];
          expect(options.length).toBeGreaterThanOrEqual(2);
          const keys: string[] = Array.isArray(question.answerKey)
            ? question.answerKey
            : [question.answerKey || ''];
          expect(keys.length).toBeGreaterThan(0);
          expect(keys.every((key) => options.some((option) => option.id === key))).toBe(true);
        }
        if (question.practiceType === 'conceptual') expect(question.referenceAnswer).toBeTruthy();
      } else {
        expect(question.destinations.length).toBeGreaterThan(0);
        for (const destination of question.destinations) {
          expect(new URL(destination.url).protocol).toBe('https:');
          expect(destination.platform).toBeTruthy();
        }
      }
    }
  });

  test('contains the requested complete internal category banks', () => {
    const counts = Object.fromEntries(['aptitude', 'reasoning', 'verbal', 'core-cs', 'fundamentals'].map((category) => [category, knownQuestions.filter((question) => question.category === category && question.mode === 'INTERNAL').length]));
    expect(counts).toEqual({ aptitude: 100, reasoning: 80, verbal: 60, 'core-cs': 120, fundamentals: 80 });
  });

  test('company associations are accurately labeled as preparation, not reported interview questions', () => {
    for (const question of knownQuestions) {
      expect(question.companyAssociations).toHaveLength(10);
      expect((question.companyAssociations || []).every((association) => association.classification === 'company_relevant_preparation')).toBe(true);
    }
  });

  test('every seeded question references a declared category and sheet', () => {
    const byId = new Map(categories.map(([id, , , , sheets]) => [id, sheets]));
    for (const question of knownQuestions) {
      expect(byId.has(question.category)).toBe(true);
      expect(byId.get(question.category)).toContain(question.sheet);
    }
  });

  test('provides the requested DSA and SQL sheet sequence without fake count metadata', () => {
    const dsa = categories.find(([id]) => id === 'dsa')![4];
    const sql = categories.find(([id]) => id === 'sql')![4];
    expect(dsa).toHaveLength(14);
    expect(sql).toHaveLength(7);
    expect(knownQuestions.every((question) => question.title && question.difficulty && question.type)).toBe(true);
  });

  test('covers the Phase 2 DSA sheet targets and at least 50 SQL exercises', () => {
    const dsaTargets = {
      Arrays: 20, Strings: 20, 'Binary Search': 15, 'Linked Lists': 15,
      'Stack and Queue': 15, 'Recursion and Backtracking': 15,
      'Trees and Binary Trees': 20, 'Heaps and Priority Queues': 10,
      'Greedy Algorithms': 15, Graphs: 20, 'Dynamic Programming': 20,
      'Bit Manipulation': 10, Tries: 10,
    };
    for (const [sheet, target] of Object.entries(dsaTargets)) {
      expect(knownQuestions.filter((question) => question.category === 'dsa' && question.sheet === sheet)).toHaveLength(target);
    }
    expect(knownQuestions.filter((question) => question.category === 'sql').length).toBeGreaterThanOrEqual(50);
  });
});
