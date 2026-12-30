function decodeSslCa(raw) {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (trimmed.includes('BEGIN CERTIFICATE')) {
    return trimmed.replace(/\\n/g, '\n');
  }
  return Buffer.from(trimmed, 'base64').toString('utf8');
}

function buildSslConfig(host, env, urlParams) {
  const sslMode = (urlParams?.get('ssl-mode') || urlParams?.get('sslmode') || '').toUpperCase();
  const urlSsl = (urlParams?.get('ssl') || '').toLowerCase();
  const isManagedCloud =
    /\.(tidbcloud\.com|aivencloud\.com|psdb\.cloud)$/i.test(host || '');
  const explicitlyDisabled = env.DB_SSL === 'false' || sslMode === 'DISABLED' || urlSsl === 'false';
  const enabled =
    !explicitlyDisabled &&
    (env.DB_SSL === 'true' ||
      Boolean(env.DB_SSL_CA) ||
      ['REQUIRED', 'VERIFY_CA', 'VERIFY_IDENTITY'].includes(sslMode) ||
      urlSsl === 'true' ||
      urlSsl === '1' ||
      isManagedCloud);

  if (!enabled) return undefined;

  const ca = decodeSslCa(env.DB_SSL_CA);
  const rejectUnauthorized = env.DB_SSL_REJECT_UNAUTHORIZED !== 'false';
  return ca ? { ca, rejectUnauthorized } : { rejectUnauthorized };
}

function parseDbConfig(env) {
  const rawUrl = (env.DATABASE_URL || env.MYSQL_URL || '').trim();
  let host = env.DB_HOST || '127.0.0.1';
  let port = Number(env.DB_PORT) || 3306;
  let user = env.DB_USER || 'attendance';
  let password = env.DB_PASSWORD || '';
  let database = env.DB_NAME || 'smart_attendance';
  let urlParams = null;

  if (rawUrl) {
    const parsed = new URL(rawUrl);
    host = parsed.hostname;
    port = Number(parsed.port) || 3306;
    user = decodeURIComponent(parsed.username || '');
    password = decodeURIComponent(parsed.password || '');
    database = decodeURIComponent((parsed.pathname || '').replace(/^\/+/, '')) || database;
    urlParams = parsed.searchParams;
  }

  const ssl = buildSslConfig(host, env, urlParams);
  return ssl ? { host, port, user, password, database, ssl } : { host, port, user, password, database };
}

/** Reads settings from environment variables (see .env.example). */
export function loadConfig(env = process.env) {
  const jwtSecret = env.JWT_SECRET;
  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be set to a random string of 32+ characters');
  }
  const timezone = env.APP_TIMEZONE || 'UTC';
  // Throws RangeError for an unknown zone, so typos fail at start-up.
  new Intl.DateTimeFormat('en-CA', { timeZone: timezone });

  const cloudName = (env.CLOUDINARY_CLOUD_NAME || '').trim();
  const apiKey = (env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (env.CLOUDINARY_API_SECRET || '').trim();
  const cloudinary =
    cloudName && apiKey && apiSecret
      ? {
          cloudName,
          apiKey,
          apiSecret,
          folder: (env.CLOUDINARY_FOLDER || 'smart_attendance').trim().replace(/^\/+|\/+$/g, ''),
        }
      : null;

  const adminEmail = (env.ADMIN_EMAIL || '').trim().toLowerCase();
  const adminPassword = env.ADMIN_PASSWORD || '';
  const bootstrapAdmin =
    adminEmail && adminPassword
      ? {
          email: adminEmail,
          password: adminPassword,
          name: (env.ADMIN_NAME || 'Admin').trim() || 'Admin',
        }
      : null;

  return {
    port: Number(env.PORT) || 8080,
    db: parseDbConfig(env),
    jwtSecret,
    tokenTtl: env.TOKEN_TTL || '30d',
    uploadDir: env.UPLOAD_DIR || './uploads',
    // Public origin used in local photo links, e.g. https://api.example.com.
    // Derived from the request when empty.
    publicUrl: (env.PUBLIC_URL || '').replace(/\/+$/, ''),
    corsOrigins: (env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
    // Time zone that decides which calendar day a punch belongs to.
    timezone,
    faceMatchThreshold: Number(env.FACE_MATCH_THRESHOLD) || 0.55,
    maxGpsAccuracyMeters: Number(env.MAX_GPS_ACCURACY_METERS) || 50,
    cloudinary,
    bootstrapAdmin,
  };
}
