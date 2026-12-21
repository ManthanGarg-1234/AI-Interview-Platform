const crypto: typeof import('crypto') = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const DEV_FALLBACK_KEY = 'hirepulse-dev-settings-encryption-key';

const deriveKey = (raw: string) => crypto.createHash('sha256').update(String(raw)).digest();

const isProduction = () => process.env.NODE_ENV === 'production';

/**
 * Validate settings encryption configuration.
 * In production, a dedicated SETTINGS_ENCRYPTION_KEY (>= 32 chars) is required
 * and must not reuse JWT_SECRET.
 */
const validateEncryptionConfig = () => {
  if (!isProduction()) return;

  const key = process.env.SETTINGS_ENCRYPTION_KEY;
  if (!key || String(key).trim().length < 32) {
    throw new Error('SETTINGS_ENCRYPTION_KEY must be configured with at least 32 characters in production.');
  }
  if (process.env.JWT_SECRET && key === process.env.JWT_SECRET) {
    throw new Error('SETTINGS_ENCRYPTION_KEY must be distinct from JWT_SECRET in production.');
  }
};

const getPrimaryKey = () => {
  if (process.env.SETTINGS_ENCRYPTION_KEY) {
    return deriveKey(process.env.SETTINGS_ENCRYPTION_KEY);
  }
  if (isProduction()) {
    throw new Error('SETTINGS_ENCRYPTION_KEY must be configured in production.');
  }
  return deriveKey(DEV_FALLBACK_KEY);
};

const getLegacyDecryptKeys = () => {
  const keys = [];
  if (process.env.SETTINGS_ENCRYPTION_LEGACY_KEY) {
    keys.push(deriveKey(process.env.SETTINGS_ENCRYPTION_LEGACY_KEY));
  }
  if (!isProduction() || process.env.ALLOW_LEGACY_SETTINGS_KEY_FALLBACK === 'true') {
    if (process.env.JWT_SECRET) {
      keys.push(deriveKey(process.env.JWT_SECRET));
    }
    keys.push(deriveKey('hirepulseai-dev-fallback-key'));
    keys.push(deriveKey('careerprep-dev-fallback-key'));
    keys.push(deriveKey('hirepulse-dev-fallback-key'));
  }
  return keys;
};

const tryDecryptWithKey = (ivHex: string, tagHex: string, dataHex: string, key: Buffer) => {
  const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
};

/**
 * Encrypt a plaintext secret using AES-256-GCM.
 * Returns `enc:v1:<iv>:<authTag>:<ciphertext>` so encrypted values are identifiable.
 */
const encryptSecret = (plaintext: string) => {
  if (!plaintext || typeof plaintext !== 'string') return '';
  if (plaintext.startsWith('enc:v1:')) return plaintext;

  const iv = crypto.randomBytes(12);
  const key = getPrimaryKey();
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `enc:v1:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
};

/**
 * Decrypt an `enc:v1:...` secret. Tries the primary key first, then configured
 * legacy migration keys if present. Returns plaintext or '' if invalid.
 */
const decryptSecret = (value: string) => {
  if (!value || typeof value !== 'string') return '';
  if (!value.startsWith('enc:v1:')) return value;

  const parts = value.split(':');
  if (parts.length !== 5) return '';

  const [, , ivHex, tagHex, dataHex] = parts;
  const candidateKeys = [getPrimaryKey(), ...getLegacyDecryptKeys()];

  for (const key of candidateKeys) {
    try {
      return tryDecryptWithKey(ivHex, tagHex, dataHex, key);
    } catch {
      // Try next candidate key if GCM auth tag does not match
    }
  }

  return '';
};

module.exports = {
  encryptSecret,
  decryptSecret,
  validateEncryptionConfig,
};
