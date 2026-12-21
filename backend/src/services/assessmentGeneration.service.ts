const AppError = require('../utils/AppError');
const { runChatCompletion, isGroqConfigured, DEFAULT_MODEL } = require('./aiClient');

const VALID_DIFFICULTIES = new Set(['Beginner', 'Intermediate', 'Advanced']);
const ASSESSMENT_FALLBACK_MODEL = 'openai/gpt-oss-20b';

type AssessmentQuestion = {
  questionText: string;
  topic: string;
  difficulty: string;
  options: string[];
  correctIndex: number;
  explanation: string;
};
type ValidationSettings = { count: number; difficulty: string; topics: string[] };

const validateGeneratedQuestions = (questions: unknown, { count, difficulty, topics }: ValidationSettings): AssessmentQuestion[] => {
  if (!Array.isArray(questions)) return [];

  const topicSet = new Set(topics);
  const seen = new Set();
  const valid = [];

  for (const candidate of questions) {
    if (!candidate || typeof candidate !== 'object') continue;
    const item = candidate as Record<string, unknown>;
    const options = item.options;
    const correctIndex = item.correctIndex;
    if (typeof item.questionText !== 'string' || item.questionText.trim().length < 20) continue;
    if (!Array.isArray(options) || options.length !== 4 || options.some((option) => typeof option !== 'string' || !option.trim())) continue;
    if (typeof correctIndex !== 'number' || !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex > 3) continue;
    if (typeof item.explanation !== 'string' || item.explanation.trim().length < 20) continue;
    if (typeof item.topic !== 'string' || !item.topic.trim()) continue;
    if (topics.length && !topicSet.has(item.topic)) continue;

    const key = item.questionText.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    valid.push({
      questionText: item.questionText.trim(),
      topic: item.topic.trim(),
      difficulty: typeof item.difficulty === 'string' && VALID_DIFFICULTIES.has(item.difficulty) ? item.difficulty : difficulty,
      options: options.map((option) => (option as string).trim()),
      correctIndex,
      explanation: item.explanation.trim(),
    });
    if (valid.length === count) break;
  }

  return valid;
};

async function generateAssessmentQuestions({ subject, difficulty, topics = [], count }: {
  subject: string;
  difficulty: string;
  topics?: string[];
  count: number;
}): Promise<AssessmentQuestion[]> {
  if (!isGroqConfigured()) {
    throw new AppError('AI question generation is unavailable. Configure the Groq provider.', 503);
  }

  const topicInstruction = topics.length
    ? `Only generate questions for these topics: ${topics.join(', ')}.`
    : `Generate questions across the most important topics in ${subject}.`;

  const prompt = `Create ${count} multiple-choice questions for a ${difficulty} ${subject} assessment.
${topicInstruction}
Each question must have exactly 4 options, one correct answer, a concise explanation, and a topic name.
Do not repeat questions. Keep questions technically accurate and suitable for placement interview preparation.
Return strict JSON:
{"questions":[{"questionText":"...","topic":"...","difficulty":"${difficulty}","options":["...","...","...","..."],"correctIndex":0,"explanation":"..."}]}`;

  const primaryModel = process.env.GROQ_MODEL || DEFAULT_MODEL;
  const modelCandidates = [...new Set([primaryModel, ASSESSMENT_FALLBACK_MODEL])];

  for (const model of modelCandidates) {
    try {
      const completion = await runChatCompletion({
        model,
        temperature: 0.45,
        max_tokens: 1200,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: 'You are a senior computer science examiner. Output valid JSON only. Never invent a topic outside the requested topic list.' },
          { role: 'user', content: prompt },
        ],
      }, { operation: 'assessment_question_generation', attempts: 1 });

      const parsed = JSON.parse(completion.choices?.[0]?.message?.content || '{}');
      const generated = validateGeneratedQuestions(parsed.questions, { count, difficulty, topics });
      if (generated.length === count) return generated;
    } catch {
      // Try the lower-cost fallback model after a provider/model/rate-limit failure.
    }
  }

  throw new AppError('AI assessment question generation is temporarily unavailable. Please retry.', 503);
}

module.exports = { generateAssessmentQuestions, validateGeneratedQuestions };
