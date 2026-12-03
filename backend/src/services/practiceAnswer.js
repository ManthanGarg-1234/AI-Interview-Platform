const evaluateObjectiveAnswer = (question, answer) => {
  if (question.practiceType === 'single_choice') {
    if (typeof answer !== 'string' || !question.options.some((option) => option.id === answer)) return { error: 'Choose one valid answer option.' };
    return { isCorrect: answer === question.answerKey, cleanAnswer: answer };
  }
  if (question.practiceType === 'multiple_choice') {
    if (!Array.isArray(answer) || !answer.length || answer.some((item) => typeof item !== 'string' || !question.options.some((option) => option.id === item))) return { error: 'Choose one or more valid answer options.' };
    const submitted = [...new Set(answer)].sort(); const expected = [...question.answerKey].sort();
    if (submitted.length !== answer.length) return { error: 'Do not select an option more than once.' };
    return { isCorrect: submitted.length === expected.length && submitted.every((item, index) => item === expected[index]), cleanAnswer: submitted };
  }
  if (question.practiceType === 'numeric') {
    const numericAnswer = typeof answer === 'number' ? answer : (typeof answer === 'string' && answer.trim() ? Number(answer.trim()) : NaN);
    if (!Number.isFinite(numericAnswer)) return { error: 'Enter a valid number.' };
    return { isCorrect: Math.abs(numericAnswer - Number(question.answerKey)) <= question.numericTolerance, cleanAnswer: numericAnswer };
  }
  return { error: 'This question does not accept an objective answer.' };
};

module.exports = { evaluateObjectiveAnswer };
