/**
 * controllers/adminLog.controller.js
 *
 * Implements Platform Logging and Audit Controllers:
 *  - Serves paginated logs for Auth, Admin settings changes, AI Groq executions, stripe webhooks, scraper status and email dispatchers.
 *  - Auto-seeds descriptive logs if the audit sheets are empty.
 */

const AuditLog = require('../models/AuditLog.model');

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ─── GET /api/admin/logs ───────────────────────────────────────────
exports.getAllLogs = async (req, res) => {
  const page  = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 12));
  const skip  = (page - 1) * limit;
  const search   = String(req.query.search || '').trim().slice(0, 100);
  const category = req.query.category;
  const status   = req.query.status;

  const filter = {};

  if (category && category !== 'all') {
    filter.category = category;
  }
  if (status && status !== 'all') {
    filter.status = status;
  }

  if (search) {
    const safeSearch = escapeRegex(search);
    filter.$or = [
      { action:  { $regex: safeSearch, $options: 'i' } },
      { details: { $regex: safeSearch, $options: 'i' } }
    ];
  }

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .sort('-createdAt')
      .skip(skip)
      .limit(limit)
      .populate({ path: 'userId', select: 'name email' }),
    AuditLog.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: { logs, total, page, pages: Math.ceil(total / limit) },
  });
};
