// Meta (Facebook) Pixel and Conversions API.
//
// Set in the environment:
//   NEXT_PUBLIC_META_PIXEL_ID  the Pixel ID from Events Manager (loads the Pixel)
//   META_CAPI_ACCESS_TOKEN     a Conversions API token for that Pixel (server events)
//   META_TEST_EVENT_CODE       optional: a code from Events Manager → Test events,
//                              to see server events there while testing. Remove after.
//
// A Purchase is sent twice, once from the browser (the thank-you page) and once
// from the server (the Easebuzz success callback), with the same event ID, so
// Meta counts it once.

import crypto from 'node:crypto';
import { SITE_URL } from '@/lib/utils';

export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || '';
const TOKEN = process.env.META_CAPI_ACCESS_TOKEN || '';
const TEST_CODE = process.env.META_TEST_EVENT_CODE || '';
const GRAPH = 'https://graph.facebook.com/v21.0';

/** The event ID for an order's Purchase: the same in the browser and on the server. */
export function purchaseEventId(order) {
  return `purchase_${order.id}`;
}

/** The order value Meta should record, in rupees. */
export function purchaseValue(order) {
  return Number(order?.totals?.grandTotal) || 0;
}

/** A Purchase is only sent once the payment (or the COD advance) is confirmed. */
export function isPurchaseConfirmed(order) {
  return Boolean(order?.paid || order?.advancePaid);
}

/** The _fbp and _fbc cookies of a request, kept with the order at checkout. */
export function metaCookies(request) {
  const cookie = request.headers.get('cookie') || '';
  const read = (name) => cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`))?.[1] || '';
  const out = {};
  const fbp = read('_fbp');
  const fbc = read('_fbc');
  if (fbp) out.fbp = decodeURIComponent(fbp).slice(0, 200);
  if (fbc) out.fbc = decodeURIComponent(fbc).slice(0, 400);
  return out;
}

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
const norm = (value) => String(value ?? '').trim().toLowerCase();

/** Meta's user_data: hashed contact details, as its matching rules ask. */
function userData(address, { ip, userAgent }) {
  const a = address || {};
  const data = {};
  const add = (key, value) => { if (value) data[key] = [sha256(value)]; };

  const digits = String(a.mobile || a.phone || '').replace(/\D/g, '').slice(-10);
  add('ph', digits.length === 10 ? `91${digits}` : '');
  add('em', norm(a.email));
  const [first, ...rest] = norm(a.name).split(/\s+/);
  add('fn', first);
  add('ln', rest.join(''));
  add('ct', norm(a.city).replace(/[^a-z]/g, ''));
  add('st', norm(a.state).replace(/[^a-z]/g, ''));
  add('zp', String(a.c_pincode || '').replace(/\D/g, ''));
  add('country', 'in');
  if (a.meta?.fbp) data.fbp = a.meta.fbp;
  if (a.meta?.fbc) data.fbc = a.meta.fbc;
  if (ip) data.client_ip_address = ip;
  if (userAgent) data.client_user_agent = userAgent;
  return data;
}

/** The visitor's IP address and browser, from a request through the proxy. */
export function clientOf(request) {
  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim()
    || request.headers.get('x-real-ip') || '';
  return { ip, userAgent: request.headers.get('user-agent') || '' };
}

/**
 * Sends a confirmed order to the Conversions API as a Purchase. Call it once,
 * when the payment is first confirmed. Does nothing until the Pixel ID and
 * token are set. Never throws: tracking must not break an order.
 */
export async function sendPurchaseToMeta(order, client = {}) {
  if (!META_PIXEL_ID || !TOKEN || !order || !isPurchaseConfirmed(order)) return;

  const ref = order.guestId || order.id;
  const event = {
    event_name: 'Purchase',
    event_time: Math.floor(Date.now() / 1000),
    event_id: purchaseEventId(order),
    action_source: 'website',
    event_source_url: `${SITE_URL}/order/${ref}`,
    user_data: userData(order.address, client),
    custom_data: {
      currency: 'INR',
      value: purchaseValue(order),
      order_id: String(order.code || order.id),
      content_type: 'product',
      content_ids: order.items.map((i) => String(i.id)),
      contents: order.items.map((i) => ({ id: String(i.id), quantity: Number(i.qty) || 1, item_price: Number(i.price) || 0 })),
      num_items: order.items.reduce((n, i) => n + (Number(i.qty) || 1), 0),
    },
  };

  try {
    const res = await fetch(`${GRAPH}/${META_PIXEL_ID}/events?access_token=${encodeURIComponent(TOKEN)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: [event], ...(TEST_CODE ? { test_event_code: TEST_CODE } : {}) }),
    });
    if (!res.ok) console.error(`[meta] Purchase for order ${order.id} rejected: ${res.status} ${(await res.text()).slice(0, 300)}`);
  } catch (err) {
    console.error(`[meta] could not send Purchase for order ${order.id}:`, err.message);
  }
}
