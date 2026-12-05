const mongoose = require('mongoose');
const ApiError = require('./ApiError');

const PROPERTY_TYPES = ['Apartment', 'House', 'Villa', 'Studio', 'Room', 'Commercial'];

function toNumber(value, field, { min = -Infinity, max = Infinity, integer = false, required = true } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) throw new ApiError(400, `${field} is required`);
    return undefined;
  }
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) throw new ApiError(400, `${field} must be a valid number`);
  if (integer && !Number.isInteger(n)) throw new ApiError(400, `${field} must be a whole number`);
  if (n < min || n > max) throw new ApiError(400, `${field} must be between ${min} and ${max}`);
  return n;
}

function toText(value, field, { min = 0, max = 500, required = true } = {}) {
  if (value === undefined || value === null) {
    if (required) throw new ApiError(400, `${field} is required`);
    return undefined;
  }
  if (typeof value !== 'string') throw new ApiError(400, `${field} must be text`);
  const s = value.trim();
  if (!required && s === '') return '';
  if (s.length < min) throw new ApiError(400, `${field} must be at least ${min} characters`);
  if (s.length > max) throw new ApiError(400, `${field} must be at most ${max} characters`);
  return s;
}

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const str = (v) => (typeof v === 'string' ? v.trim() : '');

const validateId = (param = 'id') => (req, res, next) =>
  mongoose.isValidObjectId(req.params[param]) ? next() : next(new ApiError(400, 'Invalid id'));

function buildPropertyData(body = {}) {
  let amenities = body.amenities;
  if (typeof amenities === 'string') amenities = amenities.split(',');
  if (!Array.isArray(amenities)) amenities = [];
  const clean = [...new Set(amenities.map((a) => String(a).trim()).filter(Boolean))];
  if (clean.length > 20) throw new ApiError(400, 'At most 20 amenities are allowed');
  if (clean.some((a) => a.length > 40)) throw new ApiError(400, 'Each amenity must be at most 40 characters');
  if (!PROPERTY_TYPES.includes(body.propertyType)) {
    throw new ApiError(400, `Property type must be one of: ${PROPERTY_TYPES.join(', ')}`);
  }
  const coord = (v, field, max) => {
    if (v === undefined || v === null || v === '') return null;
    return toNumber(v, field, { min: -max, max });
  };
  const lat = coord(body.lat, 'Latitude', 90);
  const lng = coord(body.lng, 'Longitude', 180);
  if ((lat === null) !== (lng === null)) {
    throw new ApiError(400, 'Provide both latitude and longitude, or leave both empty');
  }
  return {
    title: toText(body.title, 'Title', { min: 3, max: 120 }),
    description: toText(body.description, 'Description', { min: 10, max: 3000 }),
    propertyType: body.propertyType,
    rent: toNumber(body.rent, 'Rent', { min: 1, max: 100000000 }),
    location: toText(body.location, 'Location', { min: 2, max: 160 }),
    bedrooms: toNumber(body.bedrooms, 'Bedrooms', { min: 0, max: 20, integer: true }),
    bathrooms: toNumber(body.bathrooms, 'Bathrooms', { min: 0, max: 20, integer: true }),
    area: toNumber(body.area, 'Area', { min: 1, max: 1000000 }),
    amenities: clean,
    lat,
    lng,
  };
}

// Validates a preferred visit slot. Returns { date, time }.
function parseSlot(dateValue, timeValue) {
  if (!dateValue) throw new ApiError(400, 'Preferred date is required');
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) throw new ApiError(400, 'Preferred date is not valid');
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  if (date.getTime() < today.getTime() - 24 * 60 * 60 * 1000) {
    throw new ApiError(400, 'Preferred date cannot be in the past');
  }
  if (date.getTime() > today.getTime() + 365 * 24 * 60 * 60 * 1000) {
    throw new ApiError(400, 'Preferred date must be within the next year');
  }
  if (typeof timeValue !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(timeValue)) {
    throw new ApiError(400, 'Preferred time must be in HH:MM format');
  }
  return { date, time: timeValue };
}

module.exports = {
  PROPERTY_TYPES,
  toNumber,
  toText,
  escapeRegex,
  str,
  validateId,
  buildPropertyData,
  parseSlot,
};
