import { Inter } from 'next/font/google';
import { SITE_URL, SITE_INDEXABLE } from '@/lib/utils';
import MetaPixel from '@/components/analytics/MetaPixel';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-inter',
});

/**
 * The document shell only.
 *
 * The shop's header, footer and cart live in app/(shop)/layout.jsx, and the
 * admin area has its own frame — neither should appear on the other, which is
 * why this layout renders nothing but the page.
 */
export const metadata = {
  metadataBase: new URL(SITE_URL),
  // Google Search Console: renders <meta name="google-site-verification">.
  verification: { google: 'dJoxHhGsOB1n_FGLwNDEVmBeaNU2JuBGRDxfDuqBsec' },
  robots: SITE_INDEXABLE
    ? { index: true, follow: true }
    : { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false, noimageindex: true } },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0095dc',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={inter.variable}>
      <head>
        {/* Google tags (GTM containers GTM-TR7S99KV and GTM-MCV374SG), sharing
            the one dataLayer set up below. Once per page — this is the root
            layout, so every page gets them, and only here. */}
        <script async src="https://www.googletagmanager.com/gtm.js?id=GTM-TR7S99KV" />
        <script async src="https://www.googletagmanager.com/gtm.js?id=GTM-MCV374SG" />
        <script
          dangerouslySetInnerHTML={{
            __html: "window.dataLayer = window.dataLayer || [];\nfunction gtag(){dataLayer.push(arguments);}\ngtag('js', new Date());",
          }}
        />
      </head>
      <body>
        {children}
        {/* Meta Pixel: only loads once NEXT_PUBLIC_META_PIXEL_ID is set. */}
        <MetaPixel pixelId={process.env.NEXT_PUBLIC_META_PIXEL_ID || ''} />
      </body>
    </html>
  );
}
