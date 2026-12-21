'use client';

import { useEffect, useRef, useState } from 'react';
import { X, Smartphone, ShieldCheck, MapPin, Lock, ArrowLeft, Loader2 } from 'lucide-react';
import AddressStep from '@/components/cart/AddressStep';
import { whenSession, refreshSession } from '@/lib/useSession';
import { formatPrice } from '@/lib/utils';

/**
 * Buy Now on the bottle page, without leaving it: mobile number, OTP, address,
 * then straight to the payment page — for this one bottle only, the basket is
 * not touched.
 *
 * Signing in by OTP alone is the same "book" sign-in service booking uses: the
 * account is made on the spot from the number. The order goes through the
 * normal /api/checkout, which reprices it from the database and starts the
 * Easebuzz payment.
 */
export default function BottleQuickCheckout({ open, onClose, product, qty = 1 }) {
  const [step, setStep] = useState('loading'); // loading | phone | otp | address
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [quote, setQuote] = useState(null);
  const [payment, setPayment] = useState('');
  const closeRef = useRef(null);
  const formRef = useRef(null);

  const line = { id: product.id, qty, colour: product.colour };

  // Signed in already: straight to the address.
  useEffect(() => {
    if (!open) return;
    setError('');
    setStep('loading');
    whenSession().then((user) => {
      if (user) {
        const number = String(user.mobile || '').slice(-10);
        setMobile(number);
        setDraft((d) => ({ ...d, name: d.name || user.name || '', mobile: d.mobile || number }));
        setStep('address');
      } else {
        setStep('phone');
      }
    });
  }, [open]);

  // The price, shipping and payment methods, from the server.
  useEffect(() => {
    if (!open) return undefined;
    let live = true;
    fetch('/api/checkout/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: [line], coupon: null }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (!live) return;
        setQuote(data);
        const ready = (data.paymentOptions || []).filter((p) => p.ready);
        setPayment((ready.find((p) => p.id === 'easebuzz') || ready[0])?.id || '');
      })
      .catch(() => {});
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, product.id, product.colour, qty]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => { if (event.key === 'Escape' && !busy) onClose(); };
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, busy]);

  if (!open) return null;

  async function post(url, body) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Please try again.'), { data });
    return data;
  }

  async function sendOtp(event) {
    event?.preventDefault();
    const number = mobile.replace(/\D/g, '').slice(-10);
    if (!/^[6-9]\d{9}$/.test(number)) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await post('/api/auth/request-otp', { mobile: number, mode: 'book' });
      setMobile(number);
      setOtp('');
      setStep('otp');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function verify(event) {
    event.preventDefault();
    if (!/^\d{4,6}$/.test(otp.trim())) {
      setError('Enter the OTP sent to your mobile.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const data = await post('/api/auth/verify-otp', { mobile, otp: otp.trim(), mode: 'book' });
      await refreshSession();
      const saved = data.addresses?.[0];
      setDraft((d) => ({
        ...d,
        name: d.name || data.user?.name || '',
        mobile: d.mobile || mobile,
        email: d.email || data.user?.email || '',
        ...(saved && !d.house_no ? {
          house_no: saved.houseNo || '',
          area: saved.street || '',
          near_by: saved.landmark || '',
          city: saved.city || '',
          state: saved.state || '',
          c_pincode: saved.pincode || '',
        } : {}),
      }));
      setStep('address');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function updateDraft(patch) {
    setDraft((d) => ({ ...d, ...patch }));
    setErrors((e) => {
      const next = { ...e };
      Object.keys(patch).forEach((k) => { delete next[k]; });
      return next;
    });
  }

  async function pay(event) {
    event.preventDefault();
    const problems = validate(draft);
    if (Object.keys(problems).length) {
      setErrors(problems);
      const first = Object.keys(problems)[0];
      requestAnimationFrame(() => formRef.current?.querySelector(`[name="${first}"]`)?.focus());
      return;
    }
    if (!payment) {
      setError('No payment method is available right now. Please call 9311587716.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const data = await post('/api/checkout', { address: draft, items: [line], coupon: null, payment });
      // Easebuzz takes over from here; a cash order goes to its order page.
      window.location.href = data.redirect || data.href;
    } catch (err) {
      if (err.data?.signIn) {
        await refreshSession();
        setStep('phone');
      }
      setError(err.message);
      setBusy(false);
    }
  }

  const totals = quote?.ok ? quote.totals : null;
  // Online first: it skips the COD parcel charge.
  const options = (quote?.paymentOptions || [])
    .filter((p) => p.ready)
    .sort((a, b) => (a.id === 'easebuzz' ? -1 : b.id === 'easebuzz' ? 1 : 0));
  const codCharge = options.find((o) => o.id === 'cod_advance')?.charge || 0;
  // Cash on delivery with an advance: the parcel charge is added, the advance
  // is paid now and the rest on delivery.
  const cod = options.find((o) => o.id === payment && o.id === 'cod_advance');
  const orderTotal = totals ? totals.grandTotal + (cod ? cod.charge : 0) : null;
  const payNow = cod && orderTotal !== null ? Math.min(cod.advance, orderTotal) : orderTotal;
  const input = 'h-12 w-full rounded-lg border border-line-strong px-3.5 text-[16px] text-ink-900 outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-100';
  const primary = 'flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#0b2a5b] text-[15.5px] font-semibold text-white transition-colors hover:bg-ink-900 disabled:opacity-60';

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4">
      <button type="button" aria-label="Close" onClick={() => !busy && onClose()} className="absolute inset-0 bg-ink-900/50" />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-checkout-title"
        className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl"
      >
        {/* header */}
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          {step === 'otp' ? (
            <button type="button" onClick={() => { setError(''); setStep('phone'); }} aria-label="Change number" className="rounded-lg p-1.5 text-ink-500 hover:bg-surface-muted">
              <ArrowLeft size={18} aria-hidden="true" />
            </button>
          ) : null}
          <h2 id="quick-checkout-title" className="flex-1 text-[17px] font-semibold text-ink-900">
            {step === 'address' ? 'Delivery address' : 'Buy now'}
          </h2>
          <button ref={closeRef} type="button" onClick={() => !busy && onClose()} aria-label="Close" className="rounded-lg p-1.5 text-ink-400 hover:bg-surface-muted hover:text-ink-700">
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* the bottle being bought */}
        <div className="flex items-center justify-between gap-3 bg-[#f1f8fe] px-4 py-2.5 text-[14px]">
          <span className="min-w-0 truncate text-ink-700">
            {product.colour ? `${product.name} – ${product.colour}` : product.name}
            {qty > 1 ? ` × ${qty}` : ''}
          </span>
          <span className="flex shrink-0 items-baseline gap-2">
            {product.mrp > product.price ? <span className="text-[13px] text-ink-400 line-through">{formatPrice(product.mrp * qty)}</span> : null}
            <span className="font-semibold text-ink-900">{formatPrice(orderTotal ?? product.price * qty)}</span>
          </span>
        </div>

        <div className="overflow-y-auto px-4 pb-5 pt-4">
          {step === 'loading' ? (
            <div className="flex h-32 items-center justify-center text-ink-400"><Loader2 className="animate-spin" aria-hidden="true" /></div>
          ) : null}

          {step === 'phone' ? (
            <form onSubmit={sendOtp}>
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-primary-50 text-primary-600">
                <Smartphone size={21} aria-hidden="true" />
              </span>
              <p className="mt-3 text-[16px] font-semibold text-ink-900">Enter your mobile number</p>
              <p className="mt-1 text-[14px] text-ink-500">We will send an OTP to confirm it. No password needed.</p>
              <label htmlFor="qc-mobile" className="sr-only">Mobile number</label>
              <div className="mt-4 flex">
                <span className="flex h-12 items-center rounded-l-lg border border-r-0 border-line-strong bg-surface-muted px-3 text-[15px] text-ink-500">+91</span>
                <input
                  id="qc-mobile"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={10}
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="10-digit mobile number"
                  className={`${input} rounded-l-none`}
                  autoFocus
                />
              </div>
              {error ? <p className="mt-2 text-[13.5px] text-danger" role="alert">{error}</p> : null}
              <button type="submit" disabled={busy} className={`${primary} mt-4`}>
                {busy ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : null}
                Get OTP
              </button>
            </form>
          ) : null}

          {step === 'otp' ? (
            <form onSubmit={verify}>
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-primary-50 text-primary-600">
                <ShieldCheck size={21} aria-hidden="true" />
              </span>
              <p className="mt-3 text-[16px] font-semibold text-ink-900">Enter the OTP</p>
              <p className="mt-1 text-[14px] text-ink-500">
                Sent to +91 {mobile}.{' '}
                <button type="button" onClick={() => { setError(''); setStep('phone'); }} className="font-medium text-primary-700 hover:underline">Change</button>
              </p>
              <label htmlFor="qc-otp" className="sr-only">OTP</label>
              <input
                id="qc-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Enter OTP"
                className={`${input} mt-4 text-center tracking-[0.4em]`}
                autoFocus
              />
              {error ? <p className="mt-2 text-[13.5px] text-danger" role="alert">{error}</p> : null}
              <button type="submit" disabled={busy} className={`${primary} mt-4`}>
                {busy ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : null}
                Verify and continue
              </button>
              <button type="button" disabled={busy} onClick={sendOtp} className="mt-3 w-full text-center text-[14px] font-medium text-primary-700 hover:underline disabled:opacity-60">
                Resend OTP
              </button>
            </form>
          ) : null}

          {step === 'address' ? (
            <form ref={formRef} onSubmit={pay} noValidate>
              <p className="mb-3 flex items-center gap-1.5 text-[14px] text-ink-500">
                <MapPin size={16} className="text-primary-700" aria-hidden="true" /> Where should we deliver it?
              </p>
              <AddressStep draft={draft} onDraft={updateDraft} errors={errors} />

              {totals ? (
                <dl className="mt-4 space-y-1 rounded-xl border border-line p-3 text-[14px]">
                  {product.mrp > product.price ? (
                    <>
                      <div className="flex justify-between"><dt className="text-ink-400">MRP</dt><dd className="text-ink-400 line-through">{formatPrice(product.mrp * qty)}</dd></div>
                      <div className="flex justify-between"><dt className="text-ink-400">Discount</dt><dd className="text-success">− {formatPrice((product.mrp * qty) - totals.subtotal)}</dd></div>
                    </>
                  ) : null}
                  <div className="flex justify-between"><dt className="text-ink-400">Price</dt><dd className="text-ink-700">{formatPrice(totals.subtotal)}</dd></div>
                  <div className="flex justify-between"><dt className="text-ink-400">Shipping</dt><dd className={totals.shipping ? 'text-ink-700' : 'text-success'}>{totals.shipping ? formatPrice(totals.shipping) : 'Free'}</dd></div>
                  {cod ? (
                    <div className="flex justify-between"><dt className="text-ink-400">COD parcel charge</dt><dd className="text-ink-700">{formatPrice(cod.charge)}</dd></div>
                  ) : null}
                  <div className="flex justify-between border-t border-line pt-1.5 font-semibold text-ink-900"><dt>Order total</dt><dd>{formatPrice(orderTotal)}</dd></div>
                  {cod ? (
                    <>
                      <div className="flex justify-between font-semibold text-primary-800"><dt>Pay now (advance)</dt><dd>{formatPrice(payNow)}</dd></div>
                      <div className="flex justify-between text-ink-700"><dt>Pay on delivery</dt><dd>{formatPrice(orderTotal - payNow)}</dd></div>
                    </>
                  ) : null}
                </dl>
              ) : null}

              {options.length > 1 ? (
                <fieldset className="mt-3 space-y-2">
                  <legend className="mb-1.5 text-[14px] font-semibold text-ink-900">Payment</legend>
                  {options.map((o) => (
                    <label key={o.id} className={`flex cursor-pointer items-start gap-2.5 rounded-lg border px-3 py-2.5 text-[14.5px] ${payment === o.id ? 'border-primary-600 bg-primary-50' : 'border-line-strong'}`}>
                      <input type="radio" name="payment" value={o.id} checked={payment === o.id} onChange={() => setPayment(o.id)} className="mt-1" />
                      <span>
                        {o.id === 'cod_advance' ? 'Cash on delivery' : o.label}
                        {o.id === 'easebuzz' && codCharge ? (
                          <span className="ml-2 inline-block rounded-full bg-success/10 px-2 py-0.5 text-[12px] font-semibold text-success">
                            You save {formatPrice(codCharge)}
                          </span>
                        ) : null}
                        {o.id === 'easebuzz' && codCharge ? (
                          <span className="block text-[12.5px] text-ink-500">No parcel charge when you pay online.</span>
                        ) : null}
                        {o.id === 'cod_advance' ? (
                          <span className="block text-[12.5px] text-ink-500">
                            {formatPrice(o.charge)} parcel charge. Pay {formatPrice(o.advance)} online now to confirm, the rest on delivery.
                          </span>
                        ) : null}
                      </span>
                    </label>
                  ))}
                </fieldset>
              ) : null}

              {error ? <p className="mt-3 text-[13.5px] text-danger" role="alert">{error}</p> : null}
              <button type="submit" disabled={busy || !quote} className={`${primary} mt-4`}>
                {busy ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Lock size={16} aria-hidden="true" />}
                {payment === 'cash_on_delivery' ? 'Place order' : cod ? 'Pay advance' : 'Proceed to payment'}
                {payNow !== null ? ` · ${formatPrice(payNow)}` : ''}
              </button>
              <p className="mt-2 text-center text-[12.5px] text-ink-400">Secure payment by Easebuzz: UPI, cards and netbanking.</p>
              {cod ? <p className="mt-1 text-center text-[12.5px] text-ink-400">Delivery charges may be added as per your location.</p> : null}
            </form>
          ) : null}
        </div>
      </div>
    </div>
  );
}

const EMPTY = {
  name: '', mobile: '', email: '', house_no: '', area: '', near_by: '', city: '', state: '', c_pincode: '', message: '',
  address_type: 'Home',
};

/** The rules /api/checkout applies, checked here first. */
function validate(a) {
  const e = {};
  const text = (v) => String(v || '').trim();
  if (text(a.name).length < 2) e.name = 'Enter the full name';
  if (!/^[6-9]\d{9}$/.test(String(a.mobile || '').replace(/\D/g, '').slice(-10))) e.mobile = 'Enter a valid 10-digit mobile number';
  if (!/^\d{6}$/.test(text(a.c_pincode))) e.c_pincode = 'Enter a 6-digit pin code';
  if (!text(a.house_no)) e.house_no = 'Enter your house or flat number';
  if (!text(a.area)) e.area = 'Enter your area or road';
  if (!text(a.city)) e.city = 'Enter your city';
  if (!text(a.state)) e.state = 'Enter your state';
  if (text(a.email) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text(a.email))) e.email = 'Enter a valid email';
  return e;
}
