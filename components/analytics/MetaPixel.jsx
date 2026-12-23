'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

/**
 * The Meta Pixel base code, and a PageView on every page change (the site
 * moves between pages without a full reload). Renders nothing when no Pixel
 * ID is set.
 */
export default function MetaPixel({ pixelId }) {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    // The base code sends the first PageView itself.
    if (first.current) { first.current = false; return; }
    if (pathname?.startsWith('/admin')) return;
    if (typeof window !== 'undefined' && window.fbq) window.fbq('track', 'PageView');
  }, [pathname]);

  // Not on the admin panel: staff visits are not ad traffic.
  if (!pixelId || pathname?.startsWith('/admin')) return null;

  return (
    <>
      <Script id="meta-pixel" strategy="afterInteractive">
        {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init', ${JSON.stringify(pixelId)});
fbq('track', 'PageView');`}
      </Script>
      <noscript>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img height="1" width="1" style={{ display: 'none' }} alt="" src={`https://www.facebook.com/tr?id=${encodeURIComponent(pixelId)}&ev=PageView&noscript=1`} />
      </noscript>
    </>
  );
}
