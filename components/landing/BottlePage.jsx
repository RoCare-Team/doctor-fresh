import Image from 'next/image';
import { Caveat, Source_Serif_4 } from 'next/font/google';
import Link from '@/components/common/NavLink';
import { notFound } from 'next/navigation';
import {
  Droplets, Gauge, GlassWater, Filter, ChevronRight, ArrowRight, Gift, Star, BadgeCheck, Check, X,
} from 'lucide-react';
import BottleFooter from '@/components/landing/BottleFooter';
import BottleHeader from '@/components/landing/BottleHeader';
import BottleLanding from '@/components/landing/BottleLanding';
import OfferCountdown from '@/components/landing/OfferCountdown';
import Accordion from '@/components/common/Accordion';
import sampleBottleReviews from '@/data/sample-bottle-reviews';
import ReviewSlider from '@/components/landing/ReviewSlider';
import ReviewForm from '@/components/products/ReviewForm';
import { BOTTLE } from '@/data/bottle';
import { getBrand, getProductById } from '@/lib/catalog';
import { absoluteUrl, formatPrice, imageUrl, SITE_URL } from '@/lib/utils';

/**
 * Single-product landing page for the alkaline bottle. Price, stock, photos,
 * video and customer reviews come from catalogue product 1683; the words come
 * from data/bottle.js. It links to no other product.
 */
export const PRODUCT_ID = BOTTLE.id;
export const PATH = BOTTLE.path;

// This page's own look: navy serif headings, a handwritten accent, gold buttons.
const serif = Source_Serif_4({ subsets: ['latin'], weight: ['600', '700'], display: 'swap', variable: '--font-bottle-serif' });
const script = Caveat({ subsets: ['latin'], weight: ['700'], display: 'swap', variable: '--font-bottle-script' });
const SERIF = 'font-[family-name:var(--font-bottle-serif)] font-bold text-[#0b1f4f]';
const H2 = 'text-[24px] leading-tight md:text-[30px]';
const PILL = 'inline-flex h-12 items-center justify-center gap-2 rounded-full px-7 text-[16px] font-semibold transition-colors';
const GOLD = 'bg-[#f0c766] text-[#0b1f4f] hover:bg-[#f7d88c]';

const BENEFITS = [
  { icon: Droplets, title: 'Minerals back', text: 'Adds calcium, magnesium, potassium and sodium to RO water.' },
  { icon: Gauge, title: 'Higher pH', text: 'Alkaline media raises the pH of purified water.' },
  { icon: Filter, title: 'Fresher taste', text: 'Carbon reduces odour and improves taste.' },
  { icon: GlassWater, title: 'Pure glass', text: 'Food-grade, BPA-free glass body. NSF certified.' },
];

/** true = yes, false = no, anything else is shown as written. */
const COMPARE = [
  { label: 'Adds minerals', values: [true, false, false] },
  { label: 'Raises pH', values: [true, false, false] },
  { label: 'Carbon filter', values: [true, false, false] },
  { label: 'Glass body', values: [true, false, false] },
];

const STEPS = [
  { title: 'Fill', text: 'Fill with RO or purified water at home, office or on the go.' },
  { title: 'Filter', text: 'The steel cartridge passes it through carbon and alkaline media.' },
  { title: 'Mineralise', text: 'Essential minerals and a higher pH are added back in.' },
  { title: 'Sip', text: 'Fresh, great-tasting alkaline water, wherever you are.' },
];

function ReviewStars({ value, size = 15 }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} aria-hidden="true" className={i <= Math.round(value) ? 'fill-warning text-warning' : 'fill-line text-line'} />
      ))}
    </span>
  );
}

function CompareValue({ value }) {
  if (value === true) return <span className="inline-flex items-center gap-1 font-semibold text-success"><Check size={16} aria-hidden="true" /> Yes</span>;
  if (value === false) return <span className="inline-flex items-center gap-1 text-ink-400"><X size={16} aria-hidden="true" /> No</span>;
  return value;
}

/** How many of the shown reviews gave each star. */
function RatingBreakdown({ reviews }) {
  return (
    <ul className="w-full max-w-[300px] space-y-1.5">
      {[5, 4, 3, 2, 1].map((star) => {
        const count = reviews.filter((r) => Math.round(r.rating) === star).length;
        return (
          <li key={star} className="flex items-center gap-2 text-[13px] text-ink-500">
            <span className="w-7 shrink-0">{star}★</span>
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-line">
              <span className="block h-full rounded-full bg-warning" style={{ width: `${(count / reviews.length) * 100}%` }} />
            </span>
            <span className="w-5 shrink-0 text-right">{count}</span>
          </li>
        );
      })}
    </ul>
  );
}

function ReviewCard({ review }) {
  return (
    <article className="flex h-full flex-col rounded-2xl bg-white p-5 shadow-sm ring-1 ring-line">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-100 text-[15px] font-bold text-primary-800">
          {review.author.charAt(0)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-[14.5px] font-semibold text-ink-900">{review.author}</p>
          <p className="flex items-center gap-1 text-[12.5px] text-ink-400">
            {review.city ? <span>{review.city}</span> : null}
            {review.verified ? (
              <span className="inline-flex items-center gap-1 text-success">
                <BadgeCheck size={13} aria-hidden="true" /> Certified Buyer
              </span>
            ) : null}
          </p>
        </div>
      </div>
      <div className="mt-3"><ReviewStars value={review.rating} /></div>
      {review.title ? <h3 className="mt-2 text-[15.5px] font-bold text-ink-900">{review.title}</h3> : null}
      <p className="mt-1 text-[14px] leading-relaxed text-ink-500">{review.text}</p>
    </article>
  );
}

/**
 * `showSampleReviews` adds the placeholder reviews from
 * data/sample-bottle-reviews.js. Only two callers set it: local development,
 * and the key-protected, noindexed /personalised-water-bottle/preview route
 * used to show the design internally. The public page never does.
 */
export default async function BottlePage({ showSampleReviews = false }) {
  const product = await getProductById(PRODUCT_ID);
  if (!product) notFound();

  const brand = await getBrand();
  const images = product.images.map(imageUrl);
  // Rounded down, so the page never claims more than the real saving.
  const discountPercent = BOTTLE.mrp > product.price ? Math.floor(((BOTTLE.mrp - product.price) / BOTTLE.mrp) * 100) : 0;
  // Only a real deadline is shown to shoppers. The private preview and local
  // development get a two-hour stand-in, so the design can be judged.
  const sampleTimer = !BOTTLE.offerEndsAt && showSampleReviews;
  const offerEndsAt = sampleTimer ? new Date(Date.now() + 2 * 3_600_000).toISOString() : BOTTLE.offerEndsAt;
  const newYear = Date.now() < new Date(BOTTLE.newYearUntil).getTime();
  const { faqs, specs } = BOTTLE;
  // Real reviews first; placeholders only in local development.
  const reviewCards = [
    ...product.reviews,
    ...(showSampleReviews ? sampleBottleReviews : []),
  ];

  // The catalogue fills in a stand-in rating for products nobody has rated.
  // That is never shown here: the score is either counted from customers or,
  // in the private design preview, worked out from the sample reviews.
  let rating = null;
  let reviewCount = 0;
  if (showSampleReviews) {
    reviewCount = reviewCards.length;
    rating = Math.round((reviewCards.reduce((n, r) => n + r.rating, 0) / reviewCount) * 10) / 10;
  } else if (product.ratingIsReal) {
    ({ rating, reviewCount } = product);
  }

  // Only what the buy box needs crosses to the browser.
  const buyProduct = {
    id: product.id,
    name: BOTTLE.name,
    slug: product.slug,
    url: PATH,
    images: product.images,
    price: product.price,
    mrp: BOTTLE.mrp,
    discountPercent,
    unit: product.unit,
    maxQty: product.maxQty,
    inStock: product.inStock,
    rating,
    reviewCount,
    videoUrl: product.videoUrl,
  };

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: BOTTLE.name,
    image: product.images.map((i) => absoluteUrl(imageUrl(i))),
    description: BOTTLE.description,
    sku: String(product.id),
    brand: { '@type': 'Brand', name: 'Doctor Fresh' },
    ...(product.ratingIsReal
      ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: product.rating, reviewCount: product.reviewCount } }
      : {}),
    offers: {
      '@type': 'Offer',
      url: `${SITE_URL}${PATH}`,
      priceCurrency: 'INR',
      price: product.price,
      availability: product.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  };

  return (
    <>
      {/* A stand-alone landing page: its own header and footer in place of the site's. First in the page so
          the site header never flashes up. On a phone the floating contact buttons wait
          until the buy box is past, so they never sit on Buy Now, and only WhatsApp floats: the call link is in the
          buy box and the footer. */}
      <style>{'.site-header, #main + footer { display: none; } @media (max-width: 1023px) { body:has(#mobile-buy-bar[data-show="false"]) .contact-dock { display: none; } .contact-dock a[href^="tel:"] { display: none; } }'}</style>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <div className={`${serif.variable} ${script.variable} bg-white`}>
        <BottleHeader logo={imageUrl(brand?.logo || '/images/logo2-trimmed.png')} />

        {/* ------------------------------------------------------------ hero */}
        <section className="relative flex flex-col overflow-hidden bg-gradient-to-b from-[#d3ebfd] to-[#b5e0fc] lg:block lg:h-[clamp(430px,33vw,600px)]">
          {/* The banner fills the width, blurred, behind a sharp copy that shows
              both bottles whole: a shallow hero would otherwise cut them off. */}
          <img src="/images/bottle/hero-desktop.webp" alt="" width="1671" height="941" className="absolute inset-0 hidden h-full w-full scale-110 object-cover object-left blur-xl lg:block" />
          <div className="relative z-10 lg:absolute lg:inset-0">
            <div className="df-container flex h-full items-center pt-5 lg:pt-0">
              <div className="w-full text-center lg:w-[44%] lg:text-left">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#d9b25f] bg-[#fff6df] px-3.5 py-1 text-[13px] font-semibold text-[#0b1f4f]">
                  <Gift size={15} aria-hidden="true" /> {newYear ? 'New Year Gifting 2027' : 'Perfect for Gifting'}
                </span>
                <p className={`${SERIF} mt-2.5 text-[34px] leading-[1.08] sm:text-[46px] xl:text-[54px]`}>
                  Hydrate Better,<br />Live <span className="text-[#0b6fa8]">Fresher</span>
                </p>
                <p className="mx-auto mt-2 max-w-[330px] text-[15px] leading-snug text-balance sm:mt-3 sm:max-w-[420px] sm:text-[15.5px] sm:leading-relaxed text-[#1f3764] lg:mx-0 xl:text-[17px]">
                  {newYear ? 'Start 2027 with mineral-rich alkaline water, wherever you go.' : BOTTLE.tagline}
                </p>
                <a href="#buy" className={`${PILL} mt-4 bg-[#0b2a5b] text-white hover:bg-[#123d80] sm:mt-5`}>
                  Choose Your Bottle <ArrowRight size={18} aria-hidden="true" />
                </a>
                <p className="mt-2 text-[14px] font-medium text-[#0b1f4f]">{formatPrice(product.price)} · Cash on delivery available</p>
              </div>
            </div>
          </div>
          <picture className="mt-1 block sm:-mt-4 lg:absolute lg:inset-y-0 lg:right-0 lg:mt-0">
            <source media="(min-width: 640px)" srcSet="/images/bottle/hero-desktop.webp" width="1671" height="941" />
            <img
              src="/images/bottle/hero-phone.webp"
              alt="Doctor Fresh alkaline glass bottles in Ocean Blue and Midnight Black"
              width="1020"
              height="820"
              fetchPriority="high"
              className="w-full object-cover max-sm:h-auto sm:max-lg:aspect-[2/1] max-lg:[mask-image:linear-gradient(to_bottom,transparent,black_15%)] lg:h-full lg:w-auto lg:max-w-none lg:[mask-image:linear-gradient(to_right,transparent,black_30%)]"
            />
          </picture>
        </section>

        {/* --------------------------------------------------------- buy box */}
        <div id="buy" className="df-container scroll-mt-14 py-4 sm:py-6 md:py-8">
          <nav aria-label="Breadcrumb" className="mb-3 hidden items-center gap-1 text-[13px] text-ink-400 sm:flex">
            <Link href="/" className="hover:text-primary-700">Home</Link>
            <ChevronRight size={14} aria-hidden="true" />
            <span className="text-ink-700">{BOTTLE.name}</span>
          </nav>
          <BottleLanding product={buyProduct} whatsapp={brand?.whatsapp} />
        </div>

        {/* --------------------------------------------- why, and the banners */}
        <section id="why" className="scroll-mt-16 bg-[#f1f8fe] py-8 md:py-10">
          <div className="df-container space-y-4">
            <h2 className={`${SERIF} ${H2} text-center`}>Why Choose Doctor Fresh?</h2>
            <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
              {BENEFITS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex flex-col gap-2 rounded-2xl bg-white p-4 ring-1 ring-[#dcebf8] sm:flex-row sm:gap-3">
                  <Icon size={28} className="shrink-0 text-[#0b5fa5]" aria-hidden="true" />
                  <div>
                    <h3 className="text-[15.5px] font-bold text-[#0b1f4f]">{title}</h3>
                    <p className="mt-0.5 text-[13.5px] leading-snug text-[#37496e]">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="relative flex min-h-[200px] items-center overflow-hidden rounded-2xl bg-gradient-to-r from-[#cfe6f5] to-[#dff0fe]">
                <Image
                  src="/images/bottle/hydrated.webp"
                  alt="Woman drinking from a blue Doctor Fresh bottle outdoors"
                  width={760}
                  height={724}
                  sizes="(min-width: 1024px) 360px, 60vw"
                  className="absolute inset-y-0 left-0 h-full w-[56%] object-cover object-[60%_22%] [mask-image:linear-gradient(to_right,black_78%,transparent)]"
                />
                <div className="relative ml-auto w-[46%] pr-4 text-center">
                  <h2 className="font-[family-name:var(--font-bottle-script)] text-[29px] font-bold leading-[1.05] text-[#0b1f4f] sm:text-[38px]">
                    Stay Hydrated. <span className="block text-[#0b6fa8]">Stay Alkaline.</span>
                  </h2>
                  <span className="mx-auto mt-1.5 block h-1 w-16 -rotate-2 rounded-full bg-[#e0a93a]" aria-hidden="true" />
                  <p className="mt-2 text-[13px] leading-snug text-[#1f3764] sm:text-[14.5px]">Turn your regular RO water into mineral-rich alkaline water.</p>
                </div>
              </div>
              <div className="overflow-hidden rounded-2xl bg-[#0a4f9c]">
                {/* The wide banner carries this heading itself. */}
                <h2 className="px-4 pb-3 pt-4 text-center font-[family-name:var(--font-bottle-serif)] text-[21px] font-bold leading-tight text-white sm:sr-only">
                  Enrich Your Water with <span className="text-[#ffd36b]">Essential Minerals</span>
                </h2>
                <picture>
                  <source media="(min-width: 640px)" srcSet="/images/bottle/minerals.webp" width="2172" height="724" />
                  <img src="/images/bottle/minerals-mobile.webp" alt="Calcium, magnesium, potassium and sodium" width="1020" height="400" loading="lazy" className="h-auto w-full lg:h-full lg:object-cover" />
                </picture>
              </div>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------- video + how it works */}
        <section id="how" className="df-container scroll-mt-16 grid items-center gap-6 py-8 md:py-10 lg:grid-cols-2 lg:gap-10">
          {product.videoUrl ? (
            <div className="overflow-hidden rounded-2xl bg-black">
              <video src={product.videoUrl} poster={images[0]} controls muted playsInline preload="none" className="aspect-video max-h-[320px] w-full object-contain" />
            </div>
          ) : null}
          <div>
            <h2 className={`${SERIF} ${H2}`}>Alkaline water in four steps</h2>
            <ol className="mt-4 grid gap-4 sm:grid-cols-2">
              {STEPS.map(({ title, text }, i) => (
                <li key={title} className="flex gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0b5fa5] font-bold text-white">{i + 1}</span>
                  <div>
                    <h3 className="text-[15.5px] font-bold text-[#0b1f4f]">{title}</h3>
                    <p className="text-[14px] leading-snug text-ink-500">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ------------------------------------------------- New Year offer */}
        <section id="offer" className="df-container scroll-mt-16">
          <div className="relative overflow-hidden rounded-2xl bg-[#04241a] text-white lg:flex lg:min-h-[330px] lg:items-center">
            <div className="relative z-10 px-5 pb-4 pt-6 text-center lg:w-1/2 lg:py-6 lg:pl-12 lg:text-left">
              <h2 className="font-[family-name:var(--font-bottle-serif)] text-[28px] font-bold leading-tight text-[#f3d58d] lg:text-[32px]">
                {newYear ? 'This New Year, Gift Good Water' : 'Gift Good Water'}
              </h2>
              {discountPercent ? (
                <p className="mt-2 text-[38px] font-bold leading-none lg:text-[44px]">{discountPercent}% OFF</p>
              ) : null}
              <p className="mt-2.5 flex flex-wrap items-baseline justify-center gap-x-3 text-[26px] font-bold leading-tight lg:justify-start">
                {formatPrice(product.price)}
                {discountPercent ? <span className="text-[17px] font-medium text-white/70 line-through">{formatPrice(BOTTLE.mrp)}</span> : null}
              </p>
              <p className="mt-1 text-[14.5px] text-white/85">{discountPercent ? 'Discount already applied. No code needed.' : 'A thoughtful gift for your loved ones.'}</p>
              {offerEndsAt ? <OfferCountdown endsAt={offerEndsAt} sample={sampleTimer} /> : null}
              <a href="#buy" className={`${PILL} ${GOLD} mt-4`}>{discountPercent ? 'Grab the Offer' : 'Shop the Bottle'} <ArrowRight size={18} aria-hidden="true" /></a>
            </div>
            <picture className="block lg:absolute lg:inset-y-0 lg:right-0">
              <source media="(min-width: 640px)" srcSet="/images/bottle/new-year.webp" width="2172" height="724" />
              <img
                src="/images/bottle/new-year-mobile.webp"
                alt="Blue and black Doctor Fresh bottles with gold gift boxes"
                width="1082"
                height="724"
                loading="lazy"
                className="h-auto w-full max-lg:[mask-image:linear-gradient(to_bottom,transparent,black_15%)] lg:h-full lg:w-auto lg:max-w-none lg:[mask-image:linear-gradient(to_right,transparent,black_35%)]"
              />
            </picture>
          </div>
        </section>

        {/* ---------------------------------------- comparison, specifications */}
        <section id="specs" className="df-container scroll-mt-16 grid gap-8 py-8 md:py-10 lg:grid-cols-2 lg:gap-10">
          <div className="min-w-0">
            <h2 className={`${SERIF} ${H2}`}>How it compares</h2>
            <div className="mt-4 overflow-hidden rounded-2xl ring-1 ring-line">
              <table className="w-full border-collapse text-left text-[13.5px] sm:text-[14.5px]">
                <thead>
                  <tr className="bg-[#0b1f4f] text-white">
                    <th scope="col" className="px-3 py-2.5 sm:px-4"><span className="sr-only">Feature</span></th>
                    <th scope="col" className="bg-[#0b5fa5] px-3 py-2.5 font-semibold sm:px-4">Doctor Fresh</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold sm:px-4">Steel bottle</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold sm:px-4">Plastic bottle</th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARE.map(({ label, values }) => (
                    <tr key={label} className="border-t border-line">
                      <th scope="row" className="px-3 py-3 font-medium text-ink-700 sm:px-4">{label}</th>
                      {values.map((value, k) => <td key={k} className="px-3 py-3 sm:px-4"><CompareValue value={value} /></td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="min-w-0">
            <h2 className={`${SERIF} ${H2}`}>Specifications</h2>
            <div className="mt-4 overflow-hidden rounded-2xl ring-1 ring-line">
              <table className="w-full border-collapse text-[14px]">
                <tbody>
                  {specs.map((s) => (
                    <tr key={s.label} className="border-b border-line last:border-0">
                      <th scope="row" className="w-[34%] bg-[#f1f8fe] px-4 py-2 text-left font-medium text-ink-700">{s.label}</th>
                      <td className="px-4 py-2 text-ink-500">{s.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* --------------------------------------------------------- reviews */}
        <section id="reviews" className="scroll-mt-16 bg-[#f1f8fe] py-8 md:py-10">
          <div className={`df-container ${reviewCards.length ? 'grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[270px_minmax(0,1fr)] lg:gap-12' : ''}`}>
            <div>
              <h2 className={`${SERIF} ${H2}`}>What Our Customers Say</h2>
              <div className="mt-3 flex items-center gap-5 lg:block">
              {rating ? (
                <div className="flex shrink-0 flex-col items-center gap-1 text-center lg:flex-row lg:gap-3 lg:text-left">
                  <span className="text-[36px] font-bold leading-none text-[#0b1f4f]">{rating.toFixed(1)}</span>
                  <div>
                    <ReviewStars value={rating} size={16} />
                    <p className="text-[13px] text-ink-500">Based on {reviewCount} {showSampleReviews ? 'sample reviews' : 'ratings'}</p>
                  </div>
                </div>
              ) : null}
              {reviewCards.length ? (
                <div className="min-w-0 flex-1 lg:mt-3"><RatingBreakdown reviews={reviewCards} /></div>
              ) : (
                <p className="text-[15px] text-ink-500">No written reviews yet. Bought one? Be the first to tell us how it is.</p>
              )}
              </div>
            </div>
            {reviewCards.length ? (
              <ReviewSlider>
                {reviewCards.map((review, i) => (
                  <div key={`${review.author}-${i}`} className="w-[85%] shrink-0 snap-start sm:w-[calc(50%-8px)]">
                    <ReviewCard review={review} />
                  </div>
                ))}
              </ReviewSlider>
            ) : null}
            <details className={reviewCards.length ? 'lg:col-span-2' : 'mt-4'}>
              <summary className="inline-flex h-11 cursor-pointer list-none items-center rounded-full border-[1.5px] border-[#0b2a5b] bg-white px-5 text-[14.5px] font-semibold text-[#0b2a5b] hover:bg-primary-50 [&::-webkit-details-marker]:hidden">
                Write a review
              </summary>
              <div className="max-w-2xl"><ReviewForm productId={product.id} /></div>
            </details>
          </div>
        </section>

        {/* ------------------------------------------------------------- FAQ */}
        <section id="faq" className="df-container scroll-mt-16 grid grid-cols-[minmax(0,1fr)] gap-4 py-8 md:py-10 lg:grid-cols-[270px_minmax(0,1fr)] lg:gap-12">
          <h2 className={`${SERIF} ${H2}`}>Frequently asked questions</h2>
          <Accordion items={faqs} defaultOpen={-1} />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                '@context': 'https://schema.org',
                '@type': 'FAQPage',
                mainEntity: faqs.map((f) => ({
                  '@type': 'Question',
                  name: f.question,
                  acceptedAnswer: { '@type': 'Answer', text: f.answer },
                })),
              }),
            }}
          />
        </section>

        {/* ------------------------------------------------------- final call */}
        <section className="relative overflow-hidden bg-gradient-to-b from-[#0b2a5b] to-[#0a4f9c] py-7 text-white">
          <Image src="/images/bottle/water.webp" alt="" width={2172} height={234} sizes="100vw" className="absolute inset-x-0 bottom-0 h-full w-full object-cover opacity-40 [mask-image:linear-gradient(to_bottom,transparent,black)]" />
          <div className="df-container relative flex flex-col items-center gap-4 text-center sm:flex-row sm:justify-between sm:text-left lg:pr-28">
            <div>
              <h2 className="font-[family-name:var(--font-bottle-serif)] text-[24px] font-bold leading-tight text-[#f3d58d] md:text-[30px]">{newYear ? 'Start 2027 with Better Water' : 'Start with Better Water'}</h2>
              <p className="mt-1 text-[14.5px] text-white/90">Secure payments. Cash on delivery. Phone and WhatsApp help.</p>
            </div>
            <a href="#buy" className={`${PILL} ${GOLD} shrink-0`}>Order Now <ArrowRight size={18} aria-hidden="true" /></a>
          </div>
        </section>

        <BottleFooter brand={brand} />
      </div>
    </>
  );
}
