const { evaluateObjectiveAnswer } = require('./practiceAnswer');

describe('objective practice answer checking', () => {
  test('checks single choice without exposing evaluation logic to the client', () => {
    const question = { practiceType: 'single_choice', answerKey: 'b', options: [{ id: 'a' }, { id: 'b' }] };
    expect(evaluateObjectiveAnswer(question, 'b')).toEqual({ isCorrect: true, cleanAnswer: 'b' });
    expect(evaluateObjectiveAnswer(question, 'a').isCorrect).toBe(false);
    expect(evaluateObjectiveAnswer(question, 'x').error).toBeTruthy();
  });

  test('requires exact multiple choice selection and rejects repeated options', () => {
    const question = { practiceType: 'multiple_choice', answerKey: ['a', 'c'], options: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] };
    expect(evaluateObjectiveAnswer(question, ['c', 'a']).isCorrect).toBe(true);
    expect(evaluateObjectiveAnswer(question, ['a']).isCorrect).toBe(false);
    expect(evaluateObjectiveAnswer(question, ['a', 'a']).error).toBeTruthy();
  });

  test('checks numeric tolerances and rejects non-finite input', () => {
    const question = { practiceType: 'numeric', answerKey: '12.5', numericTolerance: 0.01 };
    expect(evaluateObjectiveAnswer(question, '12.505').isCorrect).toBe(true);
    expect(evaluateObjectiveAnswer(question, '12.6').isCorrect).toBe(false);
    expect(evaluateObjectiveAnswer(question, 'Infinity').error).toBeTruthy();
  });

  test('checks numeric answers from legacy internal questions with no objective type', () => {
    const question = { mode: 'INTERNAL', practiceType: 'external_resource', answerKey: '18.3333' };
    expect(evaluateObjectiveAnswer(question, '18.33')).toEqual({ isCorrect: true, cleanAnswer: 18.33 });
  });

  test('infers legacy choice questions from their options and answer key', () => {
    const question = {
      mode: 'INTERNAL',
      practiceType: 'objective',
      answerKey: 'b',
      options: [{ id: 'a' }, { id: 'b' }],
    };
    expect(evaluateObjectiveAnswer(question, 'b')).toEqual({ isCorrect: true, cleanAnswer: 'b' });
  });

  test('does not infer objective checking for conceptual questions', () => {
    const question = { mode: 'INTERNAL', practiceType: 'conceptual', answerKey: '18' };
    expect(evaluateObjectiveAnswer(question, '18').error).toBe('This question does not accept an objective answer.');
  });
});
