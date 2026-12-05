const ImageKit = require('imagekit');
const ApiError = require('../utils/ApiError');

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 3 * 1024 * 1024; // 3 MB
const UPLOAD_FOLDER = '/rentnest';

let client = null;

const isConfigured = () =>
  Boolean(
    process.env.IMAGEKIT_PUBLIC_KEY &&
      process.env.IMAGEKIT_PRIVATE_KEY &&
      process.env.IMAGEKIT_URL_ENDPOINT
  );

function getClient() {
  if (!isConfigured()) return null;
  if (!client) {
    client = new ImageKit({
      publicKey: process.env.IMAGEKIT_PUBLIC_KEY,
      privateKey: process.env.IMAGEKIT_PRIVATE_KEY,
      urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT,
    });
  }
  return client;
}

const isSeedFile = (fileId) => typeof fileId === 'string' && fileId.startsWith('seed-');

async function deleteImages(images = []) {
  const ik = getClient();
  if (!ik) return;
  for (const img of images) {
    if (!img || !img.fileId || isSeedFile(img.fileId)) continue;
    try {
      await ik.deleteFile(img.fileId);
    } catch (err) {
      console.warn(`ImageKit delete failed for ${img.fileId}:`, err.message);
    }
  }
}

/**
 * Server side proof that an image really lives on our ImageKit account.
 * A manually typed URL (or any file that is not an allowed image) is rejected.
 */
async function verifyImage(img) {
  const ik = getClient();
  if (!ik) throw new ApiError(503, 'ImageKit is not configured on the server');
  if (!img || typeof img.url !== 'string' || typeof img.fileId !== 'string' || !img.fileId) {
    throw new ApiError(400, 'Each image needs a url and fileId from an ImageKit upload');
  }
  let details;
  try {
    details = await ik.getFileDetails(img.fileId);
  } catch (err) {
    throw new ApiError(400, 'Image was not found on ImageKit. Please upload it through the portal uploader.');
  }
  const reject = async (message) => {
    await deleteImages([{ fileId: img.fileId }]);
    throw new ApiError(400, message);
  };
  // We trust ImageKit's own record of the file (details.url), not the URL sent by the browser.
  // (The upload response URL and the file-details URL can differ slightly, so we don't compare them.)
  if (!details || !details.url) return reject('Could not read the uploaded image from ImageKit');
  if (typeof details.filePath === 'string' && !details.filePath.startsWith(UPLOAD_FOLDER + '/')) {
    return reject('Image was not uploaded through the portal uploader');
  }
  if (!ALLOWED_TYPES.includes(details.mime)) return reject('Only JPG, PNG or WebP images are allowed');
  if (typeof details.size === 'number' && details.size > MAX_BYTES) return reject('Each image must be 3 MB or smaller');
  return { url: details.url, fileId: details.fileId };
}

/**
 * Validates a list of images. Images already stored on the record (`existing`) are kept
 * as they are; new ones are verified against ImageKit.
 */
async function verifyImages(list, { existing = [], min = 0, max = 8 } = {}) {
  if (list === undefined || list === null) list = [];
  if (!Array.isArray(list)) throw new ApiError(400, 'images must be an array');
  if (list.length < min) throw new ApiError(400, `Please upload at least ${min} photo${min > 1 ? 's' : ''}`);
  if (list.length > max) throw new ApiError(400, `You can upload at most ${max} photos`);
  const known = new Map(existing.map((e) => [e.fileId, e]));
  const seen = new Set();
  const result = [];
  for (const img of list) {
    if (!img || typeof img.fileId !== 'string') throw new ApiError(400, 'Invalid image entry');
    if (seen.has(img.fileId)) throw new ApiError(400, 'Duplicate image in list');
    seen.add(img.fileId);
    const old = known.get(img.fileId);
    if (old) result.push({ url: old.url, fileId: old.fileId });
    else result.push(await verifyImage(img));
  }
  return result;
}

module.exports = {
  ALLOWED_TYPES,
  MAX_BYTES,
  UPLOAD_FOLDER,
  isConfigured,
  getClient,
  deleteImages,
  verifyImages,
};
