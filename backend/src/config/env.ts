type EnvValidationResult = { missing: string[]; invalid: string[] };

const validateRequiredEnvironment = (): EnvValidationResult => {
  const missing: string[] = [];
  const invalid: string[] = [];
  const isProduction = process.env.NODE_ENV === 'production';

  if (!process.env.MONGO_URI) missing.push('MONGO_URI');
  if (!process.env.JWT_SECRET) missing.push('JWT_SECRET');
  if (!process.env.JWT_REFRESH_SECRET) missing.push('JWT_REFRESH_SECRET');
  if (!process.env.CLIENT_URL) {
    if (isProduction) missing.push('CLIENT_URL');
  }

  if (isProduction) {
    if (!process.env.ADMIN_JWT_SECRET) missing.push('ADMIN_JWT_SECRET');
    if (!process.env.ADMIN_JWT_REFRESH_SECRET) missing.push('ADMIN_JWT_REFRESH_SECRET');
  }

  for (const name of ['JWT_SECRET', 'JWT_REFRESH_SECRET', 'ADMIN_JWT_SECRET', 'ADMIN_JWT_REFRESH_SECRET']) {
    const value = process.env[name];
    if (value && value.trim().length < 32) invalid.push(name);
  }

  return { missing, invalid };
};

const validateEnvironment = () => {
  const { missing, invalid } = validateRequiredEnvironment();
  if (missing.length || invalid.length) {
    const parts = [];
    if (missing.length) parts.push(`missing: ${missing.join(', ')}`);
    if (invalid.length) parts.push(`too short or invalid: ${invalid.join(', ')}`);
    throw new Error(`Environment configuration error (${parts.join('; ')}).`);
  }
};

module.exports = { validateEnvironment, validateRequiredEnvironment };
