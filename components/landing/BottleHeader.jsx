'use client';

import Image from 'next/image';
import { ShoppingCart } from 'lucide-react';
import Link from '@/components/common/NavLink';
import { useCart } from '@/components/cart/CartProvider';

const LINKS = [
  ['#why', 'Why Doctor Fresh'],
  ['#how', 'How It Works'],
  ['#specs', 'Specifications'],
  ['#reviews', 'Reviews'],
  ['#faq', 'FAQs'],
];

/**
 * The bottle page's own header, in place of the shop's: it leads around this
 * page and to the cart, not off to purifiers. On a phone the section links are
 * dropped and the logo, cart and order button stay.
 */
export default function BottleHeader({ logo }) {
  const { count } = useCart();

  return (
    <header className="sticky top-0 z-50 border-b border-[#dcebf8] bg-white/95 backdrop-blur">
      <div className="df-container flex h-14 items-center justify-between gap-2 sm:gap-4 lg:h-16">
        <Link href="/" aria-label="Doctor Fresh home" className="shrink-0">
          <Image src={logo} alt="Doctor Fresh" width={180} height={38} priority className="h-[27px] w-auto min-[380px]:h-8 lg:h-9" />
        </Link>

        <nav aria-label="On this page" className="hidden items-center gap-7 lg:flex">
          {LINKS.map(([href, label]) => (
            <a key={href} href={href} className="text-[15px] font-medium text-[#0b1f4f] transition-colors hover:text-[#0b6fa8]">{label}</a>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-4">
          <Link href="/cart" aria-label={`Cart, ${count} item${count === 1 ? '' : 's'}`} className="relative flex h-11 w-11 items-center justify-center text-[#0b1f4f] hover:text-[#0b6fa8]">
            <ShoppingCart size={22} aria-hidden="true" />
            {count ? (
              <span className="absolute right-0.5 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#0b5fa5] px-1 text-[11.5px] font-bold text-white">{count}</span>
            ) : null}
          </Link>
          <a href="#buy" className="inline-flex h-10 items-center whitespace-nowrap rounded-full bg-[#0b2a5b] px-4 sm:px-5 text-[14.5px] font-semibold text-white transition-colors hover:bg-[#123d80]">Order Now</a>
        </div>
      </div>
    </header>
  );
}
