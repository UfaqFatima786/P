const mongoose = require('mongoose');
const { PROPERTY_TYPES } = require('../utils/validate');

const propertySchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 3000 },
    propertyType: { type: String, enum: PROPERTY_TYPES, required: true },
    rent: { type: Number, required: true, min: 1 },
    location: { type: String, required: true, trim: true, maxlength: 160 },
    bedrooms: { type: Number, required: true, min: 0, max: 20 },
    bathrooms: { type: Number, required: true, min: 0, max: 20 },
    area: { type: Number, required: true, min: 1 },
    amenities: { type: [String], default: [] },
    // Optional map position (set by the owner with the map picker).
    lat: { type: Number, default: null, min: -90, max: 90 },
    lng: { type: Number, default: null, min: -180, max: 180 },
    // Denormalised from reviews so cards can show a rating without extra queries.
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    images: [{ _id: false, url: { type: String, required: true }, fileId: { type: String, required: true } }],
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assignedAgent: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },
    availability: { type: String, enum: ['Available', 'Rented', 'Unavailable'], default: 'Available' },
    reviewNote: { type: String, default: '', maxlength: 300 },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

propertySchema.index({ status: 1, availability: 1, rent: 1 });

module.exports = mongoose.model('Property', propertySchema);
