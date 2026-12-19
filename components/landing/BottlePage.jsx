import Image from 'next/image';
import Link from '@/components/common/NavLink';
import { notFound } from 'next/navigation';
import {
  Droplets, Gauge, Atom, GlassWater, Filter, ChevronRight,
  Briefcase, Dumbbell, Backpack, Gift, Star, BadgeCheck, Check, X,
} from 'lucide-react';
import BottleLanding from '@/components/landing/BottleLanding';
import Accordion from '@/components/common/Accordion';
import sampleBottleReviews from '@/data/sample-bottle-reviews';
import ReviewSlider from '@/components/landing/ReviewSlider';
import ReviewForm from '@/components/products/ReviewForm';
import { BOTTLE } from '@/data/bottle';
import { getBrand, getProductById } from '@/lib/catalog';
import { absoluteUrl, imageUrl, SITE_URL } from '@/lib/utils';

/**
 * Single-product landing page for the alkaline bottle. Price, stock, photos,
 * video and customer reviews come from catalogue product 1683; the words come
 * from data/bottle.js. It links to no other product.
 */
export const PRODUCT_ID = BOTTLE.id;
export const PATH = BOTTLE.path;

const BENEFITS = [
  { icon: Droplets, title: 'Minerals back', text: 'Adds calcium, magnesium, potassium and sodium to RO water.' },
  { icon: Gauge, title: 'Higher pH', text: 'Alkaline media raises the pH of purified water.' },
  { icon: Filter, title: 'Fresher taste', text: 'Carbon reduces odour and improves taste.' },
  { icon: GlassWater, title: 'Pure glass', text: 'Food-grade, BPA-free glass body. NSF certified.' },
];

/** true = yes, false = no, anything else is shown as written. */
const COMPARE = [
  { label: 'Adds minerals back to RO water', values: [true, false, false] },
  { label: 'Raises pH', values: [true, false, false] },
  { label: 'Carbon filter for taste and odour', values: [true, false, false] },
  { label: 'Glass body', values: [true, false, false] },
];

const STEPS = [
  { icon: GlassWater, title: 'Fill', text: 'Fill with RO or purified water at home, office or on the go.' },
  { icon: Filter, title: 'Filter', text: 'The steel cartridge passes it through carbon and alkaline media.' },
  { icon: Atom, title: 'Mineralise', text: 'Essential minerals and a higher pH are added back in.' },
  { icon: Droplets, title: 'Sip', text: 'Fresh, great-tasting alkaline water, wherever you are.' },
];

const USES = [
  { icon: Briefcase, title: 'At the desk', text: 'Mineral water within reach all through the workday.' },
  { icon: Dumbbell, title: 'At the gym', text: 'Carry strap and grip sleeve, built to go.' },
  { icon: Backpack, title: 'On your travels', text: 'Compact 500 ml size that fits any bag.' },
  { icon: Gift, title: 'As a gift', text: 'A thoughtful gift for family, friends and teams.' },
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
  const infographic = images[2];
  const { faqs, specs } = BOTTLE;
  // Real reviews first; placeholders only in local development.
  const reviewCards = [
    ...product.reviews,
    ...(showSampleReviews ? sampleBottleReviews : []),
  ];

  // The catalogue fills in a stand-in rating for products nobody has rated.
  // That is never shown here: the score is either counted from customers or,
  // in the labelled design preview, worked out from the sample reviews.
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
    mrp: product.mrp,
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
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      {showSampleReviews ? (
        <p className="bg-[#fff1e8] px-4 py-2 text-center text-[13.5px] font-medium text-[#9a3412]">
          Design preview: the rating and reviews on this page are samples, not real customers.
        </p>
      ) : null}

      <div className="df-container py-4 pb-24 md:py-8 lg:pb-10">
        <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1 text-[13px] text-ink-400">
          <Link href="/" className="hover:text-primary-700">Home</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <span className="text-ink-700">{BOTTLE.name}</span>
        </nav>

        <BottleLanding product={buyProduct} whatsapp={brand?.whatsapp} />
      </div>

      {/* --------------------------------------------------------- benefits */}
      <section className="bg-surface-muted py-12 md:py-16">
        <div className="df-container grid items-center gap-10 lg:grid-cols-2">
          {infographic ? (
            <div className="relative mx-auto aspect-square w-full max-w-[520px] overflow-hidden rounded-3xl shadow-lg">
              <Image src={infographic} alt={`${BOTTLE.name} features`} fill sizes="(min-width: 1024px) 520px, 100vw" className="object-cover" />
            </div>
          ) : null}
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-wider text-primary-700">Why switch</p>
            <h2 className="mt-1 text-[26px] font-bold leading-tight text-ink-900 md:text-[34px]">
              Why switch to mineral alkaline water?
            </h2>
            <p className="mt-3 text-[15.5px] leading-relaxed text-ink-500">RO removes impurities, and minerals too. This bottle adds the minerals back.</p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {BENEFITS.map(({ icon: Icon, title, text }) => (
                <div key={title} className="flex gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-primary-700 shadow-sm ring-1 ring-line">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-[15px] font-bold text-ink-900">{title}</h3>
                    <p className="mt-0.5 text-[13.5px] text-ink-500">{text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------- video + how it works */}
      <section className="bg-ink-900 py-12 text-white md:py-16">
        <div className="df-container grid items-center gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          {product.videoUrl ? (
            <div className="overflow-hidden rounded-3xl bg-black shadow-2xl ring-1 ring-white/10">
              <video
                src={product.videoUrl}
                poster={images[0]}
                controls
                muted
                playsInline
                preload="none"
                className="aspect-video w-full object-contain"
              />
            </div>
          ) : null}
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-wider text-accent-400">See it in action</p>
            <h2 className="mt-1 text-[26px] font-bold leading-tight text-white md:text-[34px]">Alkaline water in four steps</h2>
            <ol className="mt-6 space-y-5">
              {STEPS.map(({ icon: Icon, title, text }, i) => (
                <li key={title} className="flex gap-4">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-accent-400 ring-1 ring-white/15">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="text-[16px] font-bold text-white">
                      <span className="mr-2 text-accent-400">0{i + 1}</span>{title}
                    </h3>
                    <p className="mt-0.5 text-[14px] text-white/70">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------ made for you */}
      <section className="py-12 md:py-16">
        <div className="df-container">
          <div className="text-center">
            <p className="text-[13px] font-semibold uppercase tracking-wider text-primary-700">Made for everyday life</p>
            <h2 className="mt-1 text-[26px] font-bold text-ink-900 md:text-[34px]">Good water, everywhere you go</h2>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {USES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="df-card p-5 text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-100 text-primary-700">
                  <Icon size={22} aria-hidden="true" />
                </span>
                <h3 className="mt-3 text-[16px] font-bold text-ink-900">{title}</h3>
                <p className="mt-1 text-[14px] text-ink-500">{text}</p>
              </div>
            ))}
          </div>

        </div>
      </section>

      {/* ------------------------------------------------------- comparison */}
      <section className="border-t border-line py-12 md:py-16">
        <div className="df-container max-w-4xl">
          <h2 className="text-center text-[26px] font-bold text-ink-900 md:text-[34px]">How it compares</h2>
          <div className="mt-6 overflow-x-auto rounded-2xl ring-1 ring-line">
            <table className="w-full min-w-[520px] border-collapse text-left text-[14.5px]">
              <thead>
                <tr className="bg-ink-900 text-white">
                  <th scope="col" className="px-4 py-3"><span className="sr-only">Feature</span></th>
                  <th scope="col" className="bg-primary-700 px-4 py-3 font-semibold">Doctor Fresh Alkaline</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Regular steel bottle</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Plastic bottle</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE.map(({ label, values }) => (
                  <tr key={label} className="border-t border-line">
                    <th scope="row" className="px-4 py-3 font-medium text-ink-700">{label}</th>
                    {values.map((value, k) => <td key={k} className="px-4 py-3"><CompareValue value={value} /></td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ reviews */}
      <section id="reviews" className="scroll-mt-32 bg-surface-muted py-12 md:py-16">
        <div className="df-container">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="text-[13px] font-semibold uppercase tracking-wider text-primary-700">Customer love</p>
              <h2 className="mt-1 text-[26px] font-bold text-ink-900 md:text-[34px]">Ratings &amp; reviews</h2>
            </div>
            {rating ? (
              <div className="flex items-center gap-4 rounded-2xl bg-white px-5 py-3 shadow-sm ring-1 ring-line">
                <span className="text-[40px] font-bold leading-none text-ink-900">{rating.toFixed(1)}</span>
                <div>
                  <ReviewStars value={rating} size={17} />
                  {reviewCount ? (
                    <p className="mt-1 text-[13px] text-ink-500">Based on {reviewCount} {showSampleReviews ? 'sample reviews' : 'ratings'}</p>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          {reviewCards.length ? (
            <div className="mt-6 space-y-6">
              <RatingBreakdown reviews={reviewCards} />
              <ReviewSlider>
                {reviewCards.map((review, i) => (
                  <div key={`${review.author}-${i}`} className="w-[85%] shrink-0 snap-start sm:w-[calc(50%-8px)] lg:w-[calc(33.333%-11px)]">
                    <ReviewCard review={review} />
                  </div>
                ))}
              </ReviewSlider>
            </div>
          ) : (
            <p className="mt-4 text-[15px] text-ink-500">No written reviews yet. Bought one? Be the first to tell us how it is.</p>
          )}

          <details className="mt-8 max-w-2xl">
            <summary className="inline-flex h-11 cursor-pointer list-none items-center rounded-xl border-[1.5px] border-primary-700 bg-white px-5 text-[14.5px] font-semibold text-primary-700 hover:bg-primary-50 [&::-webkit-details-marker]:hidden">
              Write a review
            </summary>
            <ReviewForm productId={product.id} />
          </details>
        </div>
      </section>

      {/* ----------------------------------------------------- specifications */}
      <section className="pt-12 md:pt-16">
        <div className="df-container grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="text-[24px] font-bold text-ink-900 md:text-[28px]">About the bottle</h2>
            <div className="mt-4 space-y-3 text-[15.5px] leading-relaxed text-ink-500">
              {BOTTLE.about.map((text) => <p key={text}>{text}</p>)}
            </div>
          </div>
          <div>
            <h2 className="text-[24px] font-bold text-ink-900 md:text-[28px]">Specifications</h2>
            <div className="mt-4 overflow-hidden rounded-2xl ring-1 ring-line">
              <table className="w-full border-collapse text-[14.5px]">
                <tbody>
                  {specs.map((s) => (
                    <tr key={s.label} className="border-b border-line last:border-0">
                      <th scope="row" className="w-2/5 bg-surface-muted px-4 py-2.5 text-left font-medium text-ink-700">{s.label}</th>
                      <td className="px-4 py-2.5 text-ink-500">{s.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- FAQ */}
      {faqs.length ? (
      <section className="py-12 md:py-16">
        <div className="df-container max-w-3xl">
          <h2 className="mb-6 text-center text-[24px] font-bold text-ink-900 md:text-[28px]">Frequently asked questions</h2>
          <Accordion items={faqs} defaultOpen={0} />
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                '@context': 'https://schema.org',
                '@type': 'FAQPage',
                mainEntity: faqs.filter((f) => f.answer).map((f) => ({
                  '@type': 'Question',
                  name: f.question,
                  acceptedAnswer: { '@type': 'Answer', text: f.answer },
                })),
              }),
            }}
          />
        </div>
      </section>
      ) : null}

      {/* This page has no site footer: the layout renders it right after <main>. */}
      {/* On a phone the floating contact buttons wait until the buy box is past, so
          they never sit on Buy Now. */}
      <style>{'#main + footer { display: none; } @media (max-width: 1023px) { body:has(#mobile-buy-bar[data-show="false"]) .contact-dock { display: none; } }'}</style>
    </>
  );
}
