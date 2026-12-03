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
});
