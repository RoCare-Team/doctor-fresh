import { Inter } from 'next/font/google';
import { SITE_URL, SITE_INDEXABLE } from '@/lib/utils';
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
        {/* Google tag (GTM container GTM-TR7S99KV). Once per page — this is
            the root layout, so every page gets it, and only here. */}
        <script async src="https://www.googletagmanager.com/gtm.js?id=GTM-TR7S99KV" />
        <script
          dangerouslySetInnerHTML={{
            __html: "window.dataLayer = window.dataLayer || [];\nfunction gtag(){dataLayer.push(arguments);}\ngtag('js', new Date());",
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
