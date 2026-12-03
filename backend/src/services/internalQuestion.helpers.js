const slugify = (value) => value.replace(/\+\+/g, ' plus plus ').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const base = ({ category, sheet, topic, title, content, difficulty = 'Medium', practiceType, answerKey, explanation = '', referenceAnswer = '', options = [], minutes = 3, tags = [] }) => ({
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
  source: 'Original question authored for CareerPrepAI',
  active: true,
});

const numericQuestion = (args) => base({ ...args, practiceType: 'numeric', answerKey: String(args.answer), explanation: args.explanation });

const mcqQuestion = ({ choices, correctIndex, ...args }) => base({
  ...args,
  practiceType: 'single_choice',
  options: choices.map((text, index) => ({ id: `option-${index + 1}`, text: String(text) })),
  answerKey: `option-${correctIndex + 1}`,
});

const conceptualQuestion = (args) => base({ ...args, practiceType: 'conceptual' });

const numericOptions = (answer) => [...new Set([answer, answer + 2, answer - 3, answer * 2])].map(String);

const numericMcq = ({ answer, ...args }) => {
  const options = numericOptions(answer);
  return mcqQuestion({ ...args, choices: options, correctIndex: options.indexOf(String(answer)) });
};

module.exports = { slugify, numericQuestion, mcqQuestion, conceptualQuestion, numericOptions, numericMcq };
