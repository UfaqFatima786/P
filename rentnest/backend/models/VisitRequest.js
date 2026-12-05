const mongoose = require('mongoose');

const visitRequestSchema = new mongoose.Schema(
  {
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    preferredDate: { type: Date, required: true },
    preferredTime: { type: String, required: true },
    message: { type: String, default: '', maxlength: 500 },
    status: {
      type: String,
      enum: ['Pending', 'Confirmed', 'Rescheduled', 'Rejected', 'Cancelled', 'Completed'],
      default: 'Pending',
    },
    // Visible to the tenant (reason for reject / reschedule).
    responseMessage: { type: String, default: '', maxlength: 300 },
    // Staff-only note (owner / agent). Never returned to tenants.
    internalNote: { type: String, default: '', maxlength: 500 },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('VisitRequest', visitRequestSchema);
