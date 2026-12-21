type QuestionCategory = 'aptitude' | 'reasoning' | 'verbal' | 'core-cs' | 'fundamentals';
type PracticeType = 'numeric' | 'single_choice' | 'conceptual';

type QuestionOption = {
  id: string;
  text: string;
};

type BaseQuestionArgs = {
  category: QuestionCategory;
  sheet: string;
  topic: string;
  title: string;
  content: string;
  difficulty?: string;
  practiceType: PracticeType;
  answerKey: string;
  explanation?: string;
  referenceAnswer?: string;
  options?: QuestionOption[];
  minutes?: number;
  tags?: string[];
};

type NumericQuestionArgs = Omit<BaseQuestionArgs, 'practiceType' | 'answerKey' | 'options'> & {
  answer: number;
};

type McqQuestionArgs = Omit<BaseQuestionArgs, 'practiceType' | 'answerKey' | 'options'> & {
  choices: string[];
  correctIndex: number;
};

type NumericMcqArgs = Omit<McqQuestionArgs, 'choices' | 'correctIndex'> & {
  answer: number;
};

const slugify = (value: string): string => value.replace(/\+\+/g, ' plus plus ').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const base = ({ category, sheet, topic, title, content, difficulty = 'Medium', practiceType, answerKey, explanation = '', referenceAnswer = '', options = [], minutes = 3, tags = [] }: BaseQuestionArgs): import('./practiceCatalog.types').PracticeQuestion => ({
  slug: `${category}-${slugify(sheet)}-${slugify(title)}`,
  title,
  category,
  sheet,
  topic,
  difficulty,
  type: category === 'aptitude' ? 'Aptitude' : category === 'reasoning' ? 'Reasoning' : category === 'verbal' ? 'Verbal' : category === 'core-cs' ? 'Core CS' : 'Interview theory',
  mode: 'INTERNAL',
  practiceType,
  content,
  options,
  answerKey,
  explanation,
  referenceAnswer,
  estimatedMinutes: minutes,
  tags: [sheet.toLowerCase(), topic.toLowerCase(), ...tags],
  destinations: [],
  source: 'Original question authored for HirePulseAI',
  active: true,
});

const numericQuestion = (args: NumericQuestionArgs) => base({ ...args, practiceType: 'numeric', answerKey: String(args.answer), explanation: args.explanation });

const mcqQuestion = ({ choices, correctIndex, ...args }: McqQuestionArgs) => base({
  ...args,
  practiceType: 'single_choice',
  options: choices.map((text, index) => ({ id: `option-${index + 1}`, text: String(text) })),
  answerKey: `option-${correctIndex + 1}`,
});

const conceptualQuestion = (args: Omit<BaseQuestionArgs, 'practiceType'>) => base({ ...args, practiceType: 'conceptual' });

const numericOptions = (answer: number): string[] => [...new Set([answer, answer + 2, answer - 3, answer * 2])].map(String);

const numericMcq = ({ answer, ...args }: NumericMcqArgs) => {
  const options = numericOptions(answer);
  return mcqQuestion({ ...args, choices: options, correctIndex: options.indexOf(String(answer)) });
};

module.exports = { slugify, numericQuestion, mcqQuestion, conceptualQuestion, numericOptions, numericMcq };
