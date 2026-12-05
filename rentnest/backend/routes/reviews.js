const router = require('express').Router();
const mongoose = require('mongoose');
const Review = require('../models/Review');
const Property = require('../models/Property');
const VisitRequest = require('../models/VisitRequest');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { protect, authorize } = require('../middleware/auth');
const { toNumber, toText, validateId } = require('../utils/validate');
const { notify } = require('../utils/notify');

async function refreshRating(propertyId) {
  const [row] = await Review.aggregate([
    { $match: { property: new mongoose.Types.ObjectId(String(propertyId)) } },
    { $group: { _id: '$property', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  await Property.updateOne(
    { _id: propertyId },
    { ratingAvg: row ? Math.round(row.avg * 10) / 10 : 0, ratingCount: row ? row.count : 0 }
  );
}

// GET /api/reviews/property/:propertyId — public
router.get(
  '/property/:propertyId',
  validateId('propertyId'),
  asyncHandler(async (req, res) => {
    const items = await Review.find({ property: req.params.propertyId })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('tenant', 'name profileImageUrl');
    const count = items.length;
    const average = count ? Math.round((items.reduce((s, r) => s + r.rating, 0) / count) * 10) / 10 : 0;
    res.json({ items, count, average });
  })
);

// POST /api/reviews — a tenant reviews a property after a COMPLETED visit (one review per visit)
router.post(
  '/',
  protect,
  authorize('tenant'),
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.body.visitId)) throw new ApiError(400, 'A valid visitId is required');
    const rating = toNumber(req.body.rating, 'Rating', { min: 1, max: 5, integer: true });
    const comment = toText(req.body.comment, 'Comment', { max: 600, required: false }) || '';

    const visit = await VisitRequest.findById(req.body.visitId);
    if (!visit) throw new ApiError(404, 'Visit not found');
    if (String(visit.tenant) !== String(req.user._id)) throw new ApiError(403, 'This is not your visit');
    if (visit.status !== 'Completed') throw new ApiError(400, 'You can review a property only after your visit is completed');
    if (await Review.findOne({ visit: visit._id })) throw new ApiError(409, 'You have already reviewed this visit');

    const review = await Review.create({
      property: visit.property,
      tenant: req.user._id,
      visit: visit._id,
      rating,
      comment,
    });
    await refreshRating(visit.property);

    const property = await Property.findById(visit.property).select('title owner');
    if (property) {
      notify([property.owner], {
        type: 'review',
        title: 'New review',
        message: `${req.user.name} rated “${property.title}” ${rating}/5`,
        link: `/properties/${property._id}`,
      });
    }
    await review.populate('tenant', 'name profileImageUrl');
    res.status(201).json(review);
  })
);

// DELETE /api/reviews/:id — admin moderation
router.delete(
  '/:id',
  protect,
  authorize('admin'),
  validateId(),
  asyncHandler(async (req, res) => {
    const review = await Review.findById(req.params.id);
    if (!review) throw new ApiError(404, 'Review not found');
    await review.deleteOne();
    await refreshRating(review.property);
    res.json({ message: 'Review removed' });
  })
);

module.exports = router;
