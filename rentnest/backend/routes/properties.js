const router = require('express').Router();
const mongoose = require('mongoose');
const Property = require('../models/Property');
const Inquiry = require('../models/Inquiry');
const VisitRequest = require('../models/VisitRequest');
const Assignment = require('../models/Assignment');
const Favorite = require('../models/Favorite');
const Review = require('../models/Review');
const { notify } = require('../utils/notify');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { protect, optionalAuth, authorize } = require('../middleware/auth');
const {
  PROPERTY_TYPES,
  toNumber,
  toText,
  escapeRegex,
  str,
  validateId,
  buildPropertyData,
} = require('../utils/validate');
const { verifyImages, deleteImages } = require('../config/imagekit');

const POP_PUBLIC = [
  { path: 'owner', select: 'name profileImageUrl' },
  { path: 'assignedAgent', select: 'name profileImageUrl' },
];
const POP_STAFF = [
  { path: 'owner', select: 'name email phone profileImageUrl' },
  { path: 'assignedAgent', select: 'name email phone profileImageUrl' },
];

// GET /api/properties  — public browse: only Approved AND Available listings
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const q = { status: 'Approved', availability: 'Available' };

    const location = str(req.query.location);
    if (location) q.location = { $regex: escapeRegex(location), $options: 'i' };

    const search = str(req.query.search);
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      q.$or = [{ title: rx }, { location: rx }, { description: rx }];
    }

    const type = str(req.query.propertyType);
    if (type) {
      if (!PROPERTY_TYPES.includes(type)) throw new ApiError(400, 'Unknown property type');
      q.propertyType = type;
    }

    const minRent = toNumber(req.query.minRent, 'Min rent', { min: 0, required: false });
    const maxRent = toNumber(req.query.maxRent, 'Max rent', { min: 0, required: false });
    if (minRent !== undefined && maxRent !== undefined && minRent > maxRent) {
      throw new ApiError(400, 'Min rent cannot be greater than max rent');
    }
    if (minRent !== undefined || maxRent !== undefined) {
      q.rent = {};
      if (minRent !== undefined) q.rent.$gte = minRent;
      if (maxRent !== undefined) q.rent.$lte = maxRent;
    }

    const bedrooms = toNumber(req.query.bedrooms, 'Bedrooms', { min: 0, max: 20, integer: true, required: false });
    if (bedrooms !== undefined) q.bedrooms = { $gte: bedrooms };

    const sorts = { newest: { createdAt: -1 }, rent_asc: { rent: 1 }, rent_desc: { rent: -1 } };
    const sort = sorts[str(req.query.sort)] || sorts.newest;

    // Map view: every matching listing that has coordinates (no pagination).
    if (req.query.map === '1') {
      q.lat = { $ne: null };
      q.lng = { $ne: null };
      const pins = await Property.find(q)
        .sort(sort)
        .limit(300)
        .select('title rent location lat lng images propertyType bedrooms ratingAvg ratingCount');
      return res.json({ items: pins, total: pins.length, page: 1, pages: 1 });
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(24, Math.max(1, parseInt(req.query.limit, 10) || 9));

    const [items, total] = await Promise.all([
      Property.find(q).sort(sort).skip((page - 1) * limit).limit(limit).populate(POP_PUBLIC),
      Property.countDocuments(q),
    ]);
    res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  })
);

// GET /api/properties/manage/list — role scoped list for dashboards
router.get(
  '/manage/list',
  protect,
  authorize('owner', 'agent', 'admin'),
  asyncHandler(async (req, res) => {
    const q = {};
    if (req.user.role === 'owner') q.owner = req.user._id;
    if (req.user.role === 'agent') q.assignedAgent = req.user._id;
    const status = str(req.query.status);
    if (['Pending', 'Approved', 'Rejected'].includes(status)) q.status = status;
    const items = await Property.find(q).sort({ createdAt: -1 }).populate(POP_STAFF);
    res.json(items);
  })
);

// GET /api/properties/compare?ids=a,b,c — up to 3 approved listings side by side (public)
router.get(
  '/compare',
  asyncHandler(async (req, res) => {
    const ids = [...new Set(str(req.query.ids).split(',').map((s) => s.trim()).filter(Boolean))];
    if (ids.length < 1) throw new ApiError(400, 'Provide at least one property id');
    if (ids.length > 3) throw new ApiError(400, 'You can compare up to 3 properties');
    if (ids.some((i) => !mongoose.isValidObjectId(i))) throw new ApiError(400, 'Invalid property id');
    const items = await Property.find({ _id: { $in: ids }, status: 'Approved' }).populate(POP_PUBLIC);
    // keep the order the user picked
    items.sort((a, b) => ids.indexOf(String(a._id)) - ids.indexOf(String(b._id)));
    res.json(items);
  })
);

// GET /api/properties/:id — public for Approved listings; staff can see their own others
router.get(
  '/:id',
  validateId(),
  optionalAuth,
  asyncHandler(async (req, res) => {
    const property = await Property.findById(req.params.id).populate(POP_STAFF);
    if (!property) throw new ApiError(404, 'Property not found');

    const u = req.user;
    const isStaff =
      u &&
      (u.role === 'admin' ||
        (u.role === 'owner' && String(property.owner._id) === String(u._id)) ||
        (u.role === 'agent' && property.assignedAgent && String(property.assignedAgent._id) === String(u._id)));

    if (property.status !== 'Approved' && !isStaff) throw new ApiError(404, 'Property not found');

    const obj = property.toObject();
    if (!isStaff) {
      obj.owner = { _id: obj.owner._id, name: obj.owner.name, profileImageUrl: obj.owner.profileImageUrl };
      if (obj.assignedAgent) {
        obj.assignedAgent = {
          _id: obj.assignedAgent._id,
          name: obj.assignedAgent.name,
          profileImageUrl: obj.assignedAgent.profileImageUrl,
        };
      }
      delete obj.reviewNote;
    }
    res.json(obj);
  })
);

// POST /api/properties — Owner creates a listing (Pending until an admin approves)
router.post(
  '/',
  protect,
  authorize('owner'),
  asyncHandler(async (req, res) => {
    const data = buildPropertyData(req.body);
    const images = await verifyImages(req.body.images, { min: 1, max: 8 });
    const property = await Property.create({
      ...data,
      images,
      owner: req.user._id,
      status: 'Pending',
      availability: 'Available',
    });
    await property.populate(POP_STAFF);
    res.status(201).json(property);
  })
);

// PUT /api/properties/:id — Owner edits their own listing (goes back to Pending)
router.put(
  '/:id',
  protect,
  authorize('owner'),
  validateId(),
  asyncHandler(async (req, res) => {
    const property = await Property.findById(req.params.id);
    if (!property) throw new ApiError(404, 'Property not found');
    if (String(property.owner) !== String(req.user._id)) throw new ApiError(403, 'You can only edit your own listings');

    const data = buildPropertyData(req.body);
    const images = await verifyImages(req.body.images, { existing: property.images, min: 1, max: 8 });
    const keep = new Set(images.map((i) => i.fileId));
    const removed = property.images.filter((i) => !keep.has(i.fileId));

    Object.assign(property, data);
    property.images = images;
    property.status = 'Pending'; // edits must be re-approved
    property.reviewNote = '';
    property.reviewedBy = undefined;
    await property.save();
    await deleteImages(removed);

    await property.populate(POP_STAFF);
    res.json(property);
  })
);

// DELETE /api/properties/:id — Owner (own) or Admin
router.delete(
  '/:id',
  protect,
  authorize('owner', 'admin'),
  validateId(),
  asyncHandler(async (req, res) => {
    const property = await Property.findById(req.params.id);
    if (!property) throw new ApiError(404, 'Property not found');
    if (req.user.role === 'owner' && String(property.owner) !== String(req.user._id)) {
      throw new ApiError(403, 'You can only delete your own listings');
    }
    await Promise.all([
      Inquiry.deleteMany({ property: property._id }),
      VisitRequest.deleteMany({ property: property._id }),
      Assignment.deleteMany({ property: property._id }),
      Favorite.deleteMany({ property: property._id }),
      Review.deleteMany({ property: property._id }),
    ]);
    await property.deleteOne();
    await deleteImages(property.images);
    res.json({ message: 'Property deleted' });
  })
);

// PATCH /api/properties/:id/review — Admin approves / rejects
router.patch(
  '/:id/review',
  protect,
  authorize('admin'),
  validateId(),
  asyncHandler(async (req, res) => {
    const { status } = req.body;
    if (!['Approved', 'Rejected'].includes(status)) throw new ApiError(400, 'Status must be Approved or Rejected');
    const property = await Property.findById(req.params.id);
    if (!property) throw new ApiError(404, 'Property not found');

    property.status = status;
    property.reviewNote = toText(req.body.note, 'Note', { max: 300, required: false }) || '';
    property.reviewedBy = req.user._id;
    await property.save();
    notify([property.owner], {
      type: 'listing',
      title: status === 'Approved' ? 'Listing approved' : 'Listing rejected',
      message:
        status === 'Approved'
          ? `“${property.title}” is now live in search`
          : `“${property.title}” was rejected${property.reviewNote ? `: ${property.reviewNote}` : ''}`,
      link: '/owner/properties',
    });
    await property.populate(POP_STAFF);
    res.json(property);
  })
);

// PATCH /api/properties/:id/availability — Owner of the listing
router.patch(
  '/:id/availability',
  protect,
  authorize('owner'),
  validateId(),
  asyncHandler(async (req, res) => {
    const { availability } = req.body;
    if (!['Available', 'Rented', 'Unavailable'].includes(availability)) {
      throw new ApiError(400, 'Availability must be Available, Rented or Unavailable');
    }
    const property = await Property.findById(req.params.id);
    if (!property) throw new ApiError(404, 'Property not found');
    if (String(property.owner) !== String(req.user._id)) throw new ApiError(403, 'You can only update your own listings');

    property.availability = availability;
    await property.save();
    await property.populate(POP_STAFF);
    res.json(property);
  })
);

module.exports = router;
