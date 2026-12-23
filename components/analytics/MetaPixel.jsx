'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

/**
 * Loads the Meta Pixel from /api/meta-pixel, which reads the Pixel ID while the
 * site runs, and sends a PageView on every page change (the site moves between
 * pages without a full reload). Not on the admin panel.
 */
export default function MetaPixel() {
  const pathname = usePathname();
  const first = useRef(true);
  const admin = pathname?.startsWith('/admin');

  useEffect(() => {
    // The base code sends the first PageView itself.
    if (first.current) { first.current = false; return; }
    if (admin) return;
    if (typeof window !== 'undefined' && window.fbq) window.fbq('track', 'PageView');
  }, [pathname, admin]);

  // Staff visits are not ad traffic.
  if (admin) return null;

  return <Script id="meta-pixel" src="/api/meta-pixel" strategy="afterInteractive" />;
}
