// Uploads that go straight from the admin's browser to S3.
//
// A video can be hundreds of megabytes. Sending it through this app would
// stream it twice - once into the Node process, once back out to S3 - on a
// host whose process and memory limits are already tight. So this route only
// hands the browser a short-lived permission for one file, after checking who
// is asking, and the file itself travels directly to the bucket.
//
//   GET  -> { blob: true|false }   whether direct uploads are available here
//   POST -> { uploadUrl, url }     a presigned PUT, and where the file lands
//
// The name "blob-upload" is kept so that existing admin pages, which post to
// this path, did not have to change when the storage moved off Vercel Blob.

import { PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { requireAdmin, fail } from '@/lib/admin/guard';
import {
  blobEnabled, bucket, publicUrl, s3, withRandomSuffix,
} from '@/lib/blob';

export const dynamic = 'force-dynamic';

// Anyone who may edit a section with rich content may upload into it.
const EDITORS = ['products', 'categories', 'blogs', 'service_pages', 'settings', 'home', 'content'];

const LIMITS = {
  video: { types: ['video/mp4', 'video/webm', 'video/ogg', 'video/quicktime'], max: 200 * 1024 * 1024 },
  // Pictures arrive already converted to WebP by the admin (uploadMedia);
  // the others are only a fallback for a browser that cannot convert.
  image: { types: ['image/webp', 'image/jpeg', 'image/png', 'image/gif', 'image/avif', 'image/svg+xml'], max: 20 * 1024 * 1024 },
};

// Matches what putPublic() sets, so a direct upload is cached like any other.
const CACHE_CONTROL = 'public, max-age=31536000, immutable';

// Long enough for a 200 MB video on a slow uplink.
const EXPIRES = 60 * 60;

export async function GET() {
  const { response } = await requireAdmin(EDITORS, 'edit');
  if (response) return response;
  return Response.json({ ok: true, blob: blobEnabled() });
}

export async function POST(request) {
  if (!blobEnabled()) return fail('Direct uploads need the S3 bucket configured on this server.', 501);

  const { response } = await requireAdmin(EDITORS, 'edit');
  if (response) return response;

  let body;
  try {
    body = await request.json();
  } catch {
    return fail('Invalid request.');
  }

  const pathname = String(body?.pathname || '');
  const contentType = String(body?.contentType || '');
  const size = Number(body?.size || 0);
  const kind = body?.kind === 'video' ? 'video' : 'image';

  // Only our own folders, never a path of the caller's choosing elsewhere.
  if (!/^uploads\/(editor|video|home|hero)\/[\w.-]+$/.test(pathname)) {
    return fail('Not an allowed upload path.');
  }
  if (!LIMITS[kind].types.includes(contentType)) {
    return fail(`${contentType || 'That file type'} cannot be uploaded here.`);
  }
  if (!(size > 0) || size > LIMITS[kind].max) {
    return fail(`A ${kind} must be between 1 byte and ${Math.round(LIMITS[kind].max / 1048576)} MB.`);
  }

  const key = withRandomSuffix(pathname);

  // The browser must send exactly the headers signed here, or S3 rejects the
  // PUT; uploadMedia.js sends these two and nothing else.
  const uploadUrl = await getSignedUrl(s3(), new PutObjectCommand({
    Bucket: bucket(),
    Key: key,
    ContentType: contentType,
    CacheControl: CACHE_CONTROL,
  }), { expiresIn: EXPIRES });

  return Response.json({
    ok: true,
    uploadUrl,
    url: publicUrl(key),
    key,
    cacheControl: CACHE_CONTROL,
  });
}
