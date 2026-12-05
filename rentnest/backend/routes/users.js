const router = require('express').Router();
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { protect, authorize } = require('../middleware/auth');
const { toText, str, escapeRegex, validateId } = require('../utils/validate');
const { verifyImages, deleteImages } = require('../config/imagekit');

const ROLES = ['admin', 'owner', 'agent', 'tenant'];

// GET /api/users/agents  (owners pick an agent from this list)
router.get(
  '/agents',
  protect,
  authorize('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const agents = await User.find({ role: 'agent', isActive: true })
      .select('name email phone profileImageUrl')
      .sort({ name: 1 });
    res.json(agents);
  })
);

// GET /api/users  (Admin)
router.get(
  '/',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const q = {};
    const role = str(req.query.role);
    if (role) {
      if (!ROLES.includes(role)) throw new ApiError(400, 'Unknown role filter');
      q.role = role;
    }
    const search = str(req.query.search);
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      q.$or = [{ name: rx }, { email: rx }];
    }
    const users = await User.find(q).sort({ createdAt: -1 }).limit(300);
    res.json(users);
  })
);

// POST /api/users  (Admin creates any user, including other admins)
router.post(
  '/',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const name = toText(req.body.name, 'Name', { min: 2, max: 80 });
    const email = toText(req.body.email, 'Email', { min: 5, max: 120 }).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const phone = toText(req.body.phone, 'Phone', { max: 25, required: false }) || '';
    const role = req.body.role;
    if (!ROLES.includes(role)) throw new ApiError(400, 'Role must be admin, owner, agent or tenant');
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new ApiError(400, 'Please enter a valid email');
    if (password.length < 6 || password.length > 72) throw new ApiError(400, 'Password must be 6 to 72 characters');
    if (await User.findOne({ email })) throw new ApiError(409, 'That email address is already registered');

    const user = await User.create({ name, email, password, phone, role });
    res.status(201).json(user);
  })
);

// PUT /api/users/:id  (self or Admin)
router.put(
  '/:id',
  protect,
  validateId(),
  asyncHandler(async (req, res) => {
    const isAdmin = req.user.role === 'admin';
    const isSelf = String(req.user._id) === req.params.id;
    if (!isAdmin && !isSelf) throw new ApiError(403, 'You can only update your own profile');

    const user = await User.findById(req.params.id).select('+password');
    if (!user) throw new ApiError(404, 'User not found');

    if (req.body.name !== undefined) user.name = toText(req.body.name, 'Name', { min: 2, max: 80 });
    if (req.body.phone !== undefined) user.phone = toText(req.body.phone, 'Phone', { max: 25, required: false });

    if (req.body.role !== undefined && req.body.role !== user.role) {
      if (!isAdmin) throw new ApiError(403, 'Only an admin can change roles');
      if (isSelf) throw new ApiError(400, 'You cannot change your own role');
      if (!ROLES.includes(req.body.role)) throw new ApiError(400, 'Unknown role');
      user.role = req.body.role;
    }

    if (req.body.password) {
      const next = String(req.body.password);
      if (next.length < 6 || next.length > 72) throw new ApiError(400, 'Password must be 6 to 72 characters');
      if (isSelf) {
        const ok = req.body.currentPassword && (await user.matchPassword(String(req.body.currentPassword)));
        if (!ok) throw new ApiError(400, 'Current password is incorrect');
      }
      user.password = next;
    }

    let removedImages = [];
    if (req.body.profileImageUrl !== undefined || req.body.profileImageFileId !== undefined) {
      const url = req.body.profileImageUrl || '';
      const fileId = req.body.profileImageFileId || '';
      const existing = user.profileImageFileId
        ? [{ url: user.profileImageUrl, fileId: user.profileImageFileId }]
        : [];
      const verified = await verifyImages(url && fileId ? [{ url, fileId }] : [], { existing, min: 0, max: 1 });
      const next = verified[0];
      if (!next || next.fileId !== user.profileImageFileId) removedImages = existing;
      user.profileImageUrl = next ? next.url : '';
      user.profileImageFileId = next ? next.fileId : '';
    }

    await user.save();
    await deleteImages(removedImages);
    res.json(user);
  })
);

// PATCH /api/users/:id/status  (Admin)
router.patch(
  '/:id/status',
  protect,
  authorize('admin'),
  validateId(),
  asyncHandler(async (req, res) => {
    if (typeof req.body.isActive !== 'boolean') throw new ApiError(400, 'isActive must be true or false');
    if (String(req.user._id) === req.params.id) throw new ApiError(400, 'You cannot suspend your own account');
    const user = await User.findById(req.params.id);
    if (!user) throw new ApiError(404, 'User not found');
    user.isActive = req.body.isActive;
    await user.save();
    res.json(user);
  })
);

module.exports = router;
