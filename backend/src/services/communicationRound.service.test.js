const { analyzeSpeechTextMetrics } = require('./communicationRound.service');

describe('communicationRound.service speech text metrics', () => {
  test('detects filler words, repeated words, and computes WPM only when duration is provided', () => {
    const metrics = analyzeSpeechTextMetrics(
      'Um I basically built a system and actually system system system scaling was important.',
      30
    );

    expect(metrics.totalFillers).toBe(3); // um, basically, actually
    expect(metrics.repeatedWords).toEqual(expect.arrayContaining([{ word: 'system', count: 4 }]));
    expect(metrics.speakingPaceWpm).toBe(Math.round((metrics.wordCount / 30) * 60));

    const noDuration = analyzeSpeechTextMetrics('Clear concise response.');
    expect(noDuration.speakingPaceWpm).toBeNull();
  });
});
