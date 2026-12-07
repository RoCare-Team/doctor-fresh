// "Request a callback" → `request_call_back`, as landing_page does.

import { isDbEnabled } from '@/lib/db';
import { createCallbackRequest } from '@/lib/sql/forms';
import { after } from 'next/server';
import { normaliseMobile, normaliseName } from '@/lib/auth/users';
import { notifyTeam } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

const fail = (message, status = 400) => Response.json({ ok: false, error: message }, { status });

export async function POST(request) {
  if (!isDbEnabled()) return fail('Please call +91-9311587716.', 503);

  let body;
  try {
    body = await request.json();
  } catch {
    return fail('Invalid request.');
  }

  const name = normaliseName(body.name);
  if (!name) return fail('Enter your full name.');

  const mobile = normaliseMobile(body.mobile);
  if (!mobile) return fail('Enter a valid 10-digit mobile number.');

  try {
    await createCallbackRequest({ pageId: body.pageId, name, mobile, timing: body.timing });
  } catch (err) {
    console.error('[callback] could not save the request:', err.message);
    return fail('Could not send your request. Please call +91-9311587716.', 502);
  }

  // Sent after the reply is on its way: the visitor waits on nothing.
  after(() => notifyTeam({
    kind: 'enquiry',
    what: 'Call back request',
    name,
    mobile,
    order: `Wants a call back${body.timing ? ` — prefers ${String(body.timing).slice(0, 30)}` : ''}`,
    payment: 'Enquiry (no payment)',
  }));

  return Response.json({ ok: true });
}
