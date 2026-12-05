const router = require('express').Router();
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { protect } = require('../middleware/auth');
const { getClient, ALLOWED_TYPES, MAX_BYTES, UPLOAD_FOLDER } = require('../config/imagekit');

// GET /api/upload/auth
// Returns short-lived signed parameters so React can upload straight to ImageKit.
// The private key never leaves the server.
router.get(
  '/auth',
  protect,
  asyncHandler(async (req, res) => {
    const ik = getClient();
    if (!ik) throw new ApiError(503, 'ImageKit is not configured on the server');
    const params = ik.getAuthenticationParameters();
    res.json({
      ...params,
      publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
      urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT,
      folder: UPLOAD_FOLDER,
      allowedTypes: ALLOWED_TYPES,
      maxSizeBytes: MAX_BYTES,
    });
  })
);

module.exports = router;
