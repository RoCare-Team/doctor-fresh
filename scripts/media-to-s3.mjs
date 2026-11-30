/**
 * Copy every uploaded file from Vercel Blob into the S3 bucket.
 *
 *   node scripts/media-to-s3.mjs --dry-run     # list what would be copied
 *   node scripts/media-to-s3.mjs               # copy what is missing
 *   node scripts/media-to-s3.mjs --force       # copy everything again
 *
 * Each file keeps its exact key, so
 *
 *   https://<store>.public.blob.vercel-storage.com/uploads/blog_image/blog_7-ab12.webp
 *   https://<bucket>.s3.<region>.amazonaws.com/uploads/blog_image/blog_7-ab12.webp
 *
 * differ only in the host. That matters twice over: lib/sql/media.js finds a
 * product's photos by matching those names, and scripts/rewrite-media-urls.mjs
 * can then fix the stored HTML by swapping one host for another rather than
 * mapping 284 addresses one at a time.
 *
 * Reads .env.local the same way scripts/admin-user.js does. Safe to re-run:
 * without --force it skips any file already in the bucket at the same size.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { list } from '@vercel/blob';
import {
  S3Client, PutObjectCommand, HeadObjectCommand,
} from '@aws-sdk/client-s3';

const here = path.dirname(fileURLToPath(import.meta.url));
const envFile = path.join(here, '..', '.env.local');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const DRY = process.argv.includes('--dry-run');
const FORCE = process.argv.includes('--force');

// Either naming works, matching lib/blob.js: the S3_* names this project
// documents, or the AWS_* names the CLI and SDK use.
const pick = (...names) => names.map((n) => process.env[n]).find(Boolean) || '';

const BLOB_READ_WRITE_TOKEN = pick('BLOB_READ_WRITE_TOKEN');
const S3_BUCKET = pick('S3_BUCKET', 'AWS_BUCKET_NAME');
const S3_REGION = pick('S3_REGION', 'AWS_REGION') || 'ap-south-1';
const KEY_ID = pick('S3_ACCESS_KEY_ID', 'AWS_ACCESS_KEY_ID');
const SECRET = pick('S3_SECRET_ACCESS_KEY', 'AWS_SECRET_ACCESS_KEY');

const missing = Object.entries({
  'BLOB_READ_WRITE_TOKEN': BLOB_READ_WRITE_TOKEN,
  'S3_BUCKET or AWS_BUCKET_NAME': S3_BUCKET,
  'S3_ACCESS_KEY_ID or AWS_ACCESS_KEY_ID': KEY_ID,
  'S3_SECRET_ACCESS_KEY or AWS_SECRET_ACCESS_KEY': SECRET,
}).filter(([, v]) => !v).map(([k]) => k);
if (missing.length) {
  console.error(`Missing from .env.local: ${missing.join(', ')}`);
  process.exit(1);
}

const s3 = new S3Client({
  region: S3_REGION,
  credentials: { accessKeyId: KEY_ID, secretAccessKey: SECRET },
});

const CACHE_CONTROL = 'public, max-age=31536000, immutable';
const CONCURRENCY = 8;

/** Every blob under uploads/, following the pages of the listing. */
async function everyBlob() {
  const out = [];
  let cursor;
  do {
    // eslint-disable-next-line no-await-in-loop
    const page = await list({
      prefix: 'uploads/', cursor, limit: 1000, token: BLOB_READ_WRITE_TOKEN,
    });
    out.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return out;
}

/** The size of this key in the bucket, or null when it is not there. */
async function sizeInBucket(key) {
  try {
    const head = await s3.send(new HeadObjectCommand({ Bucket: S3_BUCKET, Key: key }));
    return head.ContentLength;
  } catch (err) {
    if (err?.$metadata?.httpStatusCode === 404 || err?.name === 'NotFound') return null;
    throw err;
  }
}

async function copyOne(blob) {
  const key = blob.pathname;

  if (!FORCE) {
    const already = await sizeInBucket(key);
    if (already === blob.size) return 'skipped';
  }
  if (DRY) return 'would copy';

  const res = await fetch(blob.url);
  if (!res.ok) throw new Error(`download failed (${res.status})`);
  const body = Buffer.from(await res.arrayBuffer());

  if (body.length !== blob.size) {
    throw new Error(`size mismatch: listing says ${blob.size}, download gave ${body.length}`);
  }

  await s3.send(new PutObjectCommand({
    Bucket: S3_BUCKET,
    Key: key,
    Body: body,
    // What Blob served it as; the extension alone would mislabel a few files.
    ContentType: res.headers.get('content-type') || 'application/octet-stream',
    CacheControl: CACHE_CONTROL,
  }));
  return 'copied';
}

/** Runs the jobs a few at a time, rather than opening 284 sockets at once. */
async function inBatches(items, worker) {
  const results = [];
  for (let i = 0; i < items.length; i += CONCURRENCY) {
    // eslint-disable-next-line no-await-in-loop
    results.push(...await Promise.all(items.slice(i, i + CONCURRENCY).map(worker)));
  }
  return results;
}

const blobs = await everyBlob();
const bytes = blobs.reduce((sum, b) => sum + b.size, 0);
console.log(`${blobs.length} files, ${(bytes / 1048576).toFixed(1)} MB`);
console.log(`into s3://${S3_BUCKET} (${S3_REGION})${DRY ? '  [dry run]' : ''}\n`);

const tally = { copied: 0, skipped: 0, 'would copy': 0, failed: 0 };
const failures = [];

const outcomes = await inBatches(blobs, async (blob) => {
  try {
    const result = await copyOne(blob);
    process.stdout.write(result === 'skipped' ? '.' : '+');
    return result;
  } catch (err) {
    process.stdout.write('!');
    failures.push(`${blob.pathname}: ${err.message}`);
    return 'failed';
  }
});
for (const o of outcomes) tally[o] += 1;

console.log('\n');
for (const [name, n] of Object.entries(tally)) if (n) console.log(`${name}: ${n}`);

if (failures.length) {
  console.log('\nfailed:');
  for (const f of failures) console.log(`  ${f}`);
  process.exit(1);
}

if (!DRY && blobs.length) {
  const host = new URL(blobs[0].url).host;
  console.log(`\nOld host: ${host}`);
  console.log('Next: node scripts/rewrite-media-urls.mjs --dry-run');
}
