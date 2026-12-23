'use client';

import { useEffect } from 'react';

/**
 * Sends the Purchase from the browser on the thank-you page. The page renders
 * this only for an order whose payment the server has confirmed. A refresh does
 * not send it again (remembered in this browser), and the event ID matches the
 * server's Conversions API event, so Meta counts the order once either way.
 */
export default function MetaPurchase({
  eventId, value, orderId, contentIds, numItems,
}) {
  useEffect(() => {
    const key = `df_meta_${eventId}`;
    try {
      if (window.localStorage.getItem(key)) return undefined;
    } catch { /* private mode: rely on the event ID */ }

    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      if (window.fbq) {
        window.clearInterval(timer);
        window.fbq('track', 'Purchase', {
          value,
          currency: 'INR',
          order_id: orderId,
          content_ids: contentIds,
          content_type: 'product',
          num_items: numItems,
        }, { eventID: eventId });
        try { window.localStorage.setItem(key, '1'); } catch { /* fine */ }
      } else if (tries > 40) {
        // No Pixel on the page after 10 seconds: the server event still counts.
        window.clearInterval(timer);
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [eventId, value, orderId, contentIds, numItems]);

  return null;
}
