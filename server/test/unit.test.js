import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { isAllowedOrigin } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { createFileStore, isJpeg } from '../src/files.js';
import { dateKey, fromSqlTime, toSqlTime } from '../src/lib/dates.js';
import { cosineSimilarity } from '../src/lib/face.js';
import { distanceMeters, nearestSite } from '../src/lib/geo.js';
import { FlagReason, afterCheckOut, evaluatePunch } from '../src/lib/punch_rules.js';
import {
  extractCoordsFromUrl,
  extractPlaceFromUrl,
  isAllowedMapHost,
  resolveGoogleMapsUrl,
} from '../src/mapUrl.js';

const config = { faceMatchThreshold: 0.55, maxGpsAccuracyMeters: 50 };

test('distance: one degree of latitude is about 111 km', () => {
  const d = distanceMeters(12, 77, 13, 77);
  assert.ok(Math.abs(d - 111195) < 100, `got ${d}`);
});

test('nearestSite prefers a site the point is inside of', () => {
  const big = { id: 'big', lat: 12.0, lng: 77.0, radiusMeters: 1000 };
  const near = { id: 'near', lat: 12.0045, lng: 77.0, radiusMeters: 50 };
  // The point is ~55 m from "near" (outside it) and ~445 m from "big" (inside).
  const onlyNear = nearestSite(12.004, 77.0, [near]);
  assert.equal(onlyNear.inside, false);
  assert.ok(Math.abs(onlyNear.distance - 55.6) < 1);
  const both = nearestSite(12.004, 77.0, [near, big]);
  assert.equal(both.site.id, 'big', 'inside beats nearer-but-outside');
  assert.equal(both.inside, true);
  assert.equal(nearestSite(0, 0, []), null);
});

test('cosine similarity', () => {
  assert.equal(cosineSimilarity([1, 0], [1, 0]), 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.equal(cosineSimilarity([1, 0], [1, 0, 0]), 0);
  assert.equal(cosineSimilarity([], []), 0);
});

test('dateKey uses the configured time zone', () => {
  const t = new Date('2026-10-21T20:00:00Z');
  assert.equal(dateKey(t, 'UTC'), '2026-10-21');
  assert.equal(dateKey(t, 'Asia/Kolkata'), '2026-10-22'); // 01:30 next day
  assert.equal(dateKey(t, 'America/New_York'), '2026-10-21');
});

test('SQL time round trip keeps milliseconds and UTC', () => {
  const t = new Date('2026-10-21T08:05:03.123Z');
  assert.equal(toSqlTime(t), '2026-10-21 08:05:03.123');
  assert.equal(fromSqlTime(toSqlTime(t)), t.toISOString());
  assert.equal(fromSqlTime(null), null);
});

test('evaluatePunch flags face mismatch, unverified face and weak GPS', () => {
  const a = [1, 0, 0];
  assert.deepEqual(
    evaluatePunch({ embedding: a, enrolledEmbedding: a, accuracy: 10 }, config),
    { faceScore: 1, reasons: [] },
  );
  const mismatch = evaluatePunch({ embedding: a, enrolledEmbedding: [0, 1, 0], accuracy: 10 }, config);
  assert.equal(mismatch.faceScore, 0);
  assert.deepEqual(mismatch.reasons, [FlagReason.faceMismatch]);
  assert.deepEqual(
    evaluatePunch({ embedding: null, enrolledEmbedding: a, accuracy: 80 }, config).reasons,
    [FlagReason.faceNotVerified, FlagReason.lowGpsAccuracy],
  );
  assert.deepEqual(
    evaluatePunch({ embedding: [1, 0], enrolledEmbedding: a, accuracy: 10 }, config).reasons,
    [FlagReason.faceNotVerified],
    'different model sizes are not compared',
  );
});

test('afterCheckOut: flags stick and a flagged check-out needs a new review', () => {
  assert.deepEqual(afterCheckOut({ flagged: false, reviewed: false }, []), { flagged: false, reviewed: false });
  assert.deepEqual(afterCheckOut({ flagged: true, reviewed: true }, []), { flagged: true, reviewed: true });
  assert.deepEqual(afterCheckOut({ flagged: true, reviewed: true }, ['x']), { flagged: true, reviewed: false });
  assert.deepEqual(afterCheckOut({ flagged: false, reviewed: false }, ['x']), { flagged: true, reviewed: false });
});

test('signed file links verify, and reject tampering, expiry and traversal', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'sa-files-'));
  const files = createFileStore({ uploadDir: dir, jwtSecret: 'x'.repeat(32), publicUrl: 'https://a.test' });
  const url = new URL(files.url('selfies/u1/a.jpg', null));
  assert.equal(url.origin, 'https://a.test');
  const exp = url.searchParams.get('exp');
  const sig = url.searchParams.get('sig');
  assert.equal(files.verify('selfies/u1/a.jpg', exp, sig), path.join(dir, 'selfies', 'u1', 'a.jpg'));
  assert.equal(files.verify('selfies/u2/a.jpg', exp, sig), null);
  assert.equal(files.verify('selfies/u1/a.jpg', String(Number(exp) + 1), sig), null);
  assert.equal(files.verify('selfies/u1/a.jpg', '1', sig), null);
  assert.equal(files.url(null, null), null);
  await assert.rejects(files.saveJpeg('../escape.jpg', Buffer.from([0xff, 0xd8, 0xff])));
});

test('isJpeg checks the magic bytes', () => {
  assert.ok(isJpeg(Buffer.from([0xff, 0xd8, 0xff, 0xe0])));
  assert.ok(!isJpeg(Buffer.from('GIF89a')));
  assert.ok(!isJpeg(undefined));
});

test('extractCoordsFromUrl prefers !3d/!4d pin over @lat,lng and decodes place', () => {
  const full =
    'https://www.google.co.in/maps/place/R.S.+Puram,+Coimbatore,+Tamil+Nadu/@11.0082014,76.9464056,16z/data=!3m1!4b1!4m6!3m5!1s0x3ba8591c7f4e7ba5:0x55632b2830cb9f8a!8m2!3d11.0101698!4d76.9504373!16s%2Fg%2F12cq1_sk_';
  assert.deepEqual(extractCoordsFromUrl(full), { lat: 11.0101698, lng: 76.9504373 });
  assert.deepEqual(extractPlaceFromUrl(full), {
    placeName: 'R.S. Puram',
    address: 'R.S. Puram, Coimbatore, Tamil Nadu',
  });
  assert.deepEqual(extractCoordsFromUrl('https://maps.google.com/?q=12.9716,77.5946'), {
    lat: 12.9716,
    lng: 77.5946,
  });
  assert.deepEqual(extractCoordsFromUrl('11.01017, 76.95044'), {
    lat: 11.01017,
    lng: 76.95044,
  });
});

test('isAllowedMapHost blocks SSRF targets and permits Google Maps hosts', () => {
  assert.ok(isAllowedMapHost('maps.app.goo.gl'));
  assert.ok(isAllowedMapHost('www.google.co.in'));
  assert.ok(isAllowedMapHost('maps.google.com'));
  assert.ok(!isAllowedMapHost('localhost'));
  assert.ok(!isAllowedMapHost('127.0.0.1'));
  assert.ok(!isAllowedMapHost('evil.example.com'));
  assert.ok(!isAllowedMapHost('google.com.evil.test'));
});

test('resolveGoogleMapsUrl expands mocked short link and share text', async () => {
  const target =
    'https://www.google.co.in/maps/place/R.S.+Puram,+Coimbatore,+Tamil+Nadu/@11.0082014,76.9464056,16z/data=!8m2!3d11.0101698!4d76.9504373';
  const mockFetch = async () => ({
    status: 302,
    headers: { get: (h) => (h.toLowerCase() === 'location' ? target : null) },
  });
  const res = await resolveGoogleMapsUrl('Check this place\nhttps://maps.app.goo.gl/Hx4pXKB8JRPcBVN77', {
    fetchImpl: mockFetch,
  });
  assert.equal(res.lat, 11.0101698);
  assert.equal(res.lng, 76.9504373);
  assert.equal(res.placeName, 'R.S. Puram');
  assert.equal(res.address, 'R.S. Puram, Coimbatore, Tamil Nadu');

  await assert.rejects(() => resolveGoogleMapsUrl('http://127.0.0.1:8080/api/health', { fetchImpl: mockFetch }));
});

test('isAllowedOrigin permits localhost, exact origins, and safe subdomain wildcards', () => {
  const origins = ['https://*.vercel.app', 'https://attendance.mycompany.com'];
  assert.ok(isAllowedOrigin(undefined, origins));
  assert.ok(isAllowedOrigin('http://localhost:5173', origins));
  assert.ok(isAllowedOrigin('http://127.0.0.1:5174', origins));
  assert.ok(isAllowedOrigin('https://smart-attendance-emp.vercel.app', origins));
  assert.ok(isAllowedOrigin('https://attendance.mycompany.com', origins));
  assert.ok(!isAllowedOrigin('https://evil.vercel.app.attacker.com', origins));
  assert.ok(!isAllowedOrigin('http://smart-attendance-emp.vercel.app', origins));
  assert.ok(!isAllowedOrigin('https://other.example.com', origins));
});

test('loadConfig parses DATABASE_URL, SSL, Cloudinary, and bootstrapAdmin', () => {
  const cfg = loadConfig({
    JWT_SECRET: 's'.repeat(40),
    DATABASE_URL: 'mysql://u%3A1:p%40ss@gateway01.ap-southeast-1.prod.aws.tidbcloud.com:4000/smart_attendance?ssl-mode=REQUIRED',
    DB_SSL_REJECT_UNAUTHORIZED: 'false',
    CLOUDINARY_CLOUD_NAME: 'demo-cloud',
    CLOUDINARY_API_KEY: '12345',
    CLOUDINARY_API_SECRET: 'secret-key',
    ADMIN_EMAIL: 'ADMIN@Example.com',
    ADMIN_PASSWORD: 'StrongPassword123',
    ADMIN_NAME: 'Owner',
  });
  assert.equal(cfg.db.host, 'gateway01.ap-southeast-1.prod.aws.tidbcloud.com');
  assert.equal(cfg.db.port, 4000);
  assert.equal(cfg.db.user, 'u:1');
  assert.equal(cfg.db.password, 'p@ss');
  assert.equal(cfg.db.database, 'smart_attendance');
  assert.deepEqual(cfg.db.ssl, { rejectUnauthorized: false });
  assert.deepEqual(cfg.cloudinary, {
    cloudName: 'demo-cloud',
    apiKey: '12345',
    apiSecret: 'secret-key',
    folder: 'smart_attendance',
  });
  assert.deepEqual(cfg.bootstrapAdmin, {
    email: 'admin@example.com',
    password: 'StrongPassword123',
    name: 'Owner',
  });
});

test('createFileStore supports Cloudinary upload, passthrough URL, traversal guard, and destroy', async () => {
  const calls = [];
  const mockFetch = async (url, init) => {
    calls.push({ url, body: init.body });
    if (url.endsWith('/image/upload')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          secure_url: 'https://res.cloudinary.com/demo/image/upload/v99/smart_attendance/selfies/u1/pic.jpg',
        }),
      };
    }
    return { ok: true, status: 200, json: async () => ({ result: 'ok' }) };
  };

  const files = createFileStore({
    uploadDir: os.tmpdir(),
    jwtSecret: 'x'.repeat(32),
    publicUrl: '',
    cloudinary: {
      cloudName: 'demo',
      apiKey: 'key1',
      apiSecret: 'sec1',
      folder: 'smart_attendance',
    },
    fetchImpl: mockFetch,
  });

  assert.equal(files.mode, 'cloudinary');
  await assert.rejects(() => files.saveJpeg('../evil.jpg', Buffer.from([0xff, 0xd8, 0xff])));

  const stored = await files.saveJpeg('selfies/u1/pic.jpg', Buffer.from([0xff, 0xd8, 0xff, 0xe0]));
  assert.equal(stored, 'https://res.cloudinary.com/demo/image/upload/v99/smart_attendance/selfies/u1/pic.jpg');
  assert.equal(files.url(stored, null), stored);
  assert.equal(calls[0].url, 'https://api.cloudinary.com/v1_1/demo/image/upload');
  assert.equal(calls[0].body.get('public_id'), 'smart_attendance/selfies/u1/pic');
  assert.equal(calls[0].body.get('api_key'), 'key1');
  assert.match(calls[0].body.get('signature'), /^[0-9a-f]{40}$/);

  await files.remove(stored);
  assert.equal(calls[1].url, 'https://api.cloudinary.com/v1_1/demo/image/destroy');
  assert.equal(calls[1].body.get('public_id'), 'smart_attendance/selfies/u1/pic');
  assert.match(calls[1].body.get('signature'), /^[0-9a-f]{40}$/);
});
