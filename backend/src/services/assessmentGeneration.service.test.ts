jest.mock('./aiClient', () => ({
  DEFAULT_MODEL: 'test-model',
  isGroqConfigured: jest.fn(),
  runChatCompletion: jest.fn(),
}));

const { isGroqConfigured, runChatCompletion } = require('./aiClient');
const { generateAssessmentQuestions, validateGeneratedQuestions } = require('./assessmentGeneration.service');

describe('assessmentGeneration.service', () => {
  beforeEach(() => jest.clearAllMocks());

  test('validates generated questions and keeps only requested topics', () => {
    const questions = validateGeneratedQuestions([
      {
        questionText: 'Which database constraint prevents duplicate values?',
        topic: 'Constraints',
        difficulty: 'Beginner',
        options: ['CHECK', 'UNIQUE', 'FOREIGN KEY', 'DEFAULT'],
        correctIndex: 1,
        explanation: 'UNIQUE prevents duplicate values in a constrained column.',
      },
      {
        questionText: 'This question belongs to a different topic.',
        topic: 'Views',
        difficulty: 'Beginner',
        options: ['A', 'B', 'C', 'D'],
        correctIndex: 0,
        explanation: 'This explanation is deliberately long enough for validation.',
      },
    ], { count: 1, difficulty: 'Beginner', topics: ['Constraints'] });

    expect(questions).toHaveLength(1);
    expect(questions[0].topic).toBe('Constraints');
  });

  test('generates a complete assessment when the provider is configured', async () => {
    isGroqConfigured.mockReturnValue(true);
    runChatCompletion.mockResolvedValue({
      choices: [{
        message: {
          content: JSON.stringify({
            questions: Array.from({ length: 4 }, (_, index) => ({
              questionText: `Generated constraint question ${index + 1} with enough detail`,
              topic: 'Constraints',
              difficulty: 'Beginner',
              options: ['A', 'B', 'C', 'D'],
              correctIndex: index % 4,
              explanation: `Explanation ${index + 1} identifies the correct constraint concept.`,
            })),
          }),
        },
      }],
    });

    const questions = await generateAssessmentQuestions({
      subject: 'DBMS',
      difficulty: 'Beginner',
      topics: ['Constraints'],
      count: 4,
    });

    expect(questions).toHaveLength(4);
    expect(runChatCompletion).toHaveBeenCalled();
  });

  test('falls back to the GPT OSS model when the primary model is rate limited', async () => {
    isGroqConfigured.mockReturnValue(true);
    process.env.GROQ_MODEL = 'qwen/qwen3.8-27b';
    runChatCompletion
      .mockRejectedValueOnce(Object.assign(new Error('Rate limited'), { status: 429 }))
      .mockResolvedValueOnce({
        choices: [{
          message: {
            content: JSON.stringify({
              questions: Array.from({ length: 4 }, (_, index) => ({
                questionText: `Fallback constraint question ${index + 1} with enough detail`,
                topic: 'Constraints',
                difficulty: 'Beginner',
                options: ['A', 'B', 'C', 'D'],
                correctIndex: index % 4,
                explanation: `Fallback explanation ${index + 1} explains the correct option.`,
              })),
            }),
          },
        }],
      });

    const questions = await generateAssessmentQuestions({
      subject: 'DBMS',
      difficulty: 'Beginner',
      topics: ['Constraints'],
      count: 4,
    });

    expect(questions).toHaveLength(4);
    expect(runChatCompletion).toHaveBeenNthCalledWith(1, expect.objectContaining({
      model: 'qwen/qwen3.8-27b',
      max_tokens: 1200,
    }), expect.objectContaining({ attempts: 1 }));
    expect(runChatCompletion).toHaveBeenNthCalledWith(2, expect.objectContaining({
      model: 'openai/gpt-oss-20b',
      max_tokens: 1200,
    }), expect.objectContaining({ attempts: 1 }));
  });
});
