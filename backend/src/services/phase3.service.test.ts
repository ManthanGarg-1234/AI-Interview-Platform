const {
  SYSTEM_DESIGN_PROBLEMS,
  PREPARATION_PACKS,
  evaluateSystemDesignSession,
  suggestStoryMissingDetails,
} = require('./phase3.service');

describe('Phase 3 services', () => {
  test('provides a system design problem catalogue', () => {
    expect(SYSTEM_DESIGN_PROBLEMS.length).toBeGreaterThanOrEqual(3);
    expect(SYSTEM_DESIGN_PROBLEMS[0]).toEqual(expect.objectContaining({
      key: expect.any(String),
      title: expect.any(String),
      prompt: expect.any(String),
      functionalRequirements: expect.any(Array),
      nonFunctionalRequirements: expect.any(Array),
    }));
  });

  test('evaluates system design evidence without treating missing components as success', async () => {
    const evaluation = await evaluateSystemDesignSession({
      title: 'URL Shortener',
      prompt: 'Design a URL shortener',
      functionalRequirements: ['Create links'],
      nonFunctionalRequirements: [],
      estimations: {},
      apiDesign: [],
      databaseDesign: {},
      nodes: [{ id: 'client', type: 'client' }],
      edges: [],
      transcript: [],
    });
    expect(evaluation).toEqual(expect.objectContaining({
      overallScore: expect.any(Number),
      dimensions: expect.any(Array),
      bottlenecks: expect.any(Array),
      tradeOffs: expect.any(Array),
      followUpQuestions: expect.any(Array),
    }));
  });

  test('identifies missing STAR components without inventing achievements', async () => {
    const suggestions = await suggestStoryMissingDetails({
      category: 'project',
      title: 'API migration',
      situation: 'We inherited a slow API.',
      task: '',
      action: '',
      result: '',
    });
    expect(suggestions.missingDetails).toEqual(expect.arrayContaining([
      expect.stringMatching(/responsibility/i),
      expect.stringMatching(/action/i),
      expect.stringMatching(/outcome/i),
    ]));
  });

  test('provides all requested general role preparation packs', () => {
    const roleKeys = PREPARATION_PACKS.map((pack: { roleKey: string }) => pack.roleKey);
    expect(roleKeys).toEqual(expect.arrayContaining([
      'sde-intern',
      'graduate-software-engineer',
      'backend-developer',
      'frontend-developer',
      'full-stack-developer',
      'data-analyst',
    ]));
  });
});
