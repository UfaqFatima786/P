const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema(
  {
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // One review per completed visit.
    visit: { type: mongoose.Schema.Types.ObjectId, ref: 'VisitRequest', required: true, unique: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: '', trim: true, maxlength: 600 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Review', reviewSchema);
