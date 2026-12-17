const AuditLog = require('../models/AuditLog.model');
const logger = require('../config/logger');

/**
 * Record an append-only audit log entry without blocking the primary request if logging fails.
 */
const recordAuditEvent = async ({
  category = 'admin',
  action,
  status = 'success',
  outcome = 'success',
  actorId = null,
  actorRole = null,
  userId = null,
  targetType = null,
  targetId = null,
  before = null,
  after = null,
  details,
  metadata = {},
  req = null,
}) => {
  try {
    if (!action || !details) return null;
    const ipAddress = req
      ? req.ip || req.headers?.['x-forwarded-for'] || req.socket?.remoteAddress || null
      : null;
    const requestId = req?.id || null;

    return await AuditLog.create({
      category,
      action,
      status,
      outcome,
      userId: userId || actorId || null,
      actorId: actorId || userId || null,
      actorRole,
      targetType,
      targetId: targetId ? String(targetId) : null,
      before,
      after,
      ipAddress: ipAddress ? String(ipAddress).slice(0, 100) : null,
      requestId,
      details: String(details).slice(0, 1000),
      metadata,
    });
  } catch (error) {
    logger.warn(`[Audit] Failed to record audit event action=${action}: ${error.message}`);
    return null;
  }
};

module.exports = { recordAuditEvent };
