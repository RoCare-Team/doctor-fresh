// Placing an order.
//
// Cash on delivery is completed here. An online payment creates the order,
// records the attempt in `payment_transactions` and hands back the Easebuzz
// page to send the visitor to — the same sequence Home.php → cart_finish()
// follows.

import { after } from 'next/server';
import { isDbEnabled } from '@/lib/db';
import {
  sendOrderPlacedWhatsApp, notifyTeam, addressLine, orderDetail,
} from '@/lib/whatsapp';
import {
  priceBasket, createOrder, getPaymentOptions, withBottleCod,
} from '@/lib/sql/orders';
import { createPaymentTransaction, initiateEasebuzz } from '@/lib/sql/easebuzz';
import { getSession } from '@/lib/auth/session';
import { forwardProductLead } from '@/lib/services/product-lead';
import { normaliseMobile, normaliseEmail, normaliseName } from '@/lib/auth/users';
import { SITE_URL } from '@/lib/utils';
import { metaCookies } from '@/lib/meta';

export const dynamic = 'force-dynamic';

const fail = (message, status = 400) => Response.json({ ok: false, error: message }, { status });

const REQUIRED = [
  ['name', 'your full name'],
  ['mobile', 'a mobile number'],
  ['house_no', 'your house or building number'],
  ['area', 'your road name or area'],
  ['city', 'your city'],
  ['state', 'your state'],
  ['c_pincode', 'your pin code'],
];

/** Where Easebuzz sends the visitor back to. */
function callbackBase(request) {
  const origin = request.headers.get('origin');
  // In development the callback has to come back to the machine running it.
  return origin && origin.startsWith('http://localhost') ? origin : SITE_URL;
}

export async function POST(request) {
  if (!isDbEnabled()) return fail('Orders are unavailable right now. Please call +91-9311587716.', 503);

  let body;
  try {
    body = await request.json();
  } catch {
    return fail('Invalid request.');
  }

  // An order belongs to an account: it is what puts it in "My orders" and what
  // support searches on later. The UI asks before checkout, so reaching here
  // signed out means the cookie expired mid-flow.
  const session = await getSession();
  if (!session) {
    return Response.json(
      { ok: false, error: 'Please sign in to place your order.', signIn: true },
      { status: 401 },
    );
  }

  const form = body.address || {};

  for (const [field, label] of REQUIRED) {
    if (!String(form[field] ?? '').trim()) return fail(`Please enter ${label}.`);
  }

  const mobile = normaliseMobile(form.mobile);
  if (!mobile) return fail('Enter a valid 10-digit mobile number.');

  const name = normaliseName(form.name);
  if (!name) return fail('Enter your full name.');

  const email = normaliseEmail(form.email);
  if (email === null) return fail('Enter a valid email address.');

  if (!/^\d{6}$/.test(String(form.c_pincode).trim())) return fail('Enter a valid 6-digit pin code.');

  // Only methods the shop has switched on may be used, whatever was posted.
  const options = withBottleCod(await getPaymentOptions(), body.items);
  const chosen = options.find((o) => o.id === body.payment) || options.find((o) => o.ready);
  if (!chosen) return fail('No payment method is available right now. Please call +91-9311587716.', 503);

  // Cash on delivery with an advance: the advance goes through Easebuzz, the
  // order itself stays cash on delivery.
  const advanceCod = chosen.id === 'cod_advance';
  const online = chosen.id !== 'cash_on_delivery';
  if (online && chosen.id !== 'easebuzz' && !advanceCod) {
    return fail('That payment method is not available online yet. Please choose another.', 400);
  }

  // The basket is repriced from the database — the browser only says which
  // products and how many.
  const priced = await priceBasket(body.items, body.coupon);
  if (priced.error) return fail(priced.error);

  // The parcel charge is part of the order total; the advance is what is paid
  // now, and the rest is collected on delivery.
  let totals = priced.totals;
  let advance = 0;
  if (advanceCod) {
    const grandTotal = totals.grandTotal + chosen.charge;
    totals = { ...totals, shipping: totals.shipping + chosen.charge, grandTotal };
    advance = Math.min(chosen.advance, grandTotal);
  }
  const paymentType = advanceCod ? 'cash_on_delivery' : chosen.id;

  const address = {
    ...form, name, mobile, email: email || '', payment: paymentType,
    // The browser's Meta cookies, for the Purchase sent once payment is
    // confirmed: the gateway's callback arrives without them.
    meta: metaCookies(request),
    ...(advanceCod ? {
      cod_parcel_charge: chosen.charge, cod_advance: advance, cod_due: totals.grandTotal - advance,
    } : {}),
  };

  let order;
  try {
    order = await createOrder({
      items: priced.items,
      totals,
      address,
      coupon: priced.coupon,
      paymentType,
      paymentDetails: advanceCod
        ? JSON.stringify({ codAdvance: advance, codCharge: chosen.charge, codDue: totals.grandTotal - advance, advancePaid: false })
        : '',
      userId: session?.id || null,
      // Stock moves now for cash, and only on confirmation for a payment that
      // may still be abandoned.
      reserveStock: !online,
    });
  } catch (err) {
    console.error('[checkout] could not create the order:', err.message);
    return fail('Could not place your order. Please try again or call +91-9311587716.', 502);
  }

  const href = order.guestId ? `/order/${order.guestId}` : `/order/${order.saleId}`;

  // A copy for the service system's panel, for cash and online alike — sent
  // once the response is on its way, so their server never holds up checkout.
  after(() => forwardProductLead({
    orderId: order.saleId,
    address,
    items: priced.items,
    coupon: priced.coupon?.code || '',
    payment: advanceCod ? 'cash_on_delivery' : chosen.id,
  }));

  if (!online) {
    // A cash order is final the moment it is written, so the customer hears
    // about it now. after() sends it once the response is on its way, so a
    // slow WhatsApp API never holds up — or fails — the checkout.
    after(() => sendOrderPlacedWhatsApp({ name, mobile }));
    // And the office, so an order is not waiting on somebody opening the admin.
    after(() => notifyTeam({
      what: `New order #${order.saleCode || order.saleId}`,
      name,
      mobile,
      address: addressLine(address),
      order: orderDetail({ items: priced.items, totals: priced.totals }),
      payment: 'Cash on delivery',
    }));
    return Response.json({ ok: true, saleId: order.saleId, saleCode: order.saleCode, href });
  }

  /* --------------------------------------------------------- online payment */
  let transactionId;
  try {
    transactionId = await createPaymentTransaction({
      saleId: order.saleId,
      userId: session?.id || null,
      gateway: 'easebuzz',
      amount: advanceCod ? advance : totals.grandTotal,
    });
  } catch (err) {
    console.error('[checkout] could not record the payment attempt:', err.message);
    return fail('Could not start the payment. Please try again.', 502);
  }

  const base = callbackBase(request);
  const started = await initiateEasebuzz({
    transactionId,
    saleId: order.saleId,
    amount: advanceCod ? advance : totals.grandTotal,
    name,
    email,
    phone: mobile,
    successUrl: `${base}/api/payment/easebuzz/success`,
    failureUrl: `${base}/api/payment/easebuzz/failed`,
  });

  if (started.error) return fail(started.error, 502);

  return Response.json({
    ok: true,
    saleId: order.saleId,
    saleCode: order.saleCode,
    href,
    // The browser leaves for the hosted payment page.
    redirect: started.redirect,
  });
}
