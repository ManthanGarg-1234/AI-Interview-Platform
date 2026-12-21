jest.mock('../config/groq', () => ({ chat: { completions: { create: jest.fn() } } }));
jest.mock('./rag.service', () => ({ extractContextViaRAG: jest.fn().mockResolvedValue('React, TypeScript, and the candidate project context.'), buildSemanticChunks: jest.fn(), createAndStoreEmbeddings: jest.fn(), retrieveContextForTopic: jest.fn() }));
jest.mock('../models/SystemPrompt.model', () => ({ findOne: jest.fn().mockRejectedValue(new Error('not configured')) }));

const groq = require('../config/groq');
const { generateInterviewQuestions, evaluateAnswer } = require('./ai.service');

describe('interview AI services', () => {
  beforeEach(() => jest.clearAllMocks());

  test('generates selected question categories and validates question content', async () => {
    groq.chat.completions.create.mockResolvedValue({ choices: [{ message: { content: JSON.stringify({ questions: [
      { questionText: 'How did you manage React state in your project?', category: 'technical', difficulty: 'medium', expectedKeywords: ['state'] },
      { questionText: 'Describe a time you worked through a difficult bug.', category: 'behavioral', difficulty: 'hard', expectedKeywords: ['action'] },
    ] }) } }] });
    const result = await generateInterviewQuestions({ jobTitle: 'Frontend Engineer', jobDescription: 'Build interfaces'.repeat(8), experienceLevel: 'mid', numberOfQuestions: 2, questionTypes: ['technical', 'behavioral'], resumeText: 'Built a React project.' });
    expect(result).toHaveLength(2);
    expect(result.map((question: { category: string }) => question.category)).toEqual(['technical', 'behavioral']);
  });

  test('rejects malformed structured evaluations and fabricated evidence', async () => {
    groq.chat.completions.create.mockResolvedValue({ choices: [{ message: { content: JSON.stringify({ score: 8, status: 'correct', feedback: 'Good.', dimensions: [{ name: 'Accuracy', score: 8, assessment: 'Accurate.', evidence: 'I used Redis.', suggestion: 'Explain tradeoffs.' }], strengths: [], weaknesses: [], missingConcepts: [], inaccuracies: [], improvedAnswer: '', followUpRecommendations: [] }) } }] });
    await expect(evaluateAnswer({ questionText: 'How do you cache?', answerText: 'I used a cache.', expectedKeywords: [], jobTitle: 'Engineer' })).rejects.toThrow(/evidence absent/);
  });

  test('validates explicit STAR evidence for behavioral answers', async () => {
    const answerText = 'At launch, I was responsible for the migration. I wrote a staged rollout and reduced downtime.';
    groq.chat.completions.create.mockResolvedValue({ choices: [{ message: { content: JSON.stringify({ score: 8, status: 'correct', feedback: 'Clear example.', dimensions: [], strengths: [], weaknesses: [], missingConcepts: [], inaccuracies: [], improvedAnswer: '', followUpRecommendations: [], starEvaluation: {
      situation: { status: 'present', evidence: 'At launch', suggestion: 'Add the scale of the launch.' },
      task: { status: 'present', evidence: 'I was responsible for the migration', suggestion: 'Clarify the success criteria.' },
      action: { status: 'present', evidence: 'I wrote a staged rollout', suggestion: 'Explain why you chose this approach.' },
      result: { status: 'present', evidence: 'reduced downtime', suggestion: 'Quantify the reduction if known.' },
    } }) } }] });
    const result = await evaluateAnswer({ questionText: 'Tell me about a project.', answerText, jobTitle: 'Engineer', category: 'behavioral' });
    expect(result.starEvaluation.situation.status).toBe('present');
    expect(groq.chat.completions.create).toHaveBeenCalledWith(
      expect.objectContaining({ max_tokens: 900 }),
    );
  });

  test('rejects fabricated STAR evidence and does not apply STAR to technical questions', async () => {
    const base = { score: 7, status: 'correct', feedback: 'Good.', dimensions: [], strengths: [], weaknesses: [], missingConcepts: [], inaccuracies: [], improvedAnswer: '', followUpRecommendations: [] };
    const starEvaluation = Object.fromEntries(['situation', 'task', 'action', 'result'].map((key) => [key, { status: 'present', evidence: 'invented result', suggestion: 'Add details.' }]));
    groq.chat.completions.create.mockResolvedValueOnce({ choices: [{ message: { content: JSON.stringify({ ...base, starEvaluation }) } }] });
    await expect(evaluateAnswer({ questionText: 'Tell me about a time.', answerText: 'I made a change.', jobTitle: 'Engineer', category: 'behavioral' })).rejects.toThrow(/STAR evidence absent/);
    groq.chat.completions.create.mockResolvedValueOnce({ choices: [{ message: { content: JSON.stringify({ ...base, starEvaluation }) } }] });
    const technical = await evaluateAnswer({ questionText: 'Explain a hash map.', answerText: 'I made a change.', jobTitle: 'Engineer', category: 'technical' });
    expect(technical.starEvaluation).toBeUndefined();
    expect(technical.evidenceSufficiency).toBe('insufficient');
    expect(technical.confidence).toBe('low');
    expect(technical.modelAnswerComparison).toBeDefined();
  });
});
