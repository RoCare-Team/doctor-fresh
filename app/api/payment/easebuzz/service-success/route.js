// Easebuzz sends the customer back here after paying for a service visit.
//
// The visit is only handed to the service system now: a technician should
// never be dispatched against a payment that never arrived.

import { after } from 'next/server';
import {
  markPaymentSuccess, parseTxnId, verifyEasebuzzPayment,
} from '@/lib/sql/easebuzz';
import { getBooking, markPayment, markSentToService } from '@/lib/sql/service-bookings';
import { createBooking } from '@/lib/services/wizard';
import { SITE_URL, publicUrl } from '@/lib/utils';

export const dynamic = 'force-dynamic';

async function readPayload(request) {
  const type = request.headers.get('content-type') || '';
  if (type.includes('application/json')) return request.json().catch(() => ({}));
  const form = await request.formData().catch(() => null);
  return form ? Object.fromEntries(form.entries()) : {};
}

async function handle(request, payload) {
  const transactionId = parseTxnId(payload.txnid);
  const bookingId = Number(payload.udf1 || payload.unique_id) || null;

  // Only a callback Easebuzz really signed, for this booking and amount, pays it.
  const verified = await verifyEasebuzzPayment(payload).catch((err) => ({ ok: false, reason: err.message }));
  if (!verified.ok) {
    console.error(`[booking] success callback rejected for booking ${bookingId}: ${verified.reason}`);
    const url = publicUrl('/book/checkout', request);
    url.searchParams.set('payment', 'failed');
    return Response.redirect(url, 303);
  }

  let ref = '';
  try {
    const booking = bookingId ? await getBooking(bookingId) : null;
    if (booking) {
      ref = booking.ref;
      await markPayment(bookingId, { status: 'paid', txnId: transactionId });

      // The gateway is waiting for this response, so the visit is sent to the
      // service system after it has been answered.
      after(async () => {
        const result = await createBooking({
          name: booking.name,
          mobile: booking.mobile,
          email: booking.email,
          pincode: booking.pincode,
          houseNo: booking.houseNo,
          area: booking.area,
          state: booking.state,
          city: booking.city,
          siteUrl: `${SITE_URL}/book`,
        }).catch((err) => ({ ok: false, reason: err.message }));

        if (result?.ok) await markSentToService(bookingId, result.reference || '').catch(() => {});
        else console.error('[booking] paid but not sent to the service system:', result?.reason);
      });
    }

    // Recorded against the payments table too, as a product order would be.
    await markPaymentSuccess({ transactionId, saleId: null, payload }).catch(() => {});
  } catch (err) {
    // They have paid; never show an error over our own bookkeeping.
    console.error('[booking] could not finalise the paid booking:', err.message);
  }

  return Response.redirect(publicUrl(`/book/done?ref=${encodeURIComponent(ref)}`, request), 303);
}

export async function POST(request) {
  return handle(request, await readPayload(request));
}

export async function GET(request) {
  return handle(request, Object.fromEntries(new URL(request.url).searchParams.entries()));
}
