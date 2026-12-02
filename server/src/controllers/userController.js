const { User } = require('../models');
const { AppError, sendSuccess } = require('../utils/apiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { recordActivity } = require('../services/activityLogService');

const listUsers = asyncHandler(async (_req, res) => {
  const users = await User.find().sort('-createdAt').lean();
  return sendSuccess(res, { items: users }, 'Users fetched');
});

const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role, isActive } = req.body;
  const normalizedEmail = email.toLowerCase();

  const existing = await User.findOne({ email: normalizedEmail }).lean();
  if (existing) {
    throw new AppError('A user with this email already exists', 409);
  }

  const passwordHash = await User.hashPassword(password);
  const created = await User.create({
    name,
    email: normalizedEmail,
    passwordHash,
    role,
    isActive,
  });

  await recordActivity({
    req,
    action: 'create',
    entity: 'User',
    entityId: created._id,
    summary: `Created ${created.role} user ${created.email}`,
    after: created.toJSON(),
  });

  return sendSuccess(res, created.toJSON(), 'User created', 201);
});

const updateUser = asyncHandler(async (req, res) => {
  const existing = await User.findById(req.params.id);
  if (!existing) {
    throw new AppError('User not found', 404);
  }

  // Prevent demoting or deactivating the last active superadmin
  if (
    existing.role === 'superadmin' &&
    (req.body.role === 'editor' || req.body.isActive === false)
  ) {
    const otherSuperadmins = await User.countDocuments({
      _id: { $ne: existing._id },
      role: 'superadmin',
      isActive: true,
    });
    if (otherSuperadmins === 0) {
      throw new AppError('Cannot demote or deactivate the last active superadmin.', 400);
    }
  }

  const before = existing.toJSON();
  if (req.body.name !== undefined) existing.name = req.body.name;
  if (req.body.role !== undefined) existing.role = req.body.role;
  if (req.body.isActive !== undefined) {
    existing.isActive = req.body.isActive;
    if (!req.body.isActive) {
      existing.refreshTokenVersion += 1;
    }
  }
  await existing.save();

  await recordActivity({
    req,
    action: 'update',
    entity: 'User',
    entityId: existing._id,
    summary: `Updated user ${existing.email}`,
    before,
    after: existing.toJSON(),
  });

  return sendSuccess(res, existing.toJSON(), 'User updated');
});

const deleteUser = asyncHandler(async (req, res) => {
  if (String(req.user._id) === String(req.params.id)) {
    throw new AppError('You cannot delete your own account', 400);
  }

  const existing = await User.findById(req.params.id);
  if (!existing) {
    throw new AppError('User not found', 404);
  }

  if (existing.role === 'superadmin') {
    const otherSuperadmins = await User.countDocuments({
      _id: { $ne: existing._id },
      role: 'superadmin',
      isActive: true,
    });
    if (otherSuperadmins === 0) {
      throw new AppError('Cannot delete the last active superadmin', 400);
    }
  }

  const before = existing.toJSON();
  await existing.deleteOne();

  await recordActivity({
    req,
    action: 'delete',
    entity: 'User',
    entityId: before._id,
    summary: `Deleted user ${before.email}`,
    before,
  });

  return sendSuccess(res, { id: String(before._id) }, 'User deleted');
});

module.exports = { listUsers, createUser, updateUser, deleteUser };
