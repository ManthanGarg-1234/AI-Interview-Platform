import type { Request as ExpressRequest, Response as ExpressResponse, NextFunction as ExpressNextFunction } from 'express';

/**
 * controllers/adminPayment.controller.js
 *
 * Payment & Ledger Controllers:
 *  - Lists local transaction records, failed records, and webhook logs with safe filtering.
 *  - Reports honestly when no external payment gateway (e.g., Stripe) is configured.
 *  - Never auto-seeds fake financial transactions into the database.
 */

const mongoose    = require('mongoose');
const Transaction = require('../models/Transaction.model');
const WebhookLog  = require('../models/WebhookLog.model');
const User        = require('../models/User.model');
const AppError    = require('../utils/AppError');

const escapeRegex = (value: string) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isGatewayConfigured = () => Boolean(process.env.STRIPE_SECRET_KEY);

// ─── GET /api/admin/payments/transactions ──────────────────────────
exports.getAllTransactions = async (req: ExpressRequest, res: ExpressResponse) => {
  const page   = Math.max(1, parseInt(String(req.query.page), 10) || 1);
  const limit  = Math.min(100, Math.max(1, parseInt(String(req.query.limit), 10) || 12));
  const skip   = (page - 1) * limit;
  const search = String(req.query.search || '').trim().slice(0, 100);
  const status = String(req.query.status || '').trim();

  const filter: Record<string, unknown> = {};
  const allowedStatuses = new Set(['success', 'refunded', 'failed', 'pending']);
  if (status && status !== 'all') {
    const requested = status.split(',').map((s: string) => s.trim()).filter((s) => allowedStatuses.has(s));
    if (requested.length === 1) filter.status = requested[0];
    else if (requested.length > 1) filter.status = { $in: requested };
  }

  if (search) {
    const safeSearch = escapeRegex(search);
    const users = await User.find({
      $or: [
        { name:  { $regex: safeSearch, $options: 'i' } },
        { email: { $regex: safeSearch, $options: 'i' } },
      ],
    }).select('_id').lean();

    const userIdsFilter = users.map((u: { _id: unknown }) => u._id);
    filter.$or = [
      { transactionId: { $regex: safeSearch, $options: 'i' } },
      { userId: { $in: userIdsFilter } },
    ];
  }

  const [rawTransactions, total] = await Promise.all([
    Transaction.find(filter)
      .sort('-createdAt')
      .skip(skip)
      .limit(limit)
      .populate({ path: 'userId', select: 'name email' })
      .populate({ path: 'planId', select: 'name price' })
      .lean(),
    Transaction.countDocuments(filter),
  ]);

  const gatewayConfigured = isGatewayConfigured();
  const transactions = rawTransactions.map((tx: { isSimulated?: boolean; transactionId?: string }) => ({
    ...tx,
    isSimulated: Boolean(tx.isSimulated || (!gatewayConfigured && /^ch_stripe_/i.test(String(tx.transactionId || '')))),
  }));

  res.status(200).json({
    success: true,
    data: {
      transactions,
      total,
      page,
      pages: Math.ceil(total / limit),
      gatewayConfigured,
      billingMode: gatewayConfigured ? 'live_gateway' : 'unconfigured_local_ledger',
    },
  });
};

// ─── POST /api/admin/payments/transactions/:id/refund ──────────────
exports.refundTransaction = async (req: ExpressRequest, res: ExpressResponse, next: ExpressNextFunction) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(new AppError('Invalid transaction ID.', 400));
  }
  const { reason } = req.body || {};

  const tx = await Transaction.findById(req.params.id);
  if (!tx) return next(new AppError('Transaction not found.', 404));

  if (tx.status === 'refunded') {
    return next(new AppError('Transaction is already refunded.', 400));
  }
  if (tx.status === 'failed') {
    return next(new AppError('Cannot refund a failed payment.', 400));
  }

  const gatewayConfigured = isGatewayConfigured();

  tx.status = 'refunded';
  tx.refundReason = String(reason || 'Local refund recorded by Admin.').slice(0, 500);
  tx.refundedAt = new Date();
  await tx.save();

  const user = await User.findById(tx.userId);
  if (user) {
    user.isPremium = false;
    await user.save();
  }

  res.status(200).json({
    success: true,
    localRecordOnly: !gatewayConfigured,
    message: gatewayConfigured
      ? 'Refund recorded and user premium status revoked.'
      : 'Local transaction record marked refunded and user premium access revoked (no live payment gateway configured).',
    transaction: tx,
  });
};

// ─── GET /api/admin/payments/stats ─────────────────────────────────
exports.getPaymentStats = async (req: ExpressRequest, res: ExpressResponse) => {
  const [revenueAggregate, successfulSales, refundedSales, failedSales, refundAggregate, simulatedCount] = await Promise.all([
    Transaction.aggregate([
      { $match: { status: 'success' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Transaction.countDocuments({ status: 'success' }),
    Transaction.countDocuments({ status: 'refunded' }),
    Transaction.countDocuments({ status: 'failed' }),
    Transaction.aggregate([
      { $match: { status: 'refunded' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Transaction.countDocuments({ transactionId: /^ch_stripe_/i }),
  ]);

  const gatewayConfigured = isGatewayConfigured();
  res.status(200).json({
    success: true,
    data: {
      totalRevenue: revenueAggregate[0]?.total || 0,
      successfulSales,
      refundedSales,
      failedSales,
      totalRefunded: refundAggregate[0]?.total || 0,
      simulatedRecords: simulatedCount,
      gatewayConfigured,
      billingMode: gatewayConfigured ? 'live_gateway' : 'unconfigured_local_ledger',
    },
  });
};

// ─── GET /api/admin/payments/webhooks ──────────────────────────────
exports.getWebhookLogs = async (req: ExpressRequest, res: ExpressResponse) => {
  const page  = Math.max(1, parseInt(String(req.query.page), 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit), 10) || 12));
  const skip  = (page - 1) * limit;

  const [logs, total] = await Promise.all([
    WebhookLog.find().sort('-createdAt').skip(skip).limit(limit).lean(),
    WebhookLog.countDocuments(),
  ]);

  const gatewayConfigured = isGatewayConfigured();
  res.status(200).json({
    success: true,
    data: {
      logs,
      total,
      page,
      pages: Math.ceil(total / limit),
      gatewayConfigured,
    },
  });
};
