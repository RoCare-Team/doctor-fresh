// Where uploaded pictures are served from, for the image whitelist below.
// Either naming works: the S3_* names this project documents, or the AWS_*
// names the CLI and SDK use, which is how the server is already set up.
// lib/blob.js reads the same pair, and the two must agree or next/image
// refuses to optimise an uploaded photo.
const pick = (...names) => names.map((n) => process.env[n]?.trim()).find(Boolean) || '';
const mediaBase = pick('S3_PUBLIC_BASE_URL', 'AWS_PUBLIC_BASE_URL');
const mediaBucket = pick('S3_BUCKET', 'AWS_BUCKET_NAME');
const mediaRegion = pick('S3_REGION', 'AWS_REGION') || 'ap-south-1';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  /**
   * The stylesheet is a file of its own, not inlined into each page.
   *
   * Inlined (`experimental.inlineCss`) it saved a render-blocking request on
   * a first visit, but Next then also sends the whole 155 KB stylesheet inside
   * every client-side navigation: half of the ~325 KB fetched for each
   * product clicked. As a file it is downloaded once, cached, and every later
   * page arrives with only its own content.
   */

  /**
   * Next ships polyfills for Array.at/flat/flatMap, Object.fromEntries/hasOwn
   * and String.trimStart/trimEnd to every browser. Every browser the site
   * supports (browserslist in package.json: Chrome/Edge 93+, Safari 15.4+,
   * Firefox 92+) has them built in, so the ~11 KB is left out of the bundle.
   */
  webpack(config, { isServer }) {
    if (!isServer) {
      config.resolve.alias = {
        ...config.resolve.alias,
        '../build/polyfills/polyfill-module': false,
        'next/dist/build/polyfills/polyfill-module': false,
        [require.resolve('next/dist/build/polyfills/polyfill-module')]: false,
      };
    }
    return config;
  },
  // A second dev server (for testing) can build into its own folder.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),

  // The database is on a remote host whose link speed swings widely. On a slow
  // minute a page can take longer than Next's default 60 seconds to render,
  // and three such attempts fail the whole deploy; this gives it room.
  staticPageGenerationTimeout: 180,
  outputFileTracingRoot: __dirname,

  /**
   * How many worker processes the build may fork.
   *
   * Next sizes its page-data and export pools from `os.cpus().length - 1`,
   * which on the cPanel host counts the whole machine's cores, not the slice
   * this account may use. That account limit counts threads, and every worker
   * is a node process carrying about ten of them, so the pool overshot it and
   * "Collecting page data" died on `spawn .../node EAGAIN` — a fork the
   * kernel refused, not a fault in any page.
   *
   * Two workers still overlap the waiting on the remote database, which is
   * where collecting page data spends nearly all of its time.
   *
   * The count lives in package.json, as `config.build_workers`, so it sits
   * beside the build script it governs; npm passes it to every `npm run`
   * as npm_package_config_build_workers, on Windows as on the host, with no
   * shell prefix to go wrong. NEXT_BUILD_WORKERS overrides it for one run or
   * one machine: 1 if the host ever refuses a fork again, higher where there
   * is room to spare (set it in the Vercel environment if builds there feel
   * slower). Change it for everyone in package.json, for one machine in that
   * machine's environment; npm's own `pkg:key` config override no longer
   * reaches a script, so the environment variable is the way to do it.
   */
  experimental: {
  cpus:
    Number(process.env.NEXT_BUILD_WORKERS) ||
    Number(process.env.npm_package_config_build_workers) ||
    1,
  workerThreads: false,
},

  images: {
    // AVIF where the browser takes it (a third to half smaller than WebP at
    // the same look), WebP otherwise.
    formats: ['image/avif', 'image/webp'],
    /**
     * How long an optimised picture may be reused.
     *
     * Next keeps one for as long as the site it came from asks, and the
     * service system asks for nothing at all — so every thumbnail on the
     * service pages was fetched again after a minute. A month is right for
     * pictures of services: they are replaced rarely, and a replacement is
     * a new file name anyway.
     */
    minimumCacheTTL: 60 * 60 * 24 * 30,
    /**
     * Every picture on a page carries the full list of sizes it could be
     * served at, once in the HTML and again in the data the page ships with.
     * The home page holds over a thousand of those lines, which cost more to
     * download than the few kilobytes a perfectly matched width would save —
     * so the list is short: four widths for full-width pictures, four for
     * fixed-size ones. A phone may now fetch a picture a little wider than it
     * strictly needs, and in return the page itself arrives sooner.
     */
    deviceSizes: [640, 828, 1080, 1920],
    imageSizes: [64, 128, 256, 384],
    remotePatterns: [
      { protocol: 'https', hostname: 'www.doctorfresh.in' },
      { protocol: 'https', hostname: 'doctorfresh.in' },
      // Photos uploaded from the admin, stored in S3. The host follows the
      // bucket, so it is read from the same variables lib/blob.js uses: the
      // CloudFront or custom domain when there is one, the bucket endpoint
      // otherwise. A pattern is only added when its variable is set, because
      // an entry with an empty hostname matches nothing useful and hides the
      // real mistake.
      ...(mediaBase
        ? [{ protocol: 'https', hostname: new URL(mediaBase).hostname }]
        : []),
      ...(mediaBucket
        ? [{ protocol: 'https', hostname: `${mediaBucket}.s3.${mediaRegion}.amazonaws.com` }]
        : []),
      // Kept until the last Vercel Blob address has been rewritten out of the
      // stored HTML; see scripts/rewrite-media-urls.mjs. Safe to delete after.
      { protocol: 'https', hostname: '*.public.blob.vercel-storage.com' },
      // The service catalogue's own pictures.
      { protocol: 'https', hostname: 'www.waterpurifierservicecenter.in' },
      { protocol: 'https', hostname: 'waterpurifierservicecenter.in' },
    ],
  },

  /**
   * Preview and staging deployments answer on *.vercel.app. That host must
   * never be indexed — it would put a second copy of all 22,000 pages in
   * front of Google, competing with doctorfresh.in itself.
   *
   * This is deliberately independent of NEXT_PUBLIC_SITE_INDEXABLE: once that
   * switch is turned on for the real domain, the same build still answers on
   * its .vercel.app URL, and only the host tells the two apart.
   */
  async headers() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: '(?<deployment>.*)\\.vercel\\.app' }],
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
    ];
  },

  // The live site 301-redirects these legacy .php URLs. Keeping the same
  // behaviour means every existing inbound link still resolves.
  async redirects() {
    return [
      /**
       * Every page of the PHP site answered at /slug.php and this one serves
       * the same page at /slug. Google has years of those URLs indexed and
       * other sites link to them, so each one is sent on permanently rather
       * than answering 404 and losing what it earned.
       *
       * The links in our own copy are rewritten where they are read
       * (lib/sql/html.js), so this catches inbound traffic, not our own pages.
       */
      { source: '/:slug.php', destination: '/:slug', permanent: true },
      { source: '/category/0/0-0', destination: '/all-category', permanent: true },
    ];
  },
};

module.exports = nextConfig;
