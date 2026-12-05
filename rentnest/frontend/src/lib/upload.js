import { api } from './api.js';

export const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_BYTES = 3 * 1024 * 1024;

export function validateFile(file) {
  if (!ALLOWED_TYPES.includes(file.type)) return `${file.name}: only JPG, PNG or WebP images are allowed`;
  if (file.size > MAX_BYTES) return `${file.name}: image must be 3 MB or smaller`;
  return null;
}

/**
 * Uploads one file straight to ImageKit using signed params from our backend.
 * Resolves with { url, fileId }. The private key never reaches the browser.
 */
export async function uploadToImageKit(file) {
  const problem = validateFile(file);
  if (problem) throw new Error(problem);

  const auth = await api.get('/upload/auth');
  const form = new FormData();
  form.append('file', file);
  form.append('fileName', file.name);
  form.append('publicKey', auth.publicKey);
  form.append('signature', auth.signature);
  form.append('expire', auth.expire);
  form.append('token', auth.token);
  form.append('folder', auth.folder || '/rentnest');
  form.append('useUniqueFileName', 'true');

  let res;
  try {
    res = await fetch('https://upload.imagekit.io/api/v1/files/upload', { method: 'POST', body: form });
  } catch {
    throw new Error('Upload failed. Check your connection.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'ImageKit rejected the upload');
  return { url: data.url, fileId: data.fileId };
}
