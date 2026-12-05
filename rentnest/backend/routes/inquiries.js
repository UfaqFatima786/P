const router = require('express').Router();
const mongoose = require('mongoose');
const Inquiry = require('../models/Inquiry');
const Property = require('../models/Property');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { protect, authorize } = require('../middleware/auth');
const { toText, str, validateId } = require('../utils/validate');
const { requestScope, canManageProperty, hideStaffFields } = require('../utils/scope');
const { notifyStaff } = require('../utils/notify');

const POPULATE = [
  { path: 'property', select: 'title location rent images availability owner assignedAgent' },
  { path: 'tenant', select: 'name email phone' },
];

// POST /api/inquiries — tenants only
router.post(
  '/',
  protect,
  authorize('tenant'),
  asyncHandler(async (req, res) => {
    const { propertyId } = req.body;
    if (!mongoose.isValidObjectId(propertyId)) throw new ApiError(400, 'A valid propertyId is required');
    const message = toText(req.body.message, 'Message', { min: 3, max: 1000 });

    const property = await Property.findById(propertyId);
    if (!property) throw new ApiError(404, 'Property not found');
    if (property.status !== 'Approved' || property.availability !== 'Available') {
      throw new ApiError(400, 'This property is not open for inquiries');
    }

    const inquiry = await Inquiry.create({ property: property._id, tenant: req.user._id, message });
    notifyStaff(
      property,
      'inquiry',
      { title: 'New inquiry', message: `${req.user.name} asked about “${property.title}”` },
      req.user._id
    );
    await inquiry.populate(POPULATE);
    res.status(201).json(hideStaffFields(inquiry, req.user));
  })
);

// GET /api/inquiries — scoped by role
router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const q = await requestScope(req.user);
    const status = str(req.query.status);
    if (['New', 'Contacted', 'Closed'].includes(status)) q.status = status;
    const items = await Inquiry.find(q).sort({ createdAt: -1 }).limit(300).populate(POPULATE);
    res.json(items.map((i) => hideStaffFields(i, req.user)));
  })
);

// PATCH /api/inquiries/:id/status — owner of the property or its assigned agent
router.patch(
  '/:id/status',
  protect,
  authorize('owner', 'agent'),
  validateId(),
  asyncHandler(async (req, res) => {
    const inquiry = await Inquiry.findById(req.params.id).populate('property', 'owner assignedAgent');
    if (!inquiry) throw new ApiError(404, 'Inquiry not found');
    if (!canManageProperty(req.user, inquiry.property)) {
      throw new ApiError(403, 'You are not allowed to manage this inquiry');
    }

    const { status } = req.body;
    const note = toText(req.body.internalNote, 'Internal note', { max: 500, required: false });
    if (status === undefined && note === undefined) throw new ApiError(400, 'Provide a status or an internal note');

    if (status !== undefined) {
      if (!['New', 'Contacted', 'Closed'].includes(status)) throw new ApiError(400, 'Invalid inquiry status');
      inquiry.status = status;
    }
    if (note !== undefined) inquiry.internalNote = note;
    await inquiry.save();
    await inquiry.populate(POPULATE);
    res.json(hideStaffFields(inquiry, req.user));
  })
);

module.exports = router;
