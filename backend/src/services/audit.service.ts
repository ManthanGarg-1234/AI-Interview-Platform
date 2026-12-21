const AuditLog = require('../models/AuditLog.model');
const logger = require('../config/logger');

type AuditRequest = {
  ip?: string;
  headers?: Record<string, unknown>;
  socket?: { remoteAddress?: string };
  id?: string;
};
type AuditEvent = {
  category?: string;
  action: string;
  status?: string;
  outcome?: string;
  actorId?: string | null;
  actorRole?: string | null;
  userId?: string | null;
  targetType?: string | null;
  targetId?: string | null;
  before?: unknown;
  after?: unknown;
  details: string;
  metadata?: Record<string, unknown>;
  req?: AuditRequest | null;
};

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
}: AuditEvent): Promise<unknown | null> => {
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
    const message = error instanceof Error ? error.message : String(error);
    logger.warn(`[Audit] Failed to record audit event action=${action}: ${message}`);
    return null;
  }
};

module.exports = { recordAuditEvent };
