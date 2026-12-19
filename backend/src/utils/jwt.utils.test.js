const { setAuthCookies, clearAuthCookies } = require('./jwt.utils');

describe('candidate auth cookie configuration', () => {
  const previousNodeEnv = process.env.NODE_ENV;
  const previousSameSite = process.env.AUTH_COOKIE_SAME_SITE;

  afterEach(() => {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    if (previousSameSite === undefined) delete process.env.AUTH_COOKIE_SAME_SITE;
    else process.env.AUTH_COOKIE_SAME_SITE = previousSameSite;
  });

  test('uses cross-site secure cookies in production by default', () => {
    process.env.NODE_ENV = 'production';
    delete process.env.AUTH_COOKIE_SAME_SITE;
    const res = {
      cookie: jest.fn(),
      clearCookie: jest.fn(),
    };

    setAuthCookies(res, { accessToken: 'access', refreshToken: 'refresh' });
    clearAuthCookies(res);

    expect(res.cookie).toHaveBeenCalledWith(
      'candidate_access_token',
      'access',
      expect.objectContaining({ secure: true, sameSite: 'none', httpOnly: true }),
    );
    expect(res.clearCookie).toHaveBeenCalledWith(
      'candidate_access_token',
      expect.objectContaining({ secure: true, sameSite: 'none' }),
    );
  });

  test('allows an explicit local same-site policy', () => {
    process.env.NODE_ENV = 'development';
    process.env.AUTH_COOKIE_SAME_SITE = 'strict';
    const res = { cookie: jest.fn() };

    setAuthCookies(res, { accessToken: 'access', refreshToken: 'refresh' });

    expect(res.cookie).toHaveBeenCalledWith(
      'candidate_refresh_token',
      'refresh',
      expect.objectContaining({ secure: false, sameSite: 'strict' }),
    );
  });
});
