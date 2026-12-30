import crypto from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';

import { loadConfig } from './config.js';

const sqlDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'sql');

/** Applies every sql/NNN_*.sql file that has not been applied yet, in order. */
export async function migrate(db, log = console.log) {
  const conn = await mysql.createConnection({ ...db, multipleStatements: true, timezone: 'Z' });
  try {
    await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name VARCHAR(255) NOT NULL PRIMARY KEY,
      applied_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
    )`);
    const [rows] = await conn.query('SELECT name FROM schema_migrations');
    const applied = new Set(rows.map((r) => r.name));
    const files = (await readdir(sqlDir)).filter((f) => f.endsWith('.sql')).sort();
    for (const file of files) {
      if (applied.has(file)) continue;
      log(`Applying ${file}`);
      await conn.query(await readFile(path.join(sqlDir, file), 'utf8'));
      await conn.query('INSERT INTO schema_migrations (name) VALUES (?)', [file]);
    }
  } finally {
    await conn.end();
  }
}

/** Idempotently creates the first admin account from env vars on a fresh DB. */
export async function bootstrapAdmin(db, admin, log = console.log) {
  if (!admin?.email || !admin?.password) return false;
  if (admin.password.length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters long.');
  }
  const conn = await mysql.createConnection({ ...db, timezone: 'Z' });
  try {
    const [rows] = await conn.query('SELECT id FROM users WHERE email = ?', [admin.email]);
    if (rows[0]) return false;
    const hash = await bcrypt.hash(admin.password, 12);
    await conn.query(
      `INSERT INTO users (id, name, email, password_hash, role, active)
       VALUES (?, ?, ?, ?, 'admin', TRUE)`,
      [crypto.randomUUID(), admin.name || 'Admin', admin.email, hash],
    );
    log(`Bootstrapped admin account: ${admin.email}`);
    return true;
  } finally {
    await conn.end();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const config = loadConfig();
  await migrate(config.db);
  await bootstrapAdmin(config.db, config.bootstrapAdmin);
  console.log('Database is up to date');
}
