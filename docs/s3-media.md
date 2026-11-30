# Uploaded media in S3

Everything an admin uploads — product photos, blog covers, editor images,
videos, résumés, WhatsApp campaign media — lives in one S3 bucket. This
replaced Vercel Blob when the site left Vercel.

## Why the file names matter

The database does **not** record where a product's photos are. It records only
how many there are (`num_of_imgs`). `lib/sql/media.js` finds the actual files
by listing the bucket and matching names:

```
uploads/product_image/product_<id>_<n>-<random>.webp
uploads/blog_image/blog_<id>-<random>.webp
uploads/editor/<time>-<random>.<ext>
```

Rename these, or drop the random suffix, and the catalogue loses its pictures.
`lib/blob.js` holds the patterns that parse them.

Three paths *do* store a full address, inside rich HTML or a row: editor
images, career applications, and WhatsApp media. Those are what
`scripts/rewrite-media-urls.mjs` exists to fix.

## Environment

```
S3_BUCKET=
S3_REGION=ap-south-1
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
# Optional, no trailing slash. CloudFront or a custom domain.
S3_PUBLIC_BASE_URL=https://media.doctorfresh.in
# Optional, for an S3-compatible store that is not AWS.
S3_ENDPOINT=
```

With none of these set the app writes into `public/uploads` instead, which is
fine on any server with a real disk. That fallback is why the site still works
locally without AWS.

## Bucket setup

**1. Create the bucket.** Block Public Access must be *off* for the policy
below to take effect. Leave Object Ownership on "ACLs disabled" (the default);
the code deliberately never sends an ACL, because a bucket with ACLs disabled
rejects uploads that try.

**2. Public read, uploads only.** Nothing outside `uploads/` is readable, so a
stray file elsewhere in the bucket is not served to the world by accident.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PublicReadUploads",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::YOUR-BUCKET/uploads/*"
    }
  ]
}
```

**3. CORS.** Admin videos and large images are uploaded straight from the
browser with a presigned `PUT` (`app/api/admin/blob-upload/route.js`). Without
this the browser blocks that request.

```json
[
  {
    "AllowedHeaders": ["content-type", "cache-control"],
    "AllowedMethods": ["PUT"],
    "AllowedOrigins": [
      "https://doctorfresh.in",
      "https://www.doctorfresh.in",
      "http://localhost:3000"
    ],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3000
  }
]
```

**4. An IAM user for the app**, with only what it uses:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::YOUR-BUCKET/uploads/*"
    },
    {
      "Effect": "Allow",
      "Action": "s3:ListBucket",
      "Resource": "arn:aws:s3:::YOUR-BUCKET",
      "Condition": { "StringLike": { "s3:prefix": "uploads/*" } }
    }
  ]
}
```

`ListBucket` is not optional: the catalogue finds photos by listing.

## Migrating off Vercel Blob

Run from the project root, with `BLOB_READ_WRITE_TOKEN` and the S3 variables
both present in `.env.local`.

```bash
node scripts/media-to-s3.mjs --dry-run      # what would be copied
node scripts/media-to-s3.mjs                # copy (safe to re-run)
node scripts/rewrite-media-urls.mjs         # report stored addresses
node scripts/rewrite-media-urls.mjs --apply # rewrite them
```

The copy keeps each file's exact key, so the rewrite is a host swap and every
path survives. Take a database dump before `--apply`.

Afterwards: restart the app, check a product page, a blog post and an editor
image, then remove `BLOB_READ_WRITE_TOKEN`, drop `@vercel/blob` from
`package.json`, and delete the `*.public.blob.vercel-storage.com` entry from
`remotePatterns` in `next.config.js`.

## Costs

55 MB and a few thousand reads a month sits inside, or near, the free tier.
The bill to watch is egress if the site gets busy; CloudFront in front of the
bucket (`S3_PUBLIC_BASE_URL`) is cheaper per GB than S3 direct and is the
reason that variable exists.
