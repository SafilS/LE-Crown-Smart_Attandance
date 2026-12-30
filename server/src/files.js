import crypto from 'node:crypto';
import { mkdir, writeFile, unlink } from 'node:fs/promises';
import path from 'node:path';

// Links stay identical for a whole window so image caches keep working,
// and are valid for at least one more window after that.
const WINDOW_SECONDS = 3 * 60 * 60;

const isHttpUrl = (value) => typeof value === 'string' && /^https?:\/\//i.test(value);

function assertSafeRelPath(rel) {
  if (typeof rel !== 'string' || !rel || rel.startsWith('/') || rel.startsWith('\\')) {
    throw new Error('Path escapes upload dir');
  }
  const segments = rel.split(/[\\/]/);
  if (segments.some((s) => s === '..' || s === '')) {
    throw new Error('Path escapes upload dir');
  }
}

function signCloudinary(params, apiSecret) {
  const toSign = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  return crypto.createHash('sha1').update(`${toSign}${apiSecret}`).digest('hex');
}

function extractCloudinaryPublicId(urlStr) {
  try {
    const pathname = new URL(urlStr).pathname;
    const match = pathname.match(/\/image\/upload\/(?:v\d+\/)?(.+)\.[a-z0-9]+$/i);
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}

export function createFileStore({
  uploadDir,
  jwtSecret,
  publicUrl,
  cloudinary = null,
  fetchImpl = fetch,
}) {
  const root = path.resolve(uploadDir);
  const key = crypto.createHash('sha256').update(`files:${jwtSecret}`).digest();
  const sign = (rel, exp) =>
    crypto.createHmac('sha256', key).update(`${rel}\n${exp}`).digest('base64url');

  function resolveInside(rel) {
    assertSafeRelPath(rel);
    const full = path.resolve(root, rel);
    if (!full.startsWith(root + path.sep)) throw new Error('Path escapes upload dir');
    return full;
  }

  return {
    root,
    mode: cloudinary ? 'cloudinary' : 'local',

    /** Saves a JPEG to Cloudinary (when configured) or local disk. */
    async saveJpeg(rel, buffer) {
      assertSafeRelPath(rel);
      if (cloudinary) {
        const publicId = `${cloudinary.folder}/${rel.replace(/\\/g, '/').replace(/\.jpe?g$/i, '')}`;
        const timestamp = String(Math.floor(Date.now() / 1000));
        const signature = signCloudinary(
          { overwrite: 'false', public_id: publicId, timestamp },
          cloudinary.apiSecret,
        );
        const form = new FormData();
        form.append('file', new Blob([buffer], { type: 'image/jpeg' }), path.basename(rel));
        form.append('api_key', cloudinary.apiKey);
        form.append('timestamp', timestamp);
        form.append('public_id', publicId);
        form.append('overwrite', 'false');
        form.append('signature', signature);

        const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinary.cloudName)}/image/upload`;
        const res = await fetchImpl(endpoint, { method: 'POST', body: form });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.secure_url) {
          throw new Error(data?.error?.message || `Cloudinary upload failed (${res.status})`);
        }
        return data.secure_url;
      }

      const full = resolveInside(rel);
      await mkdir(path.dirname(full), { recursive: true });
      await writeFile(full, buffer, { flag: 'wx' });
      return rel;
    },

    async remove(stored) {
      if (!stored) return;
      if (isHttpUrl(stored)) {
        if (!cloudinary) return;
        const publicId = extractCloudinaryPublicId(stored);
        if (!publicId) return;
        const timestamp = String(Math.floor(Date.now() / 1000));
        const signature = signCloudinary(
          { public_id: publicId, timestamp },
          cloudinary.apiSecret,
        );
        const form = new FormData();
        form.append('public_id', publicId);
        form.append('api_key', cloudinary.apiKey);
        form.append('timestamp', timestamp);
        form.append('signature', signature);
        const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudinary.cloudName)}/image/destroy`;
        await fetchImpl(endpoint, { method: 'POST', body: form }).catch(() => {});
        return;
      }
      await unlink(resolveInside(stored)).catch(() => {});
    },

    /** Absolute URL for [stored]; returns Cloudinary URLs directly or signed local URLs. */
    url(stored, req) {
      if (!stored) return null;
      if (isHttpUrl(stored)) return stored;
      const now = Math.floor(Date.now() / 1000);
      const exp = (Math.floor(now / WINDOW_SECONDS) + 2) * WINDOW_SECONDS;
      const base = publicUrl || `${req.protocol}://${req.get('host')}`;
      const encoded = stored.split('/').map(encodeURIComponent).join('/');
      return `${base}/files/${encoded}?exp=${exp}&sig=${sign(stored, exp)}`;
    },

    /** Absolute file path when the signature is valid and unexpired, else null. */
    verify(rel, exp, sig) {
      const expNum = Number(exp);
      if (!Number.isInteger(expNum) || expNum < Date.now() / 1000 || typeof sig !== 'string') {
        return null;
      }
      const expected = Buffer.from(sign(rel, expNum));
      const given = Buffer.from(sig);
      if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) {
        return null;
      }
      try {
        return resolveInside(rel);
      } catch {
        return null;
      }
    },
  };
}

export const isJpeg = (buf) =>
  buf?.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
