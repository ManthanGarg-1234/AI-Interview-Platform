jest.mock('../config/groq', () => ({
  chat: { completions: { create: jest.fn() } },
}));
jest.mock('../config/logger', () => ({ warn: jest.fn() }));

const groq = require('../config/groq');
const { resetAiMetrics, runChatCompletion } = require('./aiClient');

describe('AI client rate-limit handling', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetAiMetrics();
    jest.useFakeTimers();
    jest.spyOn(Math, 'random').mockReturnValue(0);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('waits for the provider Retry-After value before retrying a rate-limited completion', async () => {
    const rateLimitError = Object.assign(new Error('Rate limited'), {
      status: 429,
      headers: { 'retry-after': '2' },
    });
    const response = { choices: [{ message: { content: '{}' } }] };
    groq.chat.completions.create
      .mockRejectedValueOnce(rateLimitError)
      .mockResolvedValueOnce(response);

    const completion = runChatCompletion(
      { messages: [] },
      { attempts: 2, operation: 'test_rate_limit' },
    );

    await jest.advanceTimersByTimeAsync(1999);
    expect(groq.chat.completions.create).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(1);
    await expect(completion).resolves.toBe(response);
    expect(groq.chat.completions.create).toHaveBeenCalledTimes(2);
  });

  test('uses a minute-long fallback when a rate limit response has no reset header', async () => {
    const rateLimitError = Object.assign(new Error('Rate limited'), { status: 429 });
    const response = { choices: [{ message: { content: '{}' } }] };
    groq.chat.completions.create
      .mockRejectedValueOnce(rateLimitError)
      .mockResolvedValueOnce(response);

    const completion = runChatCompletion(
      { messages: [] },
      { attempts: 2, operation: 'test_rate_limit_fallback' },
    );

    await jest.advanceTimersByTimeAsync(59_999);
    expect(groq.chat.completions.create).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(1);
    await expect(completion).resolves.toBe(response);
    expect(groq.chat.completions.create).toHaveBeenCalledTimes(2);
  });
});
