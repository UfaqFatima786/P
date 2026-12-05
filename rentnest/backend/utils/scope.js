const Property = require('../models/Property');

/**
 * Builds the Mongo filter that limits inquiries / visit requests to what a user may see.
 *  - tenant: only their own
 *  - owner:  requests on their properties
 *  - agent:  requests on properties assigned to them
 *  - admin:  everything
 */
async function requestScope(user) {
  if (user.role === 'tenant') return { tenant: user._id };
  if (user.role === 'owner') {
    const ids = await Property.find({ owner: user._id }).distinct('_id');
    return { property: { $in: ids } };
  }
  if (user.role === 'agent') {
    const ids = await Property.find({ assignedAgent: user._id }).distinct('_id');
    return { property: { $in: ids } };
  }
  return {};
}

// Can this user manage (respond to) requests on this property?
function canManageProperty(user, property) {
  if (user.role === 'owner') return String(property.owner) === String(user._id);
  if (user.role === 'agent') return property.assignedAgent && String(property.assignedAgent) === String(user._id);
  return false;
}

// Tenants must never see staff-only notes.
function hideStaffFields(doc, user) {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  if (user.role === 'tenant') delete obj.internalNote;
  return obj;
}

module.exports = { requestScope, canManageProperty, hideStaffFields };
