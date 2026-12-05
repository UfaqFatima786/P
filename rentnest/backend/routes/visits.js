const router = require('express').Router();
const mongoose = require('mongoose');
const VisitRequest = require('../models/VisitRequest');
const Property = require('../models/Property');
const User = require('../models/User');
const Review = require('../models/Review');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { protect, authorize } = require('../middleware/auth');
const { toText, str, validateId, parseSlot } = require('../utils/validate');
const { requestScope, canManageProperty, hideStaffFields } = require('../utils/scope');
const { notify, notifyStaff } = require('../utils/notify');
const { sendMail, visitEmail } = require('../utils/mailer');

const POPULATE = [
  { path: 'property', select: 'title location rent images availability owner assignedAgent' },
  { path: 'tenant', select: 'name email phone' },
  { path: 'reviewedBy', select: 'name role' },
];
const OPEN_STATES = ['Pending', 'Confirmed', 'Rescheduled'];
const FINAL_STATES = ['Rejected', 'Cancelled', 'Completed'];
const STAFF_STATUSES = ['Confirmed', 'Rescheduled', 'Rejected', 'Completed'];

const dayText = (d) => new Date(d).toISOString().slice(0, 10);

// POST /api/visits — tenants only, approved + available properties only
router.post(
  '/',
  protect,
  authorize('tenant'),
  asyncHandler(async (req, res) => {
    const { propertyId } = req.body;
    if (!mongoose.isValidObjectId(propertyId)) throw new ApiError(400, 'A valid propertyId is required');
    const property = await Property.findById(propertyId);
    if (!property) throw new ApiError(404, 'Property not found');
    if (property.status !== 'Approved' || property.availability !== 'Available') {
      throw new ApiError(400, 'Visits can only be requested for approved, available properties');
    }

    const { date, time } = parseSlot(req.body.preferredDate, req.body.preferredTime);
    const message = toText(req.body.message, 'Message', { max: 500, required: false }) || '';

    const existing = await VisitRequest.findOne({
      property: property._id,
      tenant: req.user._id,
      status: { $in: OPEN_STATES },
    });
    if (existing) throw new ApiError(409, 'You already have an open visit request for this property');

    const visit = await VisitRequest.create({
      property: property._id,
      tenant: req.user._id,
      preferredDate: date,
      preferredTime: time,
      message,
      status: 'Pending',
    });

    notifyStaff(
      property,
      'visit',
      {
        title: 'New visit request',
        message: `${req.user.name} wants to visit “${property.title}” on ${dayText(date)} at ${time}`,
      },
      req.user._id
    );

    await visit.populate(POPULATE);
    res.status(201).json(hideStaffFields(visit, req.user));
  })
);

// GET /api/visits — scoped by role
router.get(
  '/',
  protect,
  asyncHandler(async (req, res) => {
    const q = await requestScope(req.user);
    const status = str(req.query.status);
    if ([...OPEN_STATES, ...FINAL_STATES].includes(status)) q.status = status;
    const items = await VisitRequest.find(q).sort({ createdAt: -1 }).limit(300).populate(POPULATE);
    let out = items.map((v) => hideStaffFields(v, req.user));

    // Tell tenants which completed visits they already reviewed.
    if (req.user.role === 'tenant') {
      const done = items.filter((v) => v.status === 'Completed').map((v) => v._id);
      if (done.length) {
        const reviewed = new Set((await Review.find({ visit: { $in: done } }).distinct('visit')).map(String));
        out = out.map((v) => ({ ...v, reviewed: reviewed.has(String(v._id)) }));
      }
    }
    res.json(out);
  })
);

// PATCH /api/visits/:id/status
//  - tenant: may only cancel their own PENDING request
//  - owner / assigned agent: confirm, reschedule, reject, complete, add internal note
//  - admin: read only
router.patch(
  '/:id/status',
  protect,
  authorize('tenant', 'owner', 'agent'),
  validateId(),
  asyncHandler(async (req, res) => {
    const visit = await VisitRequest.findById(req.params.id).populate('property', 'title owner assignedAgent');
    if (!visit) throw new ApiError(404, 'Visit request not found');
    const { status } = req.body;
    const tenantId = visit.tenant; // still an id (only property is populated)
    let after = null; // what to tell the tenant once saved

    if (req.user.role === 'tenant') {
      if (String(visit.tenant) !== String(req.user._id)) throw new ApiError(403, 'This is not your visit request');
      if (status !== 'Cancelled') throw new ApiError(403, 'Tenants can only cancel a visit request');
      if (visit.status !== 'Pending') throw new ApiError(400, 'Only pending requests can be cancelled');
      visit.status = 'Cancelled';
      notifyStaff(
        visit.property,
        'visit',
        { title: 'Visit request cancelled', message: `${req.user.name} cancelled the visit to “${visit.property.title}”` },
        req.user._id
      );
    } else {
      if (!canManageProperty(req.user, visit.property)) {
        throw new ApiError(403, 'You are not allowed to manage this visit request');
      }
      const note = toText(req.body.internalNote, 'Internal note', { max: 500, required: false });
      const response = toText(req.body.responseMessage, 'Message', { max: 300, required: false });
      if (status === undefined && note === undefined) throw new ApiError(400, 'Provide a status or an internal note');

      if (status !== undefined) {
        if (!STAFF_STATUSES.includes(status)) throw new ApiError(400, `Status must be one of: ${STAFF_STATUSES.join(', ')}`);
        if (FINAL_STATES.includes(visit.status)) throw new ApiError(400, `This request is already ${visit.status}`);
        if (status === visit.status && status !== 'Rescheduled') throw new ApiError(400, `Request is already ${status}`);
        if (status === 'Completed' && visit.status !== 'Confirmed') {
          throw new ApiError(400, 'Only confirmed visits can be marked completed');
        }
        if (status === 'Rescheduled') {
          const { date, time } = parseSlot(req.body.preferredDate, req.body.preferredTime);
          visit.preferredDate = date;
          visit.preferredTime = time;
        }
        visit.status = status;
        visit.reviewedBy = req.user._id;
        if (response !== undefined) visit.responseMessage = response;
        after = { status, response: response || '' };
      }
      if (note !== undefined) visit.internalNote = note;
    }

    await visit.save();

    // Tell the tenant (in-app + email for Confirmed / Rescheduled / Rejected).
    if (after) {
      const title = visit.property.title;
      const when = `${dayText(visit.preferredDate)} at ${visit.preferredTime}`;
      const texts = {
        Confirmed: `Your visit to “${title}” is confirmed for ${when}`,
        Rescheduled: `Your visit to “${title}” was moved to ${when}`,
        Rejected: `Your visit request for “${title}” was declined`,
        Completed: `Your visit to “${title}” is complete — leave a review!`,
      };
      notify([tenantId], {
        type: 'visit',
        title: `Visit ${after.status.toLowerCase()}`,
        message: texts[after.status],
        link: '/tenant/requests',
      });
      const tenant = await User.findById(tenantId).select('name email');
      const mail = tenant && visitEmail({
        name: tenant.name,
        status: after.status,
        title,
        date: dayText(visit.preferredDate),
        time: visit.preferredTime,
        note: after.response,
      });
      if (mail) sendMail({ to: tenant.email, ...mail });
    }

    await visit.populate(POPULATE);
    res.json(hideStaffFields(visit, req.user));
  })
);

module.exports = router;
