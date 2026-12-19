'use client';

import { useState } from 'react';
import Link from '@/components/common/NavLink'; // no prefetch until hovered
import { useRouter } from 'next/navigation';
import { Minus, Plus, Trash2, ShoppingBag } from 'lucide-react';
import { useCart, lineKey } from './CartProvider';
import Button from '@/components/common/Button';
import SafeImage from '@/components/common/SafeImage';
import SignInPrompt from '@/components/auth/SignInPrompt';
import { whenSession } from '@/lib/useSession';
import { formatPrice } from '@/lib/utils';

export default function CartView() {
  const { items, ready, subtotal, mrpTotal, savings, setQty, remove } = useCart();
  const router = useRouter();
  const [askSignIn, setAskSignIn] = useState(false);

  /** An order belongs to an account, so the ask happens here rather than at the end. */
  async function goToCheckout() {
    if (await whenSession()) {
      router.push('/cart-checkout');
      return;
    }
    setAskSignIn(true);
  }

  if (!ready) {
    return <div className="h-40 animate-pulse rounded-[14px] bg-surface-muted" />;
  }

  if (!items.length) {
    return (
      <div className="rounded-[14px] border border-dashed border-line-strong bg-surface-muted px-6 py-16 text-center">
        <ShoppingBag size={34} className="mx-auto text-ink-300" aria-hidden="true" />
        <h2 className="mt-4 text-lg font-semibold text-ink-900">Your cart is empty</h2>
        <p className="mt-1.5 text-[14.5px] text-ink-400">
          Browse water purifiers, softeners and spare parts to get started.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <Button href="/category/water-purifier">Shop water purifiers</Button>
          <Button href="/all-category" variant="outline">All categories</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
      <div className="space-y-3">
        {items.map((item) => (
          <article key={lineKey(item)} className="df-card overflow-hidden">
          <div className="flex gap-4 p-4">
            <Link href={item.url} className="relative h-20 w-20 shrink-0 overflow-hidden rounded border border-line sm:h-24 sm:w-24">
              <SafeImage
                src={item.image}
                fill
                sizes="96px"
                className="object-contain p-1.5"
              />
            </Link>

            <div className="flex min-w-0 flex-1 flex-col">
              <h2 className="text-[15px] font-medium leading-snug text-ink-900">
                <Link href={item.url} className="transition-colors hover:text-primary-800">
                  {item.name}
                </Link>
              </h2>

              <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-[14px]">
                <span className="font-semibold text-ink-900">{formatPrice(item.price)}</span>
                {item.mrp > item.price ? (
                  <span className="text-ink-400 line-through">{formatPrice(item.mrp)}</span>
                ) : null}
                {item.unit ? <span className="text-ink-400">{item.unit}</span> : null}
              </p>

              <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-3">
                <div className="inline-flex h-9 items-center rounded-md border border-line-strong">
                  <button
                    type="button"
                    onClick={() => setQty(lineKey(item), item.qty - 1)}
                    aria-label={`Decrease quantity of ${item.name}`}
                    className="flex h-full w-9 items-center justify-center text-ink-500 transition-colors hover:text-primary-800"
                  >
                    <Minus size={14} aria-hidden="true" />
                  </button>
                  <span className="w-9 border-x border-line-strong text-center text-[14px] leading-9">{item.qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty(lineKey(item), item.qty + 1)}
                    aria-label={`Increase quantity of ${item.name}`}
                    className="flex h-full w-9 items-center justify-center text-ink-500 transition-colors hover:text-primary-800"
                  >
                    <Plus size={14} aria-hidden="true" />
                  </button>
                </div>

                <span className="text-[15px] font-semibold text-ink-900">
                  {formatPrice(item.price * item.qty)}
                </span>
              </div>
            </div>
          </div>

          {/* Removing gets its own strip along the bottom of the line, the way
              shop apps do it: a proper tap target in its own colour, instead
              of small grey text squeezed in beside the price. */}
          <div className="flex border-t border-line sm:justify-end">
            <button
              type="button"
              onClick={() => remove(lineKey(item))}
              aria-label={`Remove ${item.name} from cart`}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 text-[14px] font-medium text-danger transition-colors hover:bg-danger/5 active:bg-danger/10 sm:h-10 sm:flex-none sm:px-5"
            >
              <Trash2 size={16} aria-hidden="true" />
              Remove
            </button>
          </div>
          </article>
        ))}

        <div className="pt-2">
          <Button href="/all-category" variant="outline">
            Continue shopping
          </Button>
        </div>
      </div>

      <aside className="lg:sticky lg:top-[122px] lg:self-start">
        <div className="df-card p-5">
          <h2 className="text-[16px] font-semibold text-ink-900">Order summary</h2>

          <dl className="mt-4 space-y-2.5 text-[14.5px]">
            <div className="flex justify-between">
              <dt className="text-ink-400">Item total (MRP)</dt>
              <dd className="text-ink-700">{formatPrice(mrpTotal)}</dd>
            </div>
            {savings > 0 ? (
              <div className="flex justify-between">
                <dt className="text-ink-400">Discount</dt>
                <dd className="text-success">− {formatPrice(savings)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between">
              <dt className="text-ink-400">Shipping</dt>
              <dd className="text-success">Free</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-3 text-[16px] font-semibold text-ink-900">
              <dt>Subtotal</dt>
              <dd>{formatPrice(subtotal)}</dd>
            </div>
          </dl>

          <SignInPrompt open={askSignIn} onClose={() => setAskSignIn(false)} next="/cart-checkout" />

          <Button type="button" onClick={goToCheckout} size="lg" full className="mt-5">
            Proceed to checkout
          </Button>

          <p className="mt-3 text-center text-[13px] text-ink-400">
            Free installation included on water purifiers
          </p>
        </div>
      </aside>
    </div>
  );
}
