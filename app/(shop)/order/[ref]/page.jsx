import Link from '@/components/common/NavLink'; // no prefetch until hovered
import { notFound } from 'next/navigation';
import {
  Check, CheckCircle2, PhoneCall, Package, Truck, Home, Download, MapPin, Wallet, MessageCircle, Phone,
} from 'lucide-react';
import Button from '@/components/common/Button';
import { getOrder } from '@/lib/sql/orders';
import { getSession } from '@/lib/auth/session';
import { getBrand } from '@/lib/catalog';
import { productImages } from '@/lib/sql/media';
import { BOTTLE, bottleColour } from '@/data/bottle';
import { formatPrice, metaFor } from '@/lib/utils';
import MetaPurchase from '@/components/analytics/MetaPurchase';
import { isPurchaseConfirmed, purchaseEventId, purchaseValue } from '@/lib/meta';

export const dynamic = 'force-dynamic';

/** The stored value is the gateway id; visitors read a name. */
const PAYMENT_LABEL = {
  cash_on_delivery: 'Cash on delivery',
  easebuzz: 'Paid online',
  sslcommerz: 'Paid online (SSLCommerz)',
  paytm: 'Paytm',
  ccavenue: 'CCAvenue',
  pum: 'PayUmoney',
  stripe: 'Card',
  paypal: 'PayPal',
};

export const metadata = metaFor({
  title: 'Thank you for your order',
  description: 'Your Doctor Fresh order confirmation.',
  path: '/order',
  robots: { index: false, follow: false },
});

/** The colour picked for a line, from the option JSON the cart stores. */
function lineColour(item) {
  if (item.colour) return item.colour;
  try {
    return JSON.parse(item.option || '{}')?.color?.value || null;
  } catch {
    return null;
  }
}

/** The photo for a line: the chosen colour's photo for the bottle. */
function lineImage(item) {
  const photos = productImages(item.id);
  if (Number(item.id) === BOTTLE.id) {
    const colour = bottleColour(item.id, lineColour(item));
    if (colour && photos[colour.image]) return photos[colour.image];
  }
  return photos[0] || item.image || null;
}

function placedOn(when) {
  const date = new Date(when);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
  });
}

/** What the customer has paid and what is still to pay, in plain words. */
function paymentSummary(order) {
  const a = order.address || {};
  const advance = Number(a.cod_advance) || 0;
  if (advance > 0) {
    const due = Number(a.cod_due) || Math.max(0, order.totals.grandTotal - advance);
    return {
      label: 'Cash on delivery',
      lines: order.paid || order.advancePaid
        ? [`${formatPrice(advance)} advance paid online`, `${formatPrice(due)} to pay on delivery`]
        : [`${formatPrice(advance)} advance to be paid online`, `${formatPrice(due)} to pay on delivery`],
      due,
    };
  }
  const type = order.paymentType || a.payment;
  if (type === 'cash_on_delivery' || !type) {
    return { label: 'Cash on delivery', lines: [`${formatPrice(order.totals.grandTotal)} to pay on delivery`], due: order.totals.grandTotal };
  }
  return {
    label: PAYMENT_LABEL[type] || 'Online payment',
    lines: [order.paid ? `${formatPrice(order.totals.grandTotal)} paid` : 'Payment being confirmed'],
    due: 0,
  };
}

const STEPS = [
  { icon: CheckCircle2, title: 'Order placed', text: 'We have received your order.' },
  { icon: PhoneCall, title: 'Confirmation call', text: 'Our team calls you to confirm the details.' },
  { icon: Truck, title: 'Shipped', text: 'Your parcel is packed and on its way.' },
  { icon: Home, title: 'Delivered', text: 'At your door, usually in 4 to 7 working days.' },
];

/**
 * Thank-you page shown after an order is placed. `ref` is the sale id for a
 * signed-in buyer, or the guest id for a guest — the same two ways the PHP
 * invoice page is reached.
 */
export default async function OrderPage({ params }) {
  const { ref } = await params;
  const session = await getSession();

  // Guest ids look like "162-9f3a1c4b7e"; a sale id is digits only.
  const isGuestRef = ref.includes('-');
  const order = await getOrder(
    isGuestRef ? { guestId: ref } : { saleId: Number(ref), userId: session?.id },
  );
  if (!order) notFound();

  const brand = await getBrand();
  const address = order.address || {};
  const firstName = String(address.name || '').trim().split(/\s+/)[0];
  const payment = paymentSummary(order);
  const when = placedOn(order.placedAt);
  const whatsappText = encodeURIComponent(`Hi Doctor Fresh! I just placed order ${order.code}. Could you share an update?`);

  return (
    <div className="bg-gradient-to-b from-primary-50/70 to-transparent">
      {/* Meta Pixel Purchase, only for a payment the server has confirmed. */}
      {isPurchaseConfirmed(order) ? (
        <MetaPurchase
          eventId={purchaseEventId(order)}
          value={purchaseValue(order)}
          orderId={String(order.code || order.id)}
          contentIds={order.items.map((i) => String(i.id))}
          numItems={order.items.reduce((n, i) => n + (Number(i.qty) || 1), 0)}
        />
      ) : null}
      <div className="df-container py-10 md:py-14">
        <div className="mx-auto max-w-3xl">
          {/* Thank-you header */}
          <div className="text-center">
            <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-success/10 ring-8 ring-success/5">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-success text-white shadow-lg shadow-success/30">
                <Check size={32} strokeWidth={3} aria-hidden="true" />
              </span>
            </span>
            <h1 className="mt-6 text-[28px] font-bold leading-tight text-ink-900 md:text-[36px]">
              {firstName ? `Thank you, ${firstName}!` : 'Thank you for your order!'}
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-[15.5px] leading-relaxed text-ink-500">
              Your order is confirmed. We have sent the details to your phone
              {address.email ? ' and email' : ''}, and our team will call you on{' '}
              <span className="font-medium text-ink-900">{address.mobile}</span> shortly.
            </p>

            <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-x-6 gap-y-2 rounded-xl border border-line bg-white px-5 py-3 text-[14px] shadow-sm">
              <span className="text-ink-500">
                Order no. <span className="font-semibold text-ink-900">{order.code}</span>
              </span>
              {when ? <span className="text-ink-500">Placed on <span className="font-medium text-ink-900">{when}</span></span> : null}
              <span className="text-ink-500">
                Total <span className="font-semibold text-ink-900">{formatPrice(order.totals.grandTotal)}</span>
              </span>
            </div>
          </div>

          {/* What happens next */}
          <div className="df-card mt-8 p-6 md:p-7">
            <h2 className="text-[17px] font-semibold text-ink-900">What happens next</h2>
            <ol className="mt-5 grid gap-5 sm:grid-cols-4 sm:gap-3">
              {STEPS.map((s, i) => {
                const Icon = s.icon;
                const done = i === 0;
                return (
                  <li key={s.title} className="relative flex gap-3 sm:flex-col sm:items-center sm:text-center">
                    {i < STEPS.length - 1 ? (
                      <span className="absolute left-[19px] top-10 h-[calc(100%-12px)] w-px bg-line sm:left-[calc(50%+24px)] sm:top-5 sm:h-px sm:w-[calc(100%-48px)]" aria-hidden="true" />
                    ) : null}
                    <span className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${done ? 'bg-success text-white' : 'border border-line bg-white text-primary-700'}`}>
                      <Icon size={18} aria-hidden="true" />
                    </span>
                    <span>
                      <span className="block text-[14px] font-semibold text-ink-900">{s.title}</span>
                      <span className="mt-0.5 block text-[13px] leading-snug text-ink-500">{s.text}</span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-5">
            {/* Items and totals */}
            <div className="df-card p-6 md:col-span-3">
              <h2 className="flex items-center gap-2 text-[17px] font-semibold text-ink-900">
                <Package size={18} className="text-primary-700" aria-hidden="true" />
                Your order
              </h2>
              <ul className="mt-5 space-y-4">
                {order.items.map((i) => {
                  const image = lineImage(i);
                  return (
                    <li key={i.rowid || i.id} className="flex items-center gap-4">
                      <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-white">
                        {image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={image} alt="" className="h-full w-full object-contain p-1" loading="lazy" />
                        ) : (
                          <Package size={22} className="text-ink-300" aria-hidden="true" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[14.5px] font-medium leading-snug text-ink-900">{i.name}</span>
                        <span className="mt-0.5 block text-[13px] text-ink-400">{`Qty ${i.qty} · ${formatPrice(i.price)} each`}</span>
                      </span>
                      <span className="shrink-0 text-[14.5px] font-medium text-ink-900">{formatPrice(i.subtotal)}</span>
                    </li>
                  );
                })}
              </ul>

              <dl className="mt-6 space-y-1.5 border-t border-line pt-4 text-[14.5px]">
                <div className="flex justify-between text-ink-500">
                  <dt>Subtotal</dt>
                  <dd>{formatPrice(order.totals.subtotal)}</dd>
                </div>
                {order.totals.tax ? (
                  <div className="flex justify-between text-ink-500">
                    <dt>GST</dt>
                    <dd>{formatPrice(order.totals.tax)}</dd>
                  </div>
                ) : null}
                <div className="flex justify-between text-ink-500">
                  <dt>{Number(address.cod_parcel_charge) ? 'Shipping and COD charge' : 'Shipping'}</dt>
                  <dd>{order.totals.shipping ? formatPrice(order.totals.shipping) : 'Free'}</dd>
                </div>
                <div className="flex justify-between border-t border-line pt-2 text-[16px] font-semibold text-ink-900">
                  <dt>Total</dt>
                  <dd>{formatPrice(order.totals.grandTotal)}</dd>
                </div>
              </dl>
            </div>

            {/* Delivery and payment */}
            <div className="space-y-6 md:col-span-2">
              <div className="df-card p-6">
                <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink-900">
                  <MapPin size={17} className="text-primary-700" aria-hidden="true" />
                  Delivering to
                </h2>
                <p className="mt-3 text-[14px] leading-relaxed text-ink-500">
                  <span className="block font-medium text-ink-900">{address.name}</span>
                  {[address.house_no, address.area].filter(Boolean).join(', ')}
                  <br />
                  {[address.city, address.state].filter(Boolean).join(', ')} {address.c_pincode}
                  <br />
                  {address.mobile}
                </p>
              </div>

              <div className="df-card p-6">
                <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink-900">
                  <Wallet size={17} className="text-primary-700" aria-hidden="true" />
                  Payment
                </h2>
                <p className="mt-3 text-[14px] font-medium text-ink-900">{payment.label}</p>
                <ul className="mt-1 space-y-0.5 text-[14px] text-ink-500">
                  {payment.lines.map((l) => <li key={l}>{l}</li>)}
                </ul>
                {payment.due > 0 ? (
                  <p className="mt-3 rounded-md bg-primary-50 px-3 py-2 text-[13px] text-primary-800">
                    Please keep {formatPrice(payment.due)} ready when your parcel arrives.
                  </p>
                ) : null}
              </div>
            </div>
          </div>

          {order.guestId ? (
            <p className="mt-6 rounded-lg border border-line bg-white px-4 py-3 text-center text-[13.5px] text-ink-500">
              You ordered as a guest. Bookmark this page to check your order later.
            </p>
          ) : null}

          {/* Actions */}
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            {/* Same reference the page was opened with, which the invoice route
                checks the same way this page does. */}
            <Button href={`/api/orders/invoice/${encodeURIComponent(ref)}`} variant="soft">
              <Download size={16} aria-hidden="true" />
              Download invoice
            </Button>
            <Button href="/all-category">Continue shopping</Button>
          </div>

          {/* Help */}
          <div className="df-card mt-8 flex flex-col items-center gap-4 p-6 text-center sm:flex-row sm:justify-between sm:text-left">
            <div>
              <p className="text-[15px] font-semibold text-ink-900">Need help with your order?</p>
              <p className="mt-0.5 text-[13.5px] text-ink-500">
                Quote order no. {order.code}. We reply quickly on WhatsApp.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              {brand.whatsapp ? (
                <Button href={`${brand.whatsapp}?text=${whatsappText}`} variant="outline" target="_blank" rel="noopener noreferrer">
                  <MessageCircle size={16} aria-hidden="true" />
                  WhatsApp us
                </Button>
              ) : null}
              <Button href={`tel:${brand.phoneRaw}`} variant="outline">
                <Phone size={16} aria-hidden="true" />
                Call {brand.phone}
              </Button>
            </div>
          </div>

          <p className="mt-5 text-center text-[13.5px] text-ink-400">
            Thank you for choosing Doctor Fresh.{' '}
            <Link href="/contact" className="text-primary-700 hover:text-primary-800">Contact us</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
