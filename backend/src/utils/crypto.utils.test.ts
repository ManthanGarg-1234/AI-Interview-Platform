const { encryptSecret, decryptSecret, validateEncryptionConfig } = require('./crypto.utils');

describe('crypto.utils secret encryption', () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevKey = process.env.SETTINGS_ENCRYPTION_KEY;
  const prevLegacyKey = process.env.SETTINGS_ENCRYPTION_LEGACY_KEY;
  const prevJwt = process.env.JWT_SECRET;

  beforeEach(() => {
    process.env.NODE_ENV = 'test';
    process.env.SETTINGS_ENCRYPTION_KEY = 'unit-test-encryption-key-32-chars-min';
    delete process.env.SETTINGS_ENCRYPTION_LEGACY_KEY;
  });

  afterAll(() => {
    process.env.NODE_ENV = prevNodeEnv;
    process.env.SETTINGS_ENCRYPTION_KEY = prevKey;
    process.env.SETTINGS_ENCRYPTION_LEGACY_KEY = prevLegacyKey;
    process.env.JWT_SECRET = prevJwt;
  });

  test('encrypts and decrypts secrets round-trip with AES-256-GCM', () => {
    const original = 'gsk_live_secret_1234567890';
    const encrypted = encryptSecret(original);

    expect(encrypted).toMatch(/^enc:v1:/);
    expect(encrypted).not.toContain(original);
    expect(decryptSecret(encrypted)).toBe(original);
  });

  test('does not double-encrypt already encrypted values', () => {
    const encryptedOnce = encryptSecret('sk_test_abc');
    const encryptedTwice = encryptSecret(encryptedOnce);
    expect(encryptedTwice).toBe(encryptedOnce);
  });

  test('decryptSecret supports legacy key migration without breaking existing secrets', () => {
    process.env.SETTINGS_ENCRYPTION_KEY = 'old-legacy-key-32-characters-minimum';
    const legacyCipher = encryptSecret('sk_legacy_value');

    process.env.SETTINGS_ENCRYPTION_KEY = 'new-rotated-key-32-characters-minimum';
    process.env.SETTINGS_ENCRYPTION_LEGACY_KEY = 'old-legacy-key-32-characters-minimum';
    expect(decryptSecret(legacyCipher)).toBe('sk_legacy_value');
  });

  test('validateEncryptionConfig fails fast in production if key is missing or equals JWT_SECRET', () => {
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = 'same-secret-value-at-least-32-chars';
    process.env.SETTINGS_ENCRYPTION_KEY = 'same-secret-value-at-least-32-chars';
    expect(() => validateEncryptionConfig()).toThrow(/distinct from JWT_SECRET/i);

    delete process.env.SETTINGS_ENCRYPTION_KEY;
    expect(() => validateEncryptionConfig()).toThrow(/SETTINGS_ENCRYPTION_KEY/i);
  });
});
