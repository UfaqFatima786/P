const router = require('express').Router();
const Favorite = require('../models/Favorite');
const Property = require('../models/Property');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { protect, authorize } = require('../middleware/auth');
const { validateId } = require('../utils/validate');

router.use(protect, authorize('tenant'));

// GET /api/favorites/ids — just the ids (used to paint the hearts)
router.get(
  '/ids',
  asyncHandler(async (req, res) => {
    const ids = await Favorite.find({ user: req.user._id }).distinct('property');
    res.json(ids.map(String));
  })
);

// GET /api/favorites — saved properties (approved ones only)
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const favs = await Favorite.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .populate({
        path: 'property',
        match: { status: 'Approved' },
        populate: [
          { path: 'owner', select: 'name profileImageUrl' },
          { path: 'assignedAgent', select: 'name profileImageUrl' },
        ],
      });
    res.json(favs.map((f) => f.property).filter(Boolean));
  })
);

// POST /api/favorites/:propertyId
router.post(
  '/:propertyId',
  validateId('propertyId'),
  asyncHandler(async (req, res) => {
    const property = await Property.findById(req.params.propertyId).select('status');
    if (!property || property.status !== 'Approved') throw new ApiError(404, 'Property not found');
    await Favorite.updateOne(
      { user: req.user._id, property: property._id },
      { $setOnInsert: { user: req.user._id, property: property._id } },
      { upsert: true }
    );
    res.status(201).json({ saved: true });
  })
);

// DELETE /api/favorites/:propertyId
router.delete(
  '/:propertyId',
  validateId('propertyId'),
  asyncHandler(async (req, res) => {
    await Favorite.deleteOne({ user: req.user._id, property: req.params.propertyId });
    res.json({ saved: false });
  })
);

module.exports = router;
