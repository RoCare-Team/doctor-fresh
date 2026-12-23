// The Meta Pixel base code, served as a script.
//
// The Pixel ID is read here, while the site runs, so it comes from the
// hosting's environment variables (cPanel → Node.js app). A NEXT_PUBLIC_ value
// read in a page would be fixed when the site is built, and the cPanel build
// does not see those variables. With no Pixel ID set this serves an empty script.

import { metaPixelId } from '@/lib/meta';

export const dynamic = 'force-dynamic';

export function GET() {
  const id = metaPixelId();
  const body = id
    ? `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init', ${JSON.stringify(id)});
fbq('track', 'PageView');
`
    : '/* Meta Pixel: no Pixel ID set */\n';

  return new Response(body, {
    headers: {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
    },
  });
}
