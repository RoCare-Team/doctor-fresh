/**
 * Point every stored Vercel Blob address at the S3 bucket instead.
 *
 *   node scripts/rewrite-media-urls.mjs            # report only (default)
 *   node scripts/rewrite-media-urls.mjs --apply    # actually rewrite
 *
 * Most pictures need nothing here: the database records only how many photos
 * a product has, and lib/sql/media.js finds them by listing the bucket. But
 * three paths do store a full address - editor images inside rich HTML,
 * career resumes, and WhatsApp campaign media - and those break the moment
 * Vercel Blob goes away.
 *
 * Rather than trusting a hand-written list of columns, this asks the database
 * which columns hold text, looks in each for the old host, and rewrites only
 * those. A column nobody remembered is found the same as the obvious ones.
 *
 * Run scripts/media-to-s3.mjs first. It copies each file under its existing
 * key, so this is a host swap and every path stays as it was.
 *
 * Writing is off unless you pass --apply, because a REPLACE across unknown
 * columns is not something to do by accident.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const here = path.dirname(fileURLToPath(import.meta.url));
const envFile = path.join(here, '..', '.env.local');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const APPLY = process.argv.includes('--apply');

const {
  DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME,
} = process.env;

// Either naming works, matching lib/blob.js.
const pick = (...names) => names.map((n) => process.env[n]).find(Boolean) || '';
const S3_PUBLIC_BASE_URL = pick('S3_PUBLIC_BASE_URL', 'AWS_PUBLIC_BASE_URL');
const S3_BUCKET = pick('S3_BUCKET', 'AWS_BUCKET_NAME');
const S3_REGION = pick('S3_REGION', 'AWS_REGION') || 'ap-south-1';

if (!DB_HOST || !DB_USER || !DB_NAME) {
  console.error('Missing DB_HOST / DB_USER / DB_NAME. Fill .env.local first.');
  process.exit(1);
}
if (!S3_PUBLIC_BASE_URL && !S3_BUCKET) {
  console.error('No bucket configured - there is nowhere to point the URLs at.');
  process.exit(1);
}

const NEW_BASE = (S3_PUBLIC_BASE_URL
  ? S3_PUBLIC_BASE_URL.replace(/\/+$/, '')
  : `https://${S3_BUCKET}.s3.${S3_REGION}.amazonaws.com`);

// Every Vercel Blob store answers on its own subdomain of this.
const MARKER = '.public.blob.vercel-storage.com';

const db = await mysql.createConnection({
  host: DB_HOST,
  port: Number(DB_PORT) || 3306,
  user: DB_USER,
  password: DB_PASSWORD,
  database: DB_NAME,
  ...(process.env.DB_SSL === 'true' ? { ssl: { rejectUnauthorized: false } } : {}),
});

const [columns] = await db.query(
  `SELECT TABLE_NAME, COLUMN_NAME
     FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = ?
      AND DATA_TYPE IN ('char','varchar','tinytext','text','mediumtext','longtext')
    ORDER BY TABLE_NAME, COLUMN_NAME`,
  [DB_NAME],
);

console.log(`Scanning ${columns.length} text columns in ${DB_NAME} for ${MARKER}\n`);

const hits = [];
for (const { TABLE_NAME: table, COLUMN_NAME: column } of columns) {
  const ref = `\`${table}\`.\`${column}\``;
  try {
    // eslint-disable-next-line no-await-in-loop
    const [[row]] = await db.query(
      `SELECT COUNT(*) AS n FROM \`${table}\` WHERE \`${column}\` LIKE ?`,
      [`%${MARKER}%`],
    );
    if (row.n > 0) {
      hits.push({ table, column, rows: row.n });
      console.log(`  ${String(row.n).padStart(6)} rows  ${ref}`);
    }
  } catch (err) {
    console.log(`  (skipped ${ref}: ${err.message})`);
  }
}

if (!hits.length) {
  console.log('Nothing stores a Vercel Blob address. No rewrite needed.');
  await db.end();
  process.exit(0);
}

// The host itself, taken from the data rather than assumed, so a second store
// or a renamed one is still handled correctly.
const origins = new Set();
for (const { table, column } of hits) {
  // eslint-disable-next-line no-await-in-loop
  const [rows] = await db.query(
    `SELECT \`${column}\` AS v FROM \`${table}\` WHERE \`${column}\` LIKE ? LIMIT 50`,
    [`%${MARKER}%`],
  );
  for (const { v } of rows) {
    for (const m of String(v).matchAll(/https?:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com/gi)) {
      origins.add(m[0]);
    }
  }
}

console.log(`\nRewriting ${[...origins].join(', ')}`);
console.log(`        to ${NEW_BASE}`);

if (!APPLY) {
  console.log('\nReport only. Re-run with --apply to write these changes.');
  await db.end();
  process.exit(0);
}

let changed = 0;
for (const { table, column } of hits) {
  for (const origin of origins) {
    // eslint-disable-next-line no-await-in-loop
    const [res] = await db.query(
      `UPDATE \`${table}\` SET \`${column}\` = REPLACE(\`${column}\`, ?, ?) WHERE \`${column}\` LIKE ?`,
      [origin, NEW_BASE, `%${origin}%`],
    );
    if (res.affectedRows) {
      changed += res.affectedRows;
      console.log(`  ${String(res.affectedRows).padStart(6)} rows  \`${table}\`.\`${column}\``);
    }
  }
}

console.log(`\nRewrote ${changed} rows.`);
console.log('Clear the site cache (or restart the app) so pages re-render with the new addresses.');
await db.end();
