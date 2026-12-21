type ObjectiveQuestion = {
  practiceType?: string | null;
  mode?: string;
  options?: Array<{ id: string; text?: string }>;
  answerKey?: string | string[];
  numericTolerance?: number;
};

const inferLegacyObjectiveType = (question: ObjectiveQuestion): 'multiple_choice' | 'single_choice' | 'numeric' | null => {
  const type = question.practiceType;
  if (!(['external_resource', 'objective', undefined, null] as Array<string | null | undefined>).includes(type)) return null;

  const options = Array.isArray(question.options) ? question.options : [];
  if (
    options.length >= 2 &&
    Array.isArray(question.answerKey) &&
    question.answerKey.every((key) => options.some((option) => option.id === key))
  ) return 'multiple_choice';
  if (options.length >= 2 && typeof question.answerKey === 'string' && options.some((option) => option.id === question.answerKey)) {
    return 'single_choice';
  }

  const numericAnswer = typeof question.answerKey === 'string' ? question.answerKey.trim() : question.answerKey;
  if (numericAnswer !== '' && numericAnswer !== undefined && numericAnswer !== null && Number.isFinite(Number(numericAnswer))) {
    return 'numeric';
  }
  return null;
};

const evaluateObjectiveAnswer = (question: ObjectiveQuestion, answer: unknown) => {
  const options = Array.isArray(question.options) ? question.options : [];
  const practiceType = question.practiceType != null && ['single_choice', 'multiple_choice', 'numeric'].includes(question.practiceType)
    ? question.practiceType
    : question.mode === 'INTERNAL'
      ? inferLegacyObjectiveType(question)
      : null;

  if (practiceType === 'single_choice') {
    if (typeof answer !== 'string' || !options.some((option) => option.id === answer)) return { error: 'Choose one valid answer option.' };
    return { isCorrect: answer === question.answerKey, cleanAnswer: answer };
  }
  if (practiceType === 'multiple_choice') {
    if (!Array.isArray(answer) || !answer.length || answer.some((item) => typeof item !== 'string' || !options.some((option) => option.id === item))) return { error: 'Choose one or more valid answer options.' };
    const submitted = [...new Set(answer)].sort(); const expected = [...(question.answerKey as string[])].sort();
    if (submitted.length !== answer.length) return { error: 'Do not select an option more than once.' };
    return { isCorrect: submitted.length === expected.length && submitted.every((item, index) => item === expected[index]), cleanAnswer: submitted };
  }
  if (practiceType === 'numeric') {
    const numericAnswer = typeof answer === 'number' ? answer : (typeof answer === 'string' && answer.trim() ? Number(answer.trim()) : NaN);
    if (!Number.isFinite(numericAnswer)) return { error: 'Enter a valid number.' };
    const tolerance = Number.isFinite(Number(question.numericTolerance)) ? Number(question.numericTolerance) : 0.01;
    return { isCorrect: Math.abs(numericAnswer - Number(question.answerKey)) <= tolerance, cleanAnswer: numericAnswer };
  }
  return { error: 'This question does not accept an objective answer.' };
};

module.exports = { evaluateObjectiveAnswer };
