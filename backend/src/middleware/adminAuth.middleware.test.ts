jest.mock('jsonwebtoken', () => ({ verify: jest.fn() }));
jest.mock('../models/User.model', () => ({ findById: jest.fn() }));

const jwt = require('jsonwebtoken');
const User = require('../models/User.model');
const { protectAdmin } = require('./adminAuth.middleware');
const { requirePermission } = require('./rbac');

describe('admin route authorization', () => {
  beforeEach(() => jest.clearAllMocks());

  test('rejects requests without a bearer token', async () => {
    const next = jest.fn();
    await protectAdmin({ headers: {} }, {}, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 401 }));
  });

  test('rejects candidate tokens at the server boundary', async () => {
    jwt.verify.mockReturnValue({ id: 'candidate-1', aud: 'admin', iat: 1 });
    User.findById.mockReturnValue({ select: jest.fn().mockResolvedValue({ role: 'candidate', isActive: true, isBanned: false, changedPasswordAfter: () => false }) });
    const next = jest.fn();
    await protectAdmin({ headers: { authorization: 'Bearer candidate-token' } }, {}, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
  });

  test('attaches an active admin before allowing analytics access', async () => {
    const admin = { _id: 'admin-1', role: 'admin', isActive: true, isBanned: false, changedPasswordAfter: () => false };
    jwt.verify.mockReturnValue({ id: 'admin-1', aud: 'admin', iat: 1 });
    User.findById.mockReturnValue({ select: jest.fn().mockResolvedValue(admin) });
    const req: { headers: { authorization: string }; admin?: typeof admin } = {
      headers: { authorization: 'Bearer admin-token' },
    };
    const next = jest.fn();
    await protectAdmin(req, {}, next);
    expect(req.admin).toBe(admin);
    expect(next).toHaveBeenCalledWith();
    const permissionNext = jest.fn();
    requirePermission('view:analytics')(req, {}, permissionNext);
    expect(permissionNext).toHaveBeenCalledWith();
  });

  test('does not allow an admin role without the requested permission', () => {
    const next = jest.fn();
    requirePermission('refund:payments')({ admin: { role: 'admin' } }, {}, next);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 403 }));
  });

  test('allows support and content_manager roles through protectAdmin for RBAC checks', async () => {
    const supportUser = { _id: 'support-1', role: 'support', isActive: true, isBanned: false, changedPasswordAfter: () => false };
    jwt.verify.mockReturnValue({ id: 'support-1', aud: 'admin', iat: 1 });
    User.findById.mockReturnValue({ select: jest.fn().mockResolvedValue(supportUser) });
    const req = { headers: { authorization: 'Bearer support-token' } };
    const next = jest.fn();
    await protectAdmin(req, {}, next);
    expect(next).toHaveBeenCalledWith();
    const permNext = jest.fn();
    requirePermission('refund:payments')(req, {}, permNext);
    expect(permNext).toHaveBeenCalledWith();
  });
});
