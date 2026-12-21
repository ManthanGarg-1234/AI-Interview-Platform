interface AuthenticationSocket {
  handshake: {
    auth?: { token?: unknown };
    headers?: { authorization?: string; cookie?: string };
  };
  user?: { _id: string; role: string };
}

interface LiveAnswerSocket {
  id: string;
  user?: { _id: string; role: string };
  emit(event: string, ...args: unknown[]): boolean;
}

jest.mock('jsonwebtoken', () => ({ verify: jest.fn() }));
jest.mock('./models/User.model', () => ({ findById: jest.fn() }));
jest.mock('./models/Session.model', () => ({ findOne: jest.fn() }));
jest.mock('./models/SystemPrompt.model', () => ({ findOne: jest.fn().mockRejectedValue(new Error('not configured')) }));
jest.mock('./config/groq', () => ({
  isConfigured: jest.fn(() => true),
  chat: { completions: { create: jest.fn() } },
}));

const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('./models/User.model');
const Session = require('./models/Session.model');
const groq = require('./config/groq');
const {
  authenticateSocket,
  validateLiveAnswerPayload,
  createLiveAnswerHandler,
  resetSocketState,
} = require('./socket');

describe('Socket.IO authentication, authorization, and live_answer controls', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetSocketState();
    process.env.JWT_SECRET = 'test-secret-for-socket-tests';
    groq.isConfigured.mockReturnValue(true);
  });

  test('rejects missing authentication token on handshake', async () => {
    const next = jest.fn();
    await authenticateSocket({ handshake: { auth: {}, headers: {} } }, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: 'Authentication required.' }));
  });

  test('rejects invalid authentication token on handshake', async () => {
    jwt.verify.mockImplementation(() => {
      throw new Error('invalid token');
    });
    const next = jest.fn();
    await authenticateSocket({ handshake: { auth: { token: 'bad-token' }, headers: {} } }, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: 'Invalid or expired authentication token.' }));
  });

  test('authenticates valid user and attaches identity from database', async () => {
    jwt.verify.mockReturnValue({ id: 'user-1', aud: 'candidate', iat: 100 });
    User.findById.mockReturnValue({
      select: jest.fn().mockResolvedValue({
        _id: 'user-1',
        role: 'candidate',
        isActive: true,
        isBanned: false,
        changedPasswordAfter: () => false,
      }),
    });
    const socket: AuthenticationSocket = { handshake: { auth: { token: 'valid-token' }, headers: {} } };
    const next = jest.fn();
    await authenticateSocket(socket, next);
    expect(next).toHaveBeenCalledWith();
    expect(socket.user).toEqual({ _id: 'user-1', role: 'candidate' });
  });

  test('authenticates a candidate from the HttpOnly access cookie', async () => {
    jwt.verify.mockReturnValue({ id: 'cookie-user', aud: 'candidate', iat: 100 });
    User.findById.mockReturnValue({
      select: jest.fn().mockResolvedValue({
        _id: 'cookie-user',
        role: 'candidate',
        isActive: true,
        isBanned: false,
        changedPasswordAfter: () => false,
      }),
    });
    const socket: AuthenticationSocket = {
      handshake: {
        auth: {},
        headers: { cookie: 'other=value; candidate_access_token=cookie-token; theme=dark' },
      },
    };
    const next = jest.fn();

    await authenticateSocket(socket, next);

    expect(jwt.verify).toHaveBeenCalledWith('cookie-token', process.env.JWT_SECRET, { ignoreExpiration: false });
    expect(next).toHaveBeenCalledWith();
    expect(socket.user).toEqual({ _id: 'cookie-user', role: 'candidate' });
  });

  test('validates payload shape and rejects oversized answers', () => {
    expect(validateLiveAnswerPayload(null).error).toMatch(/Invalid/);
    const validId = new mongoose.Types.ObjectId().toString();
    expect(validateLiveAnswerPayload({ sessionId: 'not-an-id', questionText: 'Q', answerText: 'A' }).error).toMatch(/sessionId/);
    expect(validateLiveAnswerPayload({ sessionId: validId, questionText: 'Q', answerText: 'x'.repeat(12001) }).error).toMatch(/12000/);
    expect(validateLiveAnswerPayload({ sessionId: validId, questionText: 'Explain closures', answerText: 'A closure captures lexical scope.' }).data).toMatchObject({
      sessionId: validId,
      questionText: 'Explain closures',
    });
  });

  test('rejects unauthorized session access where user does not own session', async () => {
    const validId = new mongoose.Types.ObjectId().toString();
    Session.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(null) });
    const socket: LiveAnswerSocket = { id: 'sock-1', user: { _id: 'user-1', role: 'candidate' }, emit: jest.fn() };
    const { handler } = createLiveAnswerHandler(socket);

    await handler({ sessionId: validId, questionText: 'Explain HTTP.', answerText: 'HTTP is stateless.' });

    expect(Session.findOne).toHaveBeenCalledWith({
      _id: validId,
      userId: 'user-1',
      status: { $in: ['started', 'in_progress'] },
    });
    expect(socket.emit).toHaveBeenCalledWith('ai_error', 'Session not found or not authorized.');
    expect(groq.chat.completions.create).not.toHaveBeenCalled();
  });

  test('streams chunks for valid authenticated session owner and cleans up on disconnect', async () => {
    const validId = new mongoose.Types.ObjectId().toString();
    Session.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue({ _id: validId, userId: 'user-1', status: 'in_progress' }),
    });
    async function* mockStream() {
      yield { choices: [{ delta: { content: 'Good ' } }] };
      yield { choices: [{ delta: { content: 'explanation.' } }] };
    }
    groq.chat.completions.create.mockResolvedValue(mockStream());

    const socket: LiveAnswerSocket = { id: 'sock-2', user: { _id: 'user-1', role: 'candidate' }, emit: jest.fn() };
    const { handler } = createLiveAnswerHandler(socket);

    await handler({ sessionId: validId, questionText: 'Explain caching.', answerText: 'Caching reduces DB load.' });

    expect(socket.emit).toHaveBeenCalledWith('ai_chunk', 'Good ');
    expect(socket.emit).toHaveBeenCalledWith('ai_chunk', 'explanation.');
    expect(socket.emit).toHaveBeenCalledWith('ai_complete');
  });

  test('enforces per-session rate limits and stops emitting after disconnect', async () => {
    const validId = new mongoose.Types.ObjectId().toString();
    Session.findOne.mockReturnValue({
      select: jest.fn().mockResolvedValue({ _id: validId, userId: 'user-1', status: 'in_progress' }),
    });
    groq.chat.completions.create.mockImplementation(async () => (async function* () {
      yield { choices: [{ delta: { content: 'ok' } }] };
    })());

    const emit = jest.fn();
    const socket: LiveAnswerSocket = { id: 'sock-3', user: { _id: 'user-1', role: 'candidate' }, emit };
    const { handler, markDisconnected } = createLiveAnswerHandler(socket);

    for (let i = 0; i < 6; i += 1) {
      await handler({ sessionId: validId, questionText: 'Question', answerText: `Answer ${i}` });
    }
    await handler({ sessionId: validId, questionText: 'Question', answerText: 'Answer 7' });
    expect(socket.emit).toHaveBeenCalledWith('ai_error', expect.stringMatching(/Too many live feedback requests/i));

    emit.mockClear();
    markDisconnected();
    await handler({ sessionId: validId, questionText: 'Question', answerText: 'After disconnect' });
    expect(socket.emit).not.toHaveBeenCalled();
  });
});
