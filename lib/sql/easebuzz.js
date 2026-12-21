// Online payment through Easebuzz.
//
// Payments are started with Easebuzz directly: EASEBUZZ_KEY and EASEBUZZ_SALT
// sign the request, Easebuzz answers with an access key, and the customer is
// sent to its hosted page. `EASEBUZZ_ENV=test` uses the sandbox.
//
// The old site did this through `easebuzz.php` on the PHP host, which held
// the credentials. That host is gone — doctorfresh.in is this app now, and the
// file answers 405 — so the integration lives here. Setting
// EASEBUZZ_INITIATE_URL puts the old path back, should the PHP site return.
//
// Attempts are tracked in `payment_transactions`, the table the PHP checkout
// wrote, so both sites report from the same place.

import crypto from 'node:crypto';
import { mutate, queryOne } from '@/lib/db';

const INITIATE_URL = process.env.EASEBUZZ_INITIATE_URL || '';
const KEY = process.env.EASEBUZZ_KEY || '';
const SALT = process.env.EASEBUZZ_SALT || '';
const SANDBOX = String(process.env.EASEBUZZ_ENV || 'prod').toLowerCase() === 'test';
const HOST = SANDBOX ? 'https://testpay.easebuzz.in' : 'https://pay.easebuzz.in';

/** Records the attempt and returns its id, which becomes part of the txnid. */
export async function createPaymentTransaction({ saleId, userId, gateway, amount }) {
  const result = await mutate(
    `INSERT INTO \`payment_transactions\`
       (\`order_id\`, \`user_id\`, \`gateway\`, \`amount\`, \`status\`, \`created_at\`)
     VALUES (?, ?, ?, ?, 'in-process', NOW())`,
    [saleId || 0, userId || null, gateway, Number(amount).toFixed(2)],
  );
  return result.insertId;
}

/**
 * Asks the PHP endpoint to start a payment and returns the hosted page to send
 * the visitor to.
 *
 * `txnid` keeps the `<id>doctorfresh` shape the existing integration uses, and
 * `udf1` carries the sale id back on the callback — that is how the PHP
 * success handler finds the order, so it must stay the same.
 */
export async function initiateEasebuzz({
  transactionId, saleId, amount, name, email, phone, successUrl, failureUrl,
}) {
  const fields = {
    txnid: `${transactionId}doctorfresh`,
    // Easebuzz rejects a bare integer: "The amount should float up to two or
    // one decimal."
    amount: Number(amount).toFixed(2),
    firstname: String(name || 'Customer').slice(0, 60),
    email: email || 'care@doctorfresh.in',
    phone: String(phone || '').slice(0, 15),
    productinfo: 'RO Care India',
    // What the callback reads the order or booking back from.
    udf1: String(saleId),
    surl: successUrl,
    furl: failureUrl,
  };

  // The PHP host, when it is still there and configured.
  if (INITIATE_URL) return viaPhpHost(fields);

  if (!KEY || !SALT) {
    console.error('[easebuzz] EASEBUZZ_KEY / EASEBUZZ_SALT are not set');
    return { error: 'Online payment is not set up yet. Please choose to pay after the service.' };
  }

  // hash = sha512(key|txnid|amount|productinfo|firstname|email|udf1…udf10|salt)
  const udf = [fields.udf1, '', '', '', '', '', '', '', '', ''];
  const hash = crypto.createHash('sha512').update(
    [KEY, fields.txnid, fields.amount, fields.productinfo, fields.firstname, fields.email, ...udf, SALT].join('|'),
  ).digest('hex');

  const form = new URLSearchParams({ ...fields, key: KEY, hash });

  let data;
  try {
    const response = await fetch(`${HOST}/payment/initiateLink`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: form,
      signal: AbortSignal.timeout(20_000),
    });
    data = await response.json();
  } catch (err) {
    return { error: `Could not reach the payment gateway (${err.message}).` };
  }

  // { status: 1, data: "<access key>" } on success; on failure `data` holds
  // the reason, sometimes as an object of field errors.
  if (data?.status === 1 && typeof data.data === 'string') {
    return { redirect: `${HOST}/pay/${data.data}` };
  }

  // Easebuzz puts the useful line in error_desc and a summary in data.
  const reason = data?.error_desc
    || (typeof data?.data === 'string' ? data.data : Object.values(data?.data || {}).flat().join(' '));
  console.error('[easebuzz] initiation refused:', reason || JSON.stringify(data).slice(0, 200));
  return { error: reason || 'The payment gateway did not start a payment. Please try again.' };
}

/** The old route: a PHP page that held the credentials and answered with a script. */
async function viaPhpHost(fields) {
  let text;
  try {
    const response = await fetch(INITIATE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ ...fields, unique_id: fields.udf1 }),
      signal: AbortSignal.timeout(20_000),
    });
    text = await response.text();
  } catch (err) {
    return { error: `Could not reach the payment gateway (${err.message}).` };
  }

  const redirect = text.match(/window\.location\s*=\s*'([^']+)'/)?.[1]
    || text.match(/window\.location\s*=\s*"([^"]+)"/)?.[1];
  if (redirect) return { redirect };

  try {
    const data = JSON.parse(text);
    if (data?.data) return { error: String(data.data) };
  } catch { /* not JSON — fall through to the generic message */ }

  return { error: 'The payment gateway did not start a payment. Please try again.' };
}

/* ------------------------------------------------------------- callbacks */

/**
 * Whether a callback really comes from Easebuzz for a payment that went
 * through. Anyone can open the success URL, so nothing is marked paid on its
 * word alone:
 *
 *   - the reverse hash must match: sha512([additional_charges|]salt|status|
 *     udf10…udf1|email|firstname|productinfo|amount|txnid|key) — only someone
 *     holding the salt can make it;
 *   - the status must be "success" (or, with expectSuccess false, anything
 *     else — a signed failure);
 *   - the amount, and the order in udf1, must be the ones this attempt was
 *     started for (the `payment_transactions` row).
 *
 * Returns { ok: true } or { ok: false, reason }.
 */
export async function verifyEasebuzzPayment(payload, { expectSuccess = true } = {}) {
  if (!KEY || !SALT) return { ok: false, reason: 'EASEBUZZ_KEY / EASEBUZZ_SALT are not set, so the payment cannot be verified' };

  const p = (name) => String(payload?.[name] ?? '');
  // A failure is checked the same way (it is signed too), only its status differs.
  const succeeded = p('status').toLowerCase() === 'success';
  if (expectSuccess !== succeeded) return { ok: false, reason: `status is "${p('status')}"` };
  if (p('key') && p('key') !== KEY) return { ok: false, reason: 'the merchant key does not match' };

  const parts = [
    SALT, p('status'),
    p('udf10'), p('udf9'), p('udf8'), p('udf7'), p('udf6'), p('udf5'), p('udf4'), p('udf3'), p('udf2'), p('udf1'),
    p('email'), p('firstname'), p('productinfo'), p('amount'), p('txnid'), KEY,
  ];
  if (p('additional_charges')) parts.unshift(p('additional_charges'));
  const expected = crypto.createHash('sha512').update(parts.join('|')).digest('hex');

  const given = p('hash').toLowerCase();
  if (given.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(expected))) {
    return { ok: false, reason: 'the hash does not match' };
  }

  const transactionId = parseTxnId(p('txnid'));
  const attempt = transactionId
    ? await queryOne('SELECT `order_id`, `amount` FROM `payment_transactions` WHERE `id` = ? LIMIT 1', [transactionId])
    : null;
  if (!attempt) return { ok: false, reason: 'no such payment attempt' };
  if (Math.abs(Number(attempt.amount) - Number(p('amount'))) > 0.01) {
    return { ok: false, reason: `amount ${p('amount')} does not match ${attempt.amount}` };
  }
  if (Number(attempt.order_id) && Number(attempt.order_id) !== Number(p('udf1'))) {
    return { ok: false, reason: 'the order does not match this payment' };
  }
  return { ok: true };
}

/** `<id>doctorfresh` → the numeric transaction id. */
export function parseTxnId(txnid) {
  const id = Number(String(txnid ?? '').replace(/doctorfresh$/i, ''));
  return Number.isFinite(id) && id > 0 ? id : null;
}

export async function markPaymentFailed(transactionId, payload) {
  if (!transactionId) return;
  await mutate(
    'UPDATE `payment_transactions` SET `status` = ?, `payload` = ?, `updated_at` = NOW() WHERE `id` = ?',
    ['failed', JSON.stringify(payload).slice(0, 60_000), transactionId],
  );
}

/**
 * Marks the attempt and the order paid, matching what easebuzz_success() does
 * in Home.php: the transaction row, then the sale's payment_status.
 */
export async function markPaymentSuccess({ transactionId, saleId, payload }) {
  if (transactionId) {
    await mutate(
      `UPDATE \`payment_transactions\`
          SET \`status\` = 'success', \`payload\` = ?, \`gateway_transaction_id\` = ?,
              \`order_id\` = ?, \`updated_at\` = NOW()
        WHERE \`id\` = ?`,
      [
        JSON.stringify(payload).slice(0, 60_000),
        String(payload?.easepayid || payload?.txnid || '').slice(0, 255),
        saleId || 0,
        transactionId,
      ],
    );
  }

  if (!saleId) return null;

  const sale = await queryOne(
    'SELECT `payment_status`, `payment_details`, `guest_id`, `shipping_address` FROM `sale` WHERE `sale_id` = ? LIMIT 1',
    [saleId],
  );
  if (!sale) return null;

  let address = {};
  try {
    address = JSON.parse(sale.shipping_address || '{}');
  } catch { /* no contact details to confirm to */ }
  const contact = {
    guestId: sale.guest_id,
    name: address.name || [address.firstname, address.lastname].filter(Boolean).join(' '),
    mobile: address.mobile || address.phone,
  };

  // Cash on delivery with an advance: only the advance was paid, so the order
  // stays due — the rest is collected on delivery.
  let details = null;
  try {
    details = JSON.parse(sale.payment_details || 'null');
  } catch { /* an ordinary order */ }
  if (details && details.codAdvance) {
    const wasPaid = Boolean(details.advancePaid);
    await mutate(
      'UPDATE `sale` SET `payment_details` = ?, `payment_timestamp` = ? WHERE `sale_id` = ?',
      [JSON.stringify({ ...details, advancePaid: true }), String(Math.floor(Date.now() / 1000)), saleId],
    );
    return { ...contact, wasPaid, advance: details.codAdvance, due: details.codDue };
  }

  let status;
  try {
    status = JSON.parse(sale.payment_status || '[]');
  } catch {
    status = [];
  }
  // The gateway can return the customer here more than once (a refresh, a
  // retried POST). Anything that should happen once per paid order — the
  // WhatsApp confirmation — keys off this.
  const wasPaid = status.length > 0 && status.every((s) => s.status === 'paid');
  status = status.length ? status.map((s) => ({ ...s, status: 'paid' })) : [{ admin: '', status: 'paid' }];

  await mutate(
    'UPDATE `sale` SET `payment_status` = ?, `payment_timestamp` = ? WHERE `sale_id` = ?',
    [JSON.stringify(status), String(Math.floor(Date.now() / 1000)), saleId],
  );

  return { ...contact, wasPaid };
}

/**
 * Whether a payment can actually be started right now.
 *
 * The booking form asks this before it offers to take money: an option that
 * always ends in "not set up yet" is worse than no option at all.
 */
export function onlinePaymentReady() {
  return Boolean(INITIATE_URL || (KEY && SALT));
}
