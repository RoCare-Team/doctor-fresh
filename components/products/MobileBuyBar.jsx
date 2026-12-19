'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShoppingCart, Check } from 'lucide-react';
import { useCart } from '@/components/cart/CartProvider';
import SignInPrompt from '@/components/auth/SignInPrompt';
import { whenSession } from '@/lib/useSession';
import { formatPrice } from '@/lib/utils';

/**
 * The bar shop apps keep on the bottom edge of a product page: once the real
 * buttons have scrolled away, buying stays one tap away. It only appears on
 * phones, and only after the buy box has left the screen, so the page still
 * leads with the full buy box.
 */
export default function MobileBuyBar({ product, watch = 'buy-actions', strongBuy = false }) {
  const { add, has } = useCart();
  const router = useRouter();
  const [show, setShow] = useState(false);
  const [askSignIn, setAskSignIn] = useState(false);
  // The same answer the buy box above gives — straight from the basket.
  const added = has(product);

  useEffect(() => {
    const target = document.getElementById(watch);
    if (!target) return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => setShow(!entry.isIntersecting && entry.boundingClientRect.top < 0),
      { threshold: 0 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [watch]);

  if (!product.price || product.inStock === false) return null;

  function handleAdd() {
    if (added) {
      router.push('/cart');
      return;
    }
    add(product, 1);
  }

  async function handleBuyNow() {
    add(product, 1);
    if (await whenSession()) {
      router.push('/cart-checkout');
      return;
    }
    setAskSignIn(true);
  }

  return (
    <>
      <SignInPrompt open={askSignIn} onClose={() => setAskSignIn(false)} next="/cart-checkout" />
      <div
        id="mobile-buy-bar"
        data-show={show}
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white px-3 py-2.5 shadow-[0_-6px_20px_-12px_rgb(15_23_42/0.25)] transition-transform duration-200 lg:hidden ${
          show ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <div className="min-w-0 shrink">
            <p className="truncate text-[15px] font-bold leading-tight text-ink-900">
              {formatPrice(product.price)}
            </p>
            {product.mrp > product.price ? (
              <p className="text-[11.5px] leading-tight text-ink-400">
                <span className="line-through">{formatPrice(product.mrp)}</span>
                {product.discountPercent ? (
                  <span className="ml-1 font-semibold text-success">{product.discountPercent}% off</span>
                ) : null}
              </p>
            ) : null}
          </div>

          <button
            type="button"
            onClick={handleAdd}
            className={`inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border text-[14px] font-semibold transition-colors ${
              added
                ? 'border-success/25 bg-[#eaf6f0] text-success hover:border-success hover:bg-success hover:text-white'
                : 'border-primary-200 bg-white text-primary-700 hover:border-brand-600 hover:bg-brand-600 hover:text-white'
            }`}
          >
            {added ? <Check size={16} aria-hidden="true" /> : <ShoppingCart size={16} aria-hidden="true" />}
            {added ? 'Added' : 'Add to Cart'}
          </button>

          <button
            type="button"
            onClick={handleBuyNow}
            className={`inline-flex h-11 flex-1 items-center justify-center rounded-lg text-[14px] font-semibold transition-colors ${
              strongBuy
                ? 'bg-[#c2410c] text-white hover:bg-[#9a3412] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-700'
                : 'border border-primary-200 bg-primary-50 text-primary-700 hover:border-brand-600 hover:bg-brand-600 hover:text-white active:bg-brand-700'
            }`}
          >
            Buy Now
          </button>
        </div>
      </div>
    </>
  );
}
