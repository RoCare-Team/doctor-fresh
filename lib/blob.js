// Uploaded files in Amazon S3.
//
// Every admin upload (product photos, blog covers, editor images, videos,
// resumes) is stored in one bucket, under the same folder and file names the
// site has always used:
//
//   uploads/product_image/product_<id>_<n>-<random>.webp
//   uploads/blog_image/blog_<id>-<random>.webp
//   uploads/editor/<time>-<random>.<ext>
//
// Those names are load-bearing. The database records only how many pictures a
// product has, never their addresses, so lib/sql/media.js finds them by
// listing the bucket and matching the patterns below. Change the naming and
// the catalogue loses its photos.
//
// The random suffix gives every upload a new address, so a replaced photo is
// never served stale from a cache. Photos that came with the site (the files
// in public/uploads) keep working; once a product's photos are changed in the
// admin, its set lives in S3 and S3 wins.
//
// This was Vercel Blob until the site left Vercel. The exported names still
// say "blob" so the twelve call sites did not have to change in the same step
// as the storage behind them; they mean "a stored file", not Vercel.

import crypto from 'node:crypto';
import {
  S3Client,
  PutObjectCommand,
  CopyObjectCommand,
  DeleteObjectsCommand,
  ListObjectsV2Command,
} from '@aws-sdk/client-s3';

/**
 * Either naming works: the S3_* names this project documents, or the AWS_*
 * names the CLI and the SDK use. The server was already set up with the AWS_*
 * ones, and making both work costs less than renaming them everywhere.
 */
const env = (...names) => names.map((n) => process.env[n]?.trim()).find(Boolean) || '';

const BUCKET = env('S3_BUCKET', 'AWS_BUCKET_NAME');
const REGION = env('S3_REGION', 'AWS_REGION') || 'ap-south-1';
const accessKeyId = () => env('S3_ACCESS_KEY_ID', 'AWS_ACCESS_KEY_ID');
const secretAccessKey = () => env('S3_SECRET_ACCESS_KEY', 'AWS_SECRET_ACCESS_KEY');

/**
 * Where the public reads these files: CloudFront or a custom domain when
 * S3_PUBLIC_BASE_URL is set, otherwise the bucket's own endpoint. Never with
 * a trailing slash, because every caller joins it with a key.
 */
export const publicBase = () => {
  const custom = env('S3_PUBLIC_BASE_URL', 'AWS_PUBLIC_BASE_URL');
  return custom ? custom.replace(/\/+$/, '') : `https://${BUCKET}.s3.${REGION}.amazonaws.com`;
};

export const publicUrl = (key) => `${publicBase()}/${key.split('/').map(encodeURIComponent).join('/')}`;

/** The key a stored URL points at, or '' when the URL is not ours. */
export function keyFromUrl(url) {
  const text = String(url || '');
  const base = publicBase();
  if (!text.startsWith(`${base}/`)) return '';
  return decodeURIComponent(text.slice(base.length + 1).split('?')[0]);
}

export const blobEnabled = () => Boolean(BUCKET && accessKeyId() && secretAccessKey());

let client;
export function s3() {
  client ??= new S3Client({
    region: REGION,
    ...(env('S3_ENDPOINT') ? { endpoint: env('S3_ENDPOINT'), forcePathStyle: true } : {}),
    credentials: {
      accessKeyId: accessKeyId(),
      secretAccessKey: secretAccessKey(),
    },
  });
  return client;
}

export const bucket = () => BUCKET;

/** photo.webp becomes photo-k3f9za.webp, matching the patterns below. */
export function withRandomSuffix(pathname) {
  const token = crypto.randomBytes(8).toString('base64url').replace(/[^A-Za-z0-9]/g, '').slice(0, 10);
  const dot = pathname.lastIndexOf('.');
  return dot > pathname.lastIndexOf('/')
    ? `${pathname.slice(0, dot)}-${token}${pathname.slice(dot)}`
    : `${pathname}-${token}`;
}

const store = globalThis;
const TTL = 60_000;

export const PRODUCT_FILE = /^product_(\d+)_(\d+)(?:-[A-Za-z0-9]+)?\.[a-z0-9]+$/i;
export const BLOG_FILE = /^blog_(\d+)(?:-[A-Za-z0-9]+)?\.[a-z0-9]+$/i;
const baseName = (pathname) => pathname.split('/').pop();

/**
 * Every object under a prefix, following the pages of the listing. Shaped
 * like the Vercel Blob listing this replaced, so the readers below and
 * lib/sql/media.js did not have to change.
 */
export async function listAll(prefix) {
  if (!blobEnabled()) return [];
  const out = [];
  let ContinuationToken;
  do {
    // eslint-disable-next-line no-await-in-loop
    const page = await s3().send(new ListObjectsV2Command({
      Bucket: BUCKET, Prefix: prefix, MaxKeys: 1000, ContinuationToken,
    }));
    for (const o of page.Contents || []) {
      out.push({
        pathname: o.Key,
        url: publicUrl(o.Key),
        size: o.Size,
        uploadedAt: o.LastModified,
      });
    }
    ContinuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (ContinuationToken);
  return out;
}

function buildIndex(blobs) {
  const product = new Map();
  const blog = new Map();
  for (const b of blobs) {
    const name = baseName(b.pathname);
    let m = name.match(PRODUCT_FILE);
    if (b.pathname.startsWith('uploads/product_image/') && m) {
      const id = Number(m[1]);
      if (!product.has(id)) product.set(id, []);
      product.get(id).push({
        n: Number(m[2]), url: b.url, name, at: new Date(b.uploadedAt).getTime(),
      });
      continue;
    }
    m = name.match(BLOG_FILE);
    if (b.pathname.startsWith('uploads/blog_image/') && m) {
      const id = Number(m[1]);
      const at = new Date(b.uploadedAt).getTime();
      // Only the newest cover counts, should an old one ever be left behind.
      if (!blog.has(id) || blog.get(id).at < at) blog.set(id, { url: b.url, name, at });
    }
  }
  for (const listForId of product.values()) listForId.sort((a, b) => a.n - b.n || b.at - a.at);
  return { product, blog };
}

/**
 * Loads (or refreshes) the listing that productImages() and blogImage() read
 * synchronously. Awaited by the data loaders before they map rows, so pages
 * render with the uploaded photos. A no-op without a bucket.
 */
export async function warmMedia({ force = false } = {}) {
  if (!blobEnabled()) return;
  const hit = store.__dfBlobIndex;
  if (!force && hit && Date.now() - hit.at < TTL) return;
  if (store.__dfBlobLoading && !force) { await store.__dfBlobLoading; return; }

  store.__dfBlobLoading = (async () => {
    try {
      const blobs = await listAll('uploads/');
      store.__dfBlobIndex = { at: Date.now(), ...buildIndex(blobs) };
    } catch (err) {
      console.error('[s3] listing failed:', err.message);
      // Keep serving the last good listing rather than dropping every upload.
      if (hit) store.__dfBlobIndex = { ...hit, at: Date.now() - TTL + 10_000 };
    } finally {
      store.__dfBlobLoading = null;
    }
  })();
  await store.__dfBlobLoading;
}

/** The loaded listing, read synchronously by lib/sql/media.js. */
export const blobIndex = () => store.__dfBlobIndex || null;

export function forgetBlobIndex() {
  if (store.__dfBlobIndex) store.__dfBlobIndex.at = 0;
}

/**
 * Buckets created since April 2023 have ACLs disabled, so these files are
 * readable because the bucket policy says so, not because each object asks to
 * be. Nothing here sets an ACL: doing so makes S3 reject the upload outright.
 */
export async function putPublic(pathname, body, contentType) {
  const key = withRandomSuffix(pathname);
  await s3().send(new PutObjectCommand({
    Bucket: BUCKET,
    Key: key,
    Body: body,
    ContentType: contentType,
    // Each upload has its own address, so it can be cached for a year.
    CacheControl: 'public, max-age=31536000, immutable',
  }));
  return { url: publicUrl(key), pathname: key };
}

export async function copyPublic(fromUrl, pathname) {
  const from = keyFromUrl(fromUrl);
  if (!from) throw new Error(`Cannot copy a file from outside the bucket: ${fromUrl}`);
  const key = withRandomSuffix(pathname);
  await s3().send(new CopyObjectCommand({
    Bucket: BUCKET,
    Key: key,
    CopySource: `${BUCKET}/${from}`,
    MetadataDirective: 'COPY',
  }));
  return { url: publicUrl(key), pathname: key };
}

/** Every stored cover picture for one post (normally one). */
export async function blogCoverUrls(id) {
  if (!blobEnabled()) return [];
  const blobs = await listAll(`uploads/blog_image/blog_${id}`);
  return blobs
    .filter((b) => {
      const m = b.pathname.split('/').pop().match(BLOG_FILE);
      return m && Number(m[1]) === Number(id);
    })
    .map((b) => b.url);
}

export async function removeBlobs(urls) {
  const keys = [].concat(urls).filter(Boolean).map(keyFromUrl).filter(Boolean);
  if (!keys.length) return;
  // DeleteObjects takes a thousand keys at a time.
  for (let i = 0; i < keys.length; i += 1000) {
    // eslint-disable-next-line no-await-in-loop
    await s3().send(new DeleteObjectsCommand({
      Bucket: BUCKET,
      Delete: { Objects: keys.slice(i, i + 1000).map((Key) => ({ Key })), Quiet: true },
    }));
  }
}

/** This product's photos in the bucket, freshly listed (not from the cache). */
export async function productBlobs(id) {
  const blobs = await listAll(`uploads/product_image/product_${id}_`);
  return blobs
    .map((b) => {
      const name = baseName(b.pathname);
      const m = name.match(PRODUCT_FILE);
      return m && Number(m[1]) === Number(id)
        ? {
          n: Number(m[2]), url: b.url, name, size: b.size, at: new Date(b.uploadedAt).getTime(),
        }
        : null;
    })
    .filter(Boolean)
    .sort((a, b) => a.n - b.n || b.at - a.at);
}

/**
 * Turns a failed upload into a message an admin can act on, instead of a
 * bare 500.
 */
export function uploadFailure(err) {
  const code = err?.code || err?.name || '';
  const message = String(err?.message || err || '');
  console.error('[upload] failed:', code, message);
  const both = `${code} ${message}`;

  let error;
  if (['EROFS', 'EACCES', 'EPERM', 'ENOENT'].includes(code) && !blobEnabled()) {
    error = 'This server cannot save files to its own folder, and no S3 bucket is configured. '
      + 'Add S3_BUCKET, S3_REGION, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY, then restart.';
  } else if (/NoSuchBucket/i.test(both)) {
    error = `No such bucket: ${BUCKET}. Check S3_BUCKET and S3_REGION.`;
  } else if (/AccessControlListNotSupported/i.test(both)) {
    error = 'The bucket does not allow per-file permissions. Make the files public with a bucket policy instead.';
  } else if (/AccessDenied|InvalidAccessKeyId|SignatureDoesNotMatch/i.test(both)) {
    error = `S3 refused the credentials (${code || message}). Check the access key and the policy attached to it.`;
  } else {
    error = `Upload failed: ${message || code || 'unknown error'}`;
  }
  return Response.json({ ok: false, error, storage: blobEnabled() ? 's3' : 'local' }, { status: 500 });
}

/** Wraps a route handler so any thrown error comes back as uploadFailure(). */
export const withUploadErrors = (handler) => async (request) => {
  try {
    return await handler(request);
  } catch (err) {
    return uploadFailure(err);
  }
};
