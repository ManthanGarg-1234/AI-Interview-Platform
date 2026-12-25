jest.mock('../models/SupportCase.model', () => ({
  find: jest.fn(),
  findOne: jest.fn(),
  findById: jest.fn(),
  create: jest.fn(),
  countDocuments: jest.fn(),
}));
jest.mock('../services/audit.service', () => ({
  recordAuditEvent: jest.fn().mockResolvedValue(null),
}));
jest.mock('../services/notification.service', () => ({
  enqueueNotification: jest.fn().mockResolvedValue(null),
}));

const SupportCase = require('../models/SupportCase.model');
const { recordAuditEvent } = require('../services/audit.service');
const {
  createSupportCase,
  replyToMySupportCase,
  adminUpdateSupportCase,
} = require('./support.controller');

describe('support.controller', () => {
  beforeEach(() => jest.clearAllMocks());

  test('createSupportCase scopes case to req.user._id and strips internalNotes', async () => {
    const mockDoc = {
      toObject: () => ({
        _id: 'case-1',
        userId: 'cand-1',
        subject: 'Resume parse issue',
        status: 'open',
        internalNotes: [{ note: 'secret' }],
      }),
    };
    SupportCase.create.mockResolvedValue(mockDoc);

    const req = {
      user: { _id: 'cand-1', name: 'Alice' },
      body: { subject: 'Resume parse issue', category: 'resume', message: 'PDF failed' },
    };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await createSupportCase(req, res, jest.fn());

    expect(res.status).toHaveBeenCalledWith(201);
    const payload = res.json.mock.calls[0][0];
    expect(payload.supportCase.internalNotes).toBeUndefined();
  });

  test('replyToMySupportCase enforces candidate ownership', async () => {
    SupportCase.findOne.mockResolvedValue(null);
    const req = {
      params: { id: '507f1f77bcf86cd799439011' },
      user: { _id: 'cand-2' },
      body: { message: 'Hello?' },
    };
    const next = jest.fn();

    await replyToMySupportCase(req, {}, next);
    expect(SupportCase.findOne).toHaveBeenCalledWith({
      _id: '507f1f77bcf86cd799439011',
      userId: 'cand-2',
    });
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
  });

  test('adminUpdateSupportCase records audit event on status change', async () => {
    const caseDoc = {
      _id: '507f1f77bcf86cd799439011',
      subject: 'Billing',
      status: 'open',
      severity: 'medium',
      assignedAdminId: null,
      resolvedAt: null as Date | null,
      save: jest.fn().mockResolvedValue(true),
    };
    SupportCase.findById.mockResolvedValue(caseDoc);

    const req = {
      params: { id: '507f1f77bcf86cd799439011' },
      admin: { _id: 'admin-1', role: 'support' },
      body: { status: 'resolved', resolution: 'Credits restored' },
    };
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await adminUpdateSupportCase(req, res, jest.fn());

    expect(caseDoc.status).toBe('resolved');
    expect(caseDoc.resolvedAt).toBeInstanceOf(Date);
    expect(recordAuditEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'ADMIN_SUPPORT_CASE_UPDATED' }),
    );
  });
});
