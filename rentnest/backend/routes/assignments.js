const router = require('express').Router();
const mongoose = require('mongoose');
const Assignment = require('../models/Assignment');
const Property = require('../models/Property');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { protect, authorize } = require('../middleware/auth');
const { validateId } = require('../utils/validate');
const { notify } = require('../utils/notify');

const POPULATE = [
  { path: 'property', select: 'title location owner assignedAgent' },
  { path: 'agent', select: 'name email phone' },
  { path: 'assignedBy', select: 'name role' },
];

async function loadManageableProperty(user, propertyId) {
  const property = await Property.findById(propertyId);
  if (!property) throw new ApiError(404, 'Property not found');
  if (user.role === 'owner' && String(property.owner) !== String(user._id)) {
    throw new ApiError(403, 'You can only manage agents on your own properties');
  }
  return property;
}

// POST /api/assignments — Owner (own property) or Admin assigns an agent
router.post(
  '/',
  protect,
  authorize('owner', 'admin'),
  asyncHandler(async (req, res) => {
    const { propertyId, agentId } = req.body;
    if (!mongoose.isValidObjectId(propertyId) || !mongoose.isValidObjectId(agentId)) {
      throw new ApiError(400, 'propertyId and agentId are required');
    }
    const property = await loadManageableProperty(req.user, propertyId);
    const agent = await User.findById(agentId);
    if (!agent || agent.role !== 'agent') throw new ApiError(400, 'Selected user is not an agent');
    if (!agent.isActive) throw new ApiError(400, 'That agent account is suspended');
    if (property.assignedAgent && String(property.assignedAgent) === String(agent._id)) {
      throw new ApiError(409, 'This agent is already assigned to the property');
    }

    property.assignedAgent = agent._id;
    await property.save();
    const assignment = await Assignment.create({
      property: property._id,
      agent: agent._id,
      assignedBy: req.user._id,
    });
    notify([agent._id], {
      type: 'assignment',
      title: 'New property assigned',
      message: `You were assigned to “${property.title}”`,
      link: '/agent/properties',
    });
    await assignment.populate(POPULATE);
    res.status(201).json(assignment);
  })
);

// DELETE /api/assignments/property/:propertyId — remove the current agent
router.delete(
  '/property/:propertyId',
  protect,
  authorize('owner', 'admin'),
  validateId('propertyId'),
  asyncHandler(async (req, res) => {
    const property = await loadManageableProperty(req.user, req.params.propertyId);
    property.assignedAgent = null;
    await property.save();
    res.json({ message: 'Agent unassigned' });
  })
);

// GET /api/assignments — Admin: all, Owner: on own properties, Agent: own
router.get(
  '/',
  protect,
  authorize('owner', 'admin', 'agent'),
  asyncHandler(async (req, res) => {
    let q = {};
    if (req.user.role === 'agent') q = { agent: req.user._id };
    if (req.user.role === 'owner') {
      const ids = await Property.find({ owner: req.user._id }).distinct('_id');
      q = { property: { $in: ids } };
    }
    const items = await Assignment.find(q).sort({ assignedAt: -1 }).limit(200).populate(POPULATE);
    res.json(items);
  })
);

module.exports = router;
