const { validateSeedConfig } = require('./seedAdmin');

describe('seedAdmin configuration validation', () => {
  test('rejects missing or invalid email', () => {
    expect(() => validateSeedConfig({ ADMIN_SEED_EMAIL: '', ADMIN_SEED_PASSWORD: 'StrongPassword1!' }))
      .toThrow('ADMIN_SEED_EMAIL');
    expect(() => validateSeedConfig({ ADMIN_SEED_EMAIL: 'invalid', ADMIN_SEED_PASSWORD: 'StrongPassword1!' }))
      .toThrow('ADMIN_SEED_EMAIL');
  });

  test('rejects weak or short passwords', () => {
    expect(() => validateSeedConfig({ ADMIN_SEED_EMAIL: 'admin@example.com', ADMIN_SEED_PASSWORD: 'short' }))
      .toThrow('at least 12 characters');
    expect(() => validateSeedConfig({ ADMIN_SEED_EMAIL: 'admin@example.com', ADMIN_SEED_PASSWORD: 'alllowercase1234' }))
      .toThrow('uppercase, lowercase, numeric, and special');
  });

  test('rejects disallowed roles', () => {
    expect(() => validateSeedConfig({
      ADMIN_SEED_EMAIL: 'admin@example.com',
      ADMIN_SEED_PASSWORD: 'StrongPassword1!',
      ADMIN_SEED_ROLE: 'candidate',
    })).toThrow('ADMIN_SEED_ROLE');
  });

  test('accepts valid strong admin configuration', () => {
    const config = validateSeedConfig({
      ADMIN_SEED_EMAIL: 'Admin@Example.com ',
      ADMIN_SEED_PASSWORD: 'StrongPassword1!',
      ADMIN_SEED_NAME: 'Security Admin',
      ADMIN_SEED_ROLE: 'super_admin',
    });

    expect(config).toEqual({
      email: 'admin@example.com',
      password: 'StrongPassword1!',
      name: 'Security Admin',
      role: 'super_admin',
    });
  });
});
