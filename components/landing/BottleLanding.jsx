'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Star, Truck, ShieldCheck, Phone, Play, MapPinned, Lock, MessageCircle } from 'lucide-react';
import AddToCartButtons from '@/components/products/AddToCartButtons';
import DeliveryCheck from '@/components/products/DeliveryCheck';
import MobileBuyBar from '@/components/products/MobileBuyBar';
import BottleQuickCheckout from '@/components/landing/BottleQuickCheckout';
import { BOTTLE } from '@/data/bottle';
import { formatPrice, imageUrl } from '@/lib/utils';

const PHONE = '9311587716';

const COLOURS = BOTTLE.colours;

function Stars({ value, size = 16 }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} className={i <= Math.round(value) ? 'fill-warning text-warning' : 'fill-line text-line'} />
      ))}
    </span>
  );
}

/** Gallery and buy box for the bottle landing page. */
export default function BottleLanding({ product, whatsapp }) {
  const [colour, setColour] = useState(COLOURS[0]);
  // Buy Now opens the quick checkout with this many bottles; null is closed.
  const [buyQty, setBuyQty] = useState(null);
  const track = useRef(null);
  const video = useRef(null);

  const images = product.images.map(imageUrl);
  // One slide per colour, then the other photos, then the video.
  const slides = [
    ...COLOURS.map((c) => ({ type: 'colour', colour: c, src: images[c.image], label: `${c.name} photo` })),
    ...images.slice(COLOURS.length).map((src) => ({ type: 'image', src, label: 'Features image' })),
    ...(product.videoUrl ? [{ type: 'video', src: images[0], label: 'Product video' }] : []),
  ];
  const [slide, setSlide] = useState(0);
  // What goes in the basket: this bottle, in the colour on screen.
  const chosen = { ...product, colour: colour.name, images: [product.images[colour.image]] };

  /** Settles on a slide; a colour's own photo selects that colour. */
  function settle(index) {
    setSlide(index);
    if (slides[index].type === 'colour') setColour(slides[index].colour);
    if (slides[index].type !== 'video') video.current?.pause();
  }

  function goTo(index) {
    settle(index);
    track.current.scrollTo({ left: index * track.current.clientWidth, behavior: 'smooth' });
  }

  // A swipe is read once it has come to rest, not on every slide it passes.
  const settleRef = useRef(settle);
  settleRef.current = settle;
  useEffect(() => {
    const el = track.current;
    let timer;
    const onScroll = () => {
      clearTimeout(timer);
      timer = setTimeout(() => settleRef.current(Math.round(el.scrollLeft / el.clientWidth)), 120);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => { clearTimeout(timer); el.removeEventListener('scroll', onScroll); };
  }, []);

  const thumb = (active) =>
    `relative aspect-square overflow-hidden rounded-xl border-2 bg-white transition ${active ? 'border-primary-700' : 'border-line hover:border-line-strong'}`;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-10">
      {/* ------------------------------------------------------------ gallery */}
      <div className="lg:flex lg:flex-row-reverse lg:gap-3 lg:self-start">
        <div className="relative min-w-0 lg:flex-1">
          <div
            ref={track}
            className="flex aspect-[6/5] snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-2xl bg-white shadow-sm ring-1 ring-line [scrollbar-width:none] sm:aspect-[3/2] lg:aspect-auto lg:h-[500px] [&::-webkit-scrollbar]:hidden"
          >
            {slides.map((item, i) => (
              <div key={item.label} className="relative h-full w-full shrink-0 snap-center">
                {item.type === 'video' ? (
                  <video ref={video} src={product.videoUrl} poster={item.src} controls playsInline preload="none" className="h-full w-full bg-black object-contain" />
                ) : (
                  <Image
                    src={item.src}
                    alt={`${product.name} – ${item.type === 'colour' ? item.colour.name : 'features'}`}
                    fill
                    priority={i === 0}
                    sizes="(min-width: 1024px) 50vw, 100vw"
                    className="object-contain"
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Dots on a phone, thumbnails where there is room for them. */}
        <div className="mt-1 flex justify-center sm:hidden">
          {slides.map((item, i) => (
            <button key={item.label} type="button" onClick={() => goTo(i)} aria-label={`Show ${item.label}`} aria-current={slide === i} className="flex h-8 items-center px-1.5">
              <span className={`h-2 rounded-full transition-all ${slide === i ? 'w-6 bg-[#0b2a5b]' : 'w-2 bg-line-strong'}`} />
            </button>
          ))}
        </div>
        <div className="mt-3 hidden gap-3 sm:grid sm:grid-cols-6 lg:mt-0 lg:w-[76px] lg:shrink-0 lg:auto-rows-min lg:grid-cols-1">
          {slides.map((item, i) => (
            <button key={item.label} type="button" onClick={() => goTo(i)} aria-label={`Show ${item.label}`} className={thumb(slide === i)}>
              <Image src={item.src} alt="" fill sizes="120px" className={item.type === 'image' ? 'object-cover' : `object-contain ${item.type === 'video' ? 'opacity-50' : ''}`} />
              {item.type === 'video' ? (
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-ink-900 shadow">
                    <Play size={16} className="ml-0.5 fill-current" aria-hidden="true" />
                  </span>
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </div>

      {/* ------------------------------------------------------------ buy box */}
      <div className="min-w-0 lg:pr-8">
        <p className="hidden text-[13px] font-semibold uppercase tracking-wider text-primary-700 sm:block">Doctor Fresh</p>
        <h1 className="mt-1 font-[family-name:var(--font-bottle-serif)] text-[23px] font-bold leading-tight text-[#0b1f4f] sm:text-[26px] xl:text-[31px]">
          {product.name}
        </h1>
        <p className="mt-1 text-[14.5px] leading-snug text-ink-500 sm:mt-1.5 sm:text-[15.5px]">
          {BOTTLE.tagline}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          {product.rating ? (
            <a href="#reviews" className="inline-flex items-center gap-2 text-[14px] text-ink-500 hover:text-primary-800">
              <Stars value={product.rating} />
              <span className="font-semibold text-ink-900">{product.rating.toFixed(1)}</span>
              {product.reviewCount ? <span>({product.reviewCount} ratings)</span> : null}
            </a>
          ) : null}
          <span className={`inline-flex items-center gap-1.5 text-[14px] font-semibold ${product.inStock ? 'text-success' : 'text-danger'}`}>
            <span className={`h-2 w-2 rounded-full ${product.inStock ? 'bg-success' : 'bg-danger'}`} aria-hidden="true" />
            {product.inStock ? 'In Stock' : 'Currently out of stock'}
          </span>
        </div>

        {/* price */}
        <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-line pt-3">
          <span className="text-[30px] font-bold leading-none text-ink-900">{formatPrice(product.price)}</span>
          {product.mrp > product.price ? (
            <>
              <span className="text-[17px] text-ink-400 line-through">{formatPrice(product.mrp)}</span>
              <span className="rounded-md bg-[#fff1e8] px-2 py-0.5 text-[14px] font-semibold text-[#c2410c]">
                {product.discountPercent}% OFF
              </span>
            </>
          ) : null}
        </div>
        <p className="mt-1 text-[13px] text-ink-400">
          {product.mrp > product.price ? <span className="font-semibold text-[#c2410c]">You save {formatPrice(product.mrp - product.price)} · </span> : null}
          Inclusive of all taxes · Free shipping across India
        </p>

        {/* colour */}
        <fieldset className="mt-4">
          <legend className="text-[14px] font-semibold text-ink-900">
            Colour: <span className="font-normal text-ink-500">{colour.name}</span>
          </legend>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {COLOURS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => goTo(COLOURS.indexOf(c))}
                aria-pressed={colour.id === c.id}
                className={`flex min-h-11 items-center gap-2 rounded-full border-2 py-1.5 pl-1.5 pr-4 text-[14px] font-medium transition ${colour.id === c.id ? 'border-primary-700 bg-primary-50 text-primary-800' : 'border-line-strong text-ink-700 hover:border-primary-400'}`}
              >
                <span className="h-7 w-7 rounded-full border border-black/10" style={{ background: c.swatch }} />
                {c.name}
              </button>
            ))}
          </div>
        </fieldset>

        <div id="buy-actions" className="mt-4">
          <AddToCartButtons product={chosen} layout="detail" strongBuy onBuyNow={setBuyQty} />
        </div>

        <div className="mt-3">
          <DeliveryCheck installation={false} />
        </div>

        <p className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[14px] text-ink-500">
          Questions?
          {whatsapp ? (
            <a
              href={`${whatsapp}?text=${encodeURIComponent(`Hi, I have a question about the ${BOTTLE.name}.`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-medium text-ink-700 hover:text-primary-700"
            >
              <MessageCircle size={16} aria-hidden="true" /> WhatsApp us
            </a>
          ) : null}
          <a href={`tel:${PHONE}`} className="inline-flex items-center gap-1.5 font-medium text-ink-700 hover:text-primary-700">
            <Phone size={16} aria-hidden="true" /> Call {PHONE}
          </a>
        </p>

        <ul className="mt-4 grid grid-cols-4 gap-2 border-t border-line pt-4">
          {[
            { icon: Truck, text: 'Free shipping' },
            { icon: ShieldCheck, text: 'NSF certified' },
            { icon: MapPinned, text: 'Made in India' },
            { icon: Lock, text: 'Secure checkout' },
          ].map(({ icon: Icon, text }) => (
            <li key={text} className="flex flex-col items-center gap-1 text-center text-[12.5px] leading-tight text-ink-700">
              <span className="text-primary-700">
                <Icon size={19} aria-hidden="true" />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </div>

      <MobileBuyBar product={chosen} strongBuy onBuyNow={setBuyQty} />
      <BottleQuickCheckout open={buyQty !== null} onClose={() => setBuyQty(null)} product={chosen} qty={buyQty || 1} />
    </div>
  );
}
