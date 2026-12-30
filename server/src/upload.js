import multer from 'multer';

import { badRequest } from './errors.js';
import { isJpeg } from './files.js';

export const WORK_PHOTO_COUNT = 4;

/** Accepts a single JPEG in the `photo` field, kept in memory. */
export const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 20 },
}).single('photo');

/** Accepts 1 selfie JPEG (`photo`) and 4 live work photo JPEGs (`workPhotos`). */
export const punchUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 + WORK_PHOTO_COUNT, fields: 20 },
}).fields([
  { name: 'photo', maxCount: 1 },
  { name: 'workPhotos', maxCount: WORK_PHOTO_COUNT },
]);

export function requireJpeg(req) {
  if (!req.file || !isJpeg(req.file.buffer)) throw badRequest('A JPEG photo is required.');
  return req.file.buffer;
}

export function requirePunchPhotos(req) {
  const selfie = req.files?.photo?.[0];
  if (!selfie || !isJpeg(selfie.buffer)) {
    throw badRequest('A JPEG selfie photo is required.');
  }
  const work = req.files?.workPhotos ?? [];
  if (work.length !== WORK_PHOTO_COUNT) {
    throw badRequest('Exactly 4 live work photos are required.');
  }
  if (work.some((file) => !isJpeg(file.buffer))) {
    throw badRequest('All work photos must be valid JPEG images.');
  }
  return { selfie: selfie.buffer, workPhotos: work.map((f) => f.buffer) };
}

/** Parses a JSON-encoded multipart field. */
export function jsonField(value, name) {
  if (value == null || value === '') return null;
  try {
    return JSON.parse(value);
  } catch {
    throw badRequest(`${name} must be JSON.`);
  }
}
