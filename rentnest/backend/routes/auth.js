const router = require('express').Router();
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { protect } = require('../middleware/auth');
const { toText, str } = require('../utils/validate');

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please try again in a few minutes.' },
});

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

const SELF_SERVICE_ROLES = ['owner', 'agent', 'tenant'];

// POST /api/auth/register
router.post(
  '/register',
  limiter,
  asyncHandler(async (req, res) => {
    const name = toText(req.body.name, 'Name', { min: 2, max: 80 });
    const email = toText(req.body.email, 'Email', { min: 5, max: 120 }).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const phone = toText(req.body.phone, 'Phone', { max: 25, required: false }) || '';
    const role = req.body.role || 'tenant';

    if (role === 'admin') throw new ApiError(403, 'The admin role cannot be chosen at signup');
    if (!SELF_SERVICE_ROLES.includes(role)) throw new ApiError(400, 'Role must be owner, agent or tenant');
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new ApiError(400, 'Please enter a valid email');
    if (password.length < 6) throw new ApiError(400, 'Password must be at least 6 characters');
    if (password.length > 72) throw new ApiError(400, 'Password is too long');

    if (await User.findOne({ email })) throw new ApiError(409, 'That email address is already registered');

    const user = await User.create({ name, email, password, phone, role });
    res.status(201).json({ token: signToken(user), user });
  })
);

// POST /api/auth/login
router.post(
  '/login',
  limiter,
  asyncHandler(async (req, res) => {
    const email = str(req.body.email).toLowerCase();
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!email || !password) throw new ApiError(400, 'Email and password are required');

    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.matchPassword(password))) throw new ApiError(401, 'Invalid email or password');
    if (!user.isActive) throw new ApiError(403, 'Your account has been suspended. Contact an administrator.');

    res.json({ token: signToken(user), user });
  })
);

// GET /api/auth/me
router.get(
  '/me',
  protect,
  asyncHandler(async (req, res) => {
    res.json({ user: req.user });
  })
);

module.exports = router;
