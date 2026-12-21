/**
 * seedAdmin.js — Secure one-time administrator provisioning
 *
 * Requires environment variables (never hardcoded):
 *   ADMIN_SEED_EMAIL     (required)
 *   ADMIN_SEED_PASSWORD  (required, min 12 chars with upper, lower, digit, symbol)
 *   ADMIN_SEED_NAME      (optional, defaults to "Platform Administrator")
 *   ADMIN_SEED_ROLE      (optional: "super_admin" | "admin", defaults to "super_admin")
 *
 * Pass --force-reset to update an existing admin's password.
 */

require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const User = require('../models/User.model');

const ALLOWED_SEED_ROLES = new Set(['super_admin', 'admin']);
const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

function validateSeedConfig(env = process.env) {
  const email = String(env.ADMIN_SEED_EMAIL || '').trim().toLowerCase();
  const password = String(env.ADMIN_SEED_PASSWORD || '');
  const name = String(env.ADMIN_SEED_NAME || 'Platform Administrator').trim().slice(0, 50);
  const role = String(env.ADMIN_SEED_ROLE || 'super_admin').trim();

  if (!email || !EMAIL_REGEX.test(email)) {
    throw new Error('ADMIN_SEED_EMAIL must be set to a valid email address.');
  }
  if (password.length < 12) {
    throw new Error('ADMIN_SEED_PASSWORD must be at least 12 characters long.');
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    throw new Error('ADMIN_SEED_PASSWORD must include uppercase, lowercase, numeric, and special characters.');
  }
  if (!ALLOWED_SEED_ROLES.has(role)) {
    throw new Error('ADMIN_SEED_ROLE must be either "super_admin" or "admin".');
  }

  return { email, password, name: name || 'Platform Administrator', role };
}

async function seedAdmin({ forceReset = process.argv.includes('--force-reset') } = {}) {
  const config = validateSeedConfig(process.env);
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is required.');
  }

  await mongoose.connect(process.env.MONGO_URI);
  try {
    const existing = await User.findOne({ email: config.email });
    if (existing) {
      if (!forceReset) {
        console.log(`Admin account already exists for ${config.email}. Pass --force-reset to update credentials.`);
        return { action: 'skipped', email: config.email, role: existing.role };
      }
      existing.role = config.role;
      existing.password = config.password;
      existing.isActive = true;
      existing.isBanned = false;
      await existing.save();
      console.log(`Admin account credentials rotated for ${config.email} (role: ${config.role}).`);
      return { action: 'updated', email: config.email, role: config.role };
    }

    await User.create({
      name: config.name,
      email: config.email,
      password: config.password,
      role: config.role,
      isActive: true,
    });
    console.log(`Admin account provisioned for ${config.email} (role: ${config.role}).`);
    return { action: 'created', email: config.email, role: config.role };
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  seedAdmin()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(`Admin provisioning failed: ${err.message}`);
      process.exit(1);
    });
}

module.exports = { validateSeedConfig, seedAdmin };
