'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Star, Truck, ShieldCheck, Phone, Play, MapPinned, Lock, MessageCircle } from 'lucide-react';
import AddToCartButtons from '@/components/products/AddToCartButtons';
import DeliveryCheck from '@/components/products/DeliveryCheck';
import MobileBuyBar from '@/components/products/MobileBuyBar';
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
  // What fills the big frame: a colour photo, another image, or the video.
  const [media, setMedia] = useState({ type: 'colour' });

  const images = product.images.map(imageUrl);
  const extraImages = images.slice(2); // the features infographic, and any added later
  // What goes in the basket: this bottle, in the colour on screen.
  const chosen = { ...product, colour: colour.name, images: [product.images[colour.image]] };

  function pickColour(c) {
    setColour(c);
    setMedia({ type: 'colour' });
  }

  const mainSrc = media.type === 'image' ? media.src : images[colour.image];
  const thumb = (active) =>
    `relative aspect-square overflow-hidden rounded-xl border-2 bg-white transition ${active ? 'border-primary-700' : 'border-line hover:border-line-strong'}`;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-12">
      {/* ------------------------------------------------------------ gallery */}
      <div className="lg:sticky lg:top-[122px] lg:self-start">
        <div className="relative aspect-square overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-line">
          {media.type === 'video' ? (
            <video
              src={product.videoUrl}
              poster={images[0]}
              controls
              autoPlay
              playsInline
              className="h-full w-full bg-black object-contain"
            />
          ) : (
            <>
              <Image
                key={mainSrc}
                src={mainSrc}
                alt={`${product.name} – ${media.type === 'colour' ? colour.name : 'features'}`}
                fill
                priority
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="object-contain"
              />
            </>
          )}
        </div>

        <div className="mt-3 grid grid-cols-4 gap-3 sm:grid-cols-5">
          {COLOURS.map((c) => (
            <button key={c.id} type="button" onClick={() => pickColour(c)} aria-label={`${c.name} photo`} className={thumb(media.type === 'colour' && colour.id === c.id)}>
              <Image src={images[c.image]} alt="" fill sizes="120px" className="object-contain" />
            </button>
          ))}
          {extraImages.map((src) => (
            <button key={src} type="button" onClick={() => setMedia({ type: 'image', src })} aria-label="Features image" className={thumb(media.type === 'image' && media.src === src)}>
              <Image src={src} alt="" fill sizes="120px" className="object-cover" />
            </button>
          ))}
          {product.videoUrl ? (
            <button type="button" onClick={() => setMedia({ type: 'video' })} aria-label="Play product video" className={`${thumb(media.type === 'video')} bg-ink-900`}>
              <Image src={images[0]} alt="" fill sizes="120px" className="object-contain opacity-50" />
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-ink-900 shadow">
                  <Play size={17} className="ml-0.5 fill-current" aria-hidden="true" />
                </span>
              </span>
            </button>
          ) : null}
        </div>
      </div>

      {/* ------------------------------------------------------------ buy box */}
      <div className="min-w-0 lg:pr-8">
        <p className="text-[13px] font-semibold uppercase tracking-wider text-primary-700">Doctor Fresh</p>
        <h1 className="mt-1 text-[26px] font-bold leading-tight tracking-tight text-ink-900 md:text-[34px]">
          {product.name}
        </h1>
        <p className="mt-1.5 text-[15.5px] text-ink-500">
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
        <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-line pt-4">
          <span className="text-[34px] font-bold leading-none text-ink-900">{formatPrice(product.price)}</span>
          {product.mrp > product.price ? (
            <>
              <span className="text-[17px] text-ink-400 line-through">{formatPrice(product.mrp)}</span>
              <span className="rounded-md bg-[#fff1e8] px-2 py-0.5 text-[14px] font-semibold text-[#c2410c]">
                Save {formatPrice(product.mrp - product.price)}
              </span>
            </>
          ) : null}
        </div>
        <p className="mt-1 text-[13px] text-ink-400">Inclusive of all taxes · Free shipping across India</p>

        {/* colour */}
        <fieldset className="mt-6">
          <legend className="text-[14px] font-semibold text-ink-900">
            Colour: <span className="font-normal text-ink-500">{colour.name}</span>
          </legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {COLOURS.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => pickColour(c)}
                aria-pressed={colour.id === c.id}
                className={`flex items-center gap-2 rounded-full border-2 py-1.5 pl-1.5 pr-4 text-[14px] font-medium transition ${colour.id === c.id ? 'border-primary-700 bg-primary-50 text-primary-800' : 'border-line-strong text-ink-700 hover:border-primary-400'}`}
              >
                <span className="h-7 w-7 rounded-full border border-black/10" style={{ background: c.swatch }} />
                {c.name}
              </button>
            ))}
          </div>
        </fieldset>

        <div id="buy-actions" className="mt-6">
          <AddToCartButtons product={chosen} layout="detail" strongBuy />
        </div>

        <div className="mt-4">
          <DeliveryCheck installation={false} />
        </div>

        {whatsapp ? (
          <a
            href={`${whatsapp}?text=${encodeURIComponent(`Hi, I have a question about the ${BOTTLE.name}.`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-line px-4 py-3 text-[14px] font-medium text-ink-700 transition-colors hover:border-line-strong hover:text-primary-700"
          >
            <MessageCircle size={16} aria-hidden="true" /> Questions? Chat with a water expert on WhatsApp
          </a>
        ) : null}
        <a
          href={`tel:${PHONE}`}
          className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-line px-4 py-3 text-[14px] font-medium text-ink-700 transition-colors hover:border-line-strong hover:text-primary-700"
        >
          <Phone size={16} aria-hidden="true" /> Or call {PHONE}
        </a>

        <ul className="mt-6 grid grid-cols-2 gap-3 border-t border-line pt-5 sm:grid-cols-4">
          {[
            { icon: Truck, text: 'Free shipping' },
            { icon: ShieldCheck, text: 'NSF certified' },
            { icon: MapPinned, text: 'Made in India' },
            { icon: Lock, text: 'Secure checkout' },
          ].map(({ icon: Icon, text }) => (
            <li key={text} className="flex flex-col items-center gap-1.5 text-center text-[12.5px] text-ink-700">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-50 text-primary-700">
                <Icon size={19} aria-hidden="true" />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </div>

      <MobileBuyBar product={chosen} strongBuy />
    </div>
  );
}
