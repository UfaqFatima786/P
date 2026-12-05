const router = require('express').Router();
const User = require('../models/User');
const Property = require('../models/Property');
const Inquiry = require('../models/Inquiry');
const VisitRequest = require('../models/VisitRequest');
const Review = require('../models/Review');
const asyncHandler = require('../utils/asyncHandler');
const { protect, authorize } = require('../middleware/auth');

const countBy = async (Model, field) => {
  const rows = await Model.aggregate([{ $group: { _id: `$${field}`, count: { $sum: 1 } } }]);
  return rows.reduce((acc, r) => ({ ...acc, [r._id]: r.count }), {});
};

// First day of each of the last 6 months (UTC), oldest first.
const lastSixMonths = () => {
  const now = new Date();
  return Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (5 - i), 1)));
};

async function monthlyCounts(Model, months) {
  const rows = await Model.aggregate([
    { $match: { createdAt: { $gte: months[0] } } },
    { $group: { _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } }, count: { $sum: 1 } } },
  ]);
  const map = new Map(rows.map((r) => [`${r._id.y}-${r._id.m}`, r.count]));
  return months.map((d) => map.get(`${d.getUTCFullYear()}-${d.getUTCMonth() + 1}`) || 0);
}

// GET /api/admin/stats
router.get(
  '/stats',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const months = lastSixMonths();
    const [
      usersByRole,
      suspended,
      propsByStatus,
      propsByAvailability,
      inquiriesByStatus,
      visitsByStatus,
      pending,
      reviewCount,
      mUsers,
      mProps,
      mVisits,
    ] = await Promise.all([
      countBy(User, 'role'),
      User.countDocuments({ isActive: false }),
      countBy(Property, 'status'),
      countBy(Property, 'availability'),
      countBy(Inquiry, 'status'),
      countBy(VisitRequest, 'status'),
      Property.find({ status: 'Pending' })
        .sort({ createdAt: -1 })
        .limit(5)
        .select('title location rent images createdAt')
        .populate('owner', 'name'),
      Review.countDocuments(),
      monthlyCounts(User, months),
      monthlyCounts(Property, months),
      monthlyCounts(VisitRequest, months),
    ]);

    const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
    res.json({
      totals: {
        users: sum(usersByRole),
        properties: sum(propsByStatus),
        inquiries: sum(inquiriesByStatus),
        visits: sum(visitsByStatus),
        reviews: reviewCount,
        suspendedUsers: suspended,
        pendingApprovals: propsByStatus.Pending || 0,
      },
      usersByRole,
      propsByStatus,
      propsByAvailability,
      inquiriesByStatus,
      visitsByStatus,
      pendingListings: pending,
      monthly: {
        labels: months.map((d) => d.toLocaleString('en', { month: 'short', timeZone: 'UTC' })),
        users: mUsers,
        properties: mProps,
        visits: mVisits,
      },
    });
  })
);

module.exports = router;
