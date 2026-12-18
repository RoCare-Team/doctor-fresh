import Image from 'next/image';
import Link from '@/components/common/NavLink';
import { notFound } from 'next/navigation';
import {
  Droplets, HeartPulse, Gauge, Atom, ShieldCheck, GlassWater, Filter, Leaf, ChevronRight,
  Briefcase, Dumbbell, Backpack, Gift, Star, BadgeCheck,
} from 'lucide-react';
import BottleLanding from '@/components/landing/BottleLanding';
import Accordion from '@/components/common/Accordion';
import sampleBottleReviews from '@/data/sample-bottle-reviews';
import ReviewSlider from '@/components/landing/ReviewSlider';
import ReviewForm from '@/components/products/ReviewForm';
import MobileBuyBar from '@/components/products/MobileBuyBar';
import { getProductById } from '@/lib/catalog';
import { absoluteUrl, imageUrl, metaFor, SITE_URL } from '@/lib/utils';

/**
 * Single-product landing page for the alkaline bottle. Everything about the
 * product (photos, video, price, rating, specs, FAQs, reviews) comes from
 * catalogue product 1683, so an admin edit there shows up here too. It links
 * to no other product.
 */
const PRODUCT_ID = 1683;
const PATH = '/personalised-water-bottle';

// Placeholder reviews are for local design previews only — never a live build.
const SHOW_SAMPLE_REVIEWS = process.env.NODE_ENV === 'development';

export const revalidate = 86400;

export async function generateMetadata() {
  const product = await getProductById(PRODUCT_ID);
  return metaFor({
    title: product ? `${product.name} – Alkaline Water On The Go` : 'Alkaline Water Bottle',
    description:
      'Doctor Fresh glass alkaline water bottle with a carbon + alkaline mineral filter. 500 ml, BPA free, NSF certified, free shipping across India.',
    path: PATH,
    image: product?.images?.[0],
    keywords: 'alkaline water bottle, mineral water bottle, glass water bottle, antioxidant water bottle, Doctor Fresh',
  });
}

const BENEFITS = [
  { icon: Droplets, title: 'Better hydration', text: 'Mineral-rich water that tastes smoother, so you drink more of it.' },
  { icon: Gauge, title: 'Raises pH', text: 'Alkaline media brings purified water back to its natural pH.' },
  { icon: Atom, title: 'Antioxidant', text: 'Antioxidant alkaline water, every time you refill.' },
  { icon: HeartPulse, title: 'Enriched minerals', text: 'Adds calcium, magnesium, potassium and sodium back to your water.' },
  { icon: Leaf, title: 'BPA free', text: 'Food-grade glass body — no plastic taste, nothing leaching in.' },
  { icon: ShieldCheck, title: 'NSF certified', text: 'Certified media, made in India by Doctor Fresh.' },
];

const STEPS = [
  { icon: GlassWater, title: 'Fill', text: 'Fill with RO or purified water at home, office or on the go.' },
  { icon: Filter, title: 'Filter', text: 'The steel cartridge passes it through carbon and alkaline media.' },
  { icon: Atom, title: 'Mineralise', text: 'Essential minerals and a higher pH are added back in.' },
  { icon: Droplets, title: 'Sip', text: 'Fresh, great-tasting alkaline water, wherever you are.' },
];

const USES = [
  { icon: Briefcase, title: 'At the desk', text: 'Alkaline water within reach all through the workday.' },
  { icon: Dumbbell, title: 'At the gym', text: 'Carry strap and grip sleeve, built to go.' },
  { icon: Backpack, title: 'On your travels', text: 'Compact 500 ml size that fits any bag.' },
  { icon: Gift, title: 'As a gift', text: 'A healthy gift for family, friends and teams.' },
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

export default async function PersonalisedBottlePage() {
  const product = await getProductById(PRODUCT_ID);
  if (!product) notFound();

  const specs = product.specifications.filter((s) => s.value && s.value !== '-');
  const images = product.images.map(imageUrl);
  const infographic = images[2];
  const faqs = product.faqs;
  // Real reviews first; placeholders only in local development.
  const reviewCards = [
    ...product.reviews,
    ...(SHOW_SAMPLE_REVIEWS ? sampleBottleReviews : []),
  ];

  // Only what the buy box needs crosses to the browser.
  const buyProduct = {
    id: product.id,
    name: product.name,
    slug: product.slug,
    url: product.url,
    images: product.images,
    price: product.price,
    mrp: product.mrp,
    unit: product.unit,
    maxQty: product.maxQty,
    inStock: product.inStock,
    rating: product.rating,
    reviewCount: product.reviewCount,
    videoUrl: product.videoUrl,
  };

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    image: product.images.map((i) => absoluteUrl(imageUrl(i))),
    description: product.metaDescription,
    sku: String(product.id),
    brand: { '@type': 'Brand', name: 'Doctor Fresh' },
    ...(product.rating
      ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: product.rating, reviewCount: product.reviewCount || 1 } }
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

      <div className="df-container py-4 pb-24 md:py-8 lg:pb-10">
        <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1 text-[13px] text-ink-400">
          <Link href="/" className="hover:text-primary-700">Home</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <span className="text-ink-700">{product.name}</span>
        </nav>

        <BottleLanding product={buyProduct} />
      </div>

      {/* --------------------------------------------------------- benefits */}
      <section className="bg-surface-muted py-12 md:py-16">
        <div className="df-container grid items-center gap-10 lg:grid-cols-2">
          {infographic ? (
            <div className="relative mx-auto aspect-square w-full max-w-[520px] overflow-hidden rounded-3xl shadow-lg">
              <Image src={infographic} alt={`${product.name} features`} fill sizes="(min-width: 1024px) 520px, 100vw" className="object-cover" />
            </div>
          ) : null}
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-wider text-primary-700">Why alkaline water</p>
            <h2 className="mt-1 text-[26px] font-bold leading-tight text-ink-900 md:text-[34px]">
              More than a bottle — a filter you carry
            </h2>
            <p className="mt-3 text-[15.5px] leading-relaxed text-ink-500">{product.metaDescription}</p>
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
                preload="metadata"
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
            <h2 className="mt-1 text-[26px] font-bold text-ink-900 md:text-[34px]">Healthy water, everywhere you go</h2>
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

          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {images.slice(0, 2).map((src, i) => (
              <div key={src} className={`relative flex aspect-[4/3] items-end overflow-hidden rounded-3xl ${i === 0 ? 'bg-black' : 'bg-white ring-1 ring-line'}`}>
                <Image src={src} alt={`${product.name} in ${i === 0 ? 'Ocean Blue' : 'Midnight Black'}`} fill sizes="(min-width: 640px) 50vw, 100vw" className="object-contain" />
                <a
                  href="#main"
                  className={`relative m-4 rounded-full px-4 py-2 text-[13.5px] font-semibold shadow ${i === 0 ? 'bg-white text-ink-900' : 'bg-ink-900 text-white'}`}
                >
                  {i === 0 ? 'Ocean Blue' : 'Midnight Black'} — buy now ↑
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------- specifications */}
      {specs.length || product.descriptionHtml ? (
        <section className="border-t border-line py-12 md:py-16">
          <div className="df-container grid gap-10 lg:grid-cols-2">
            {product.descriptionHtml ? (
              <div>
                <h2 className="text-[24px] font-bold text-ink-900 md:text-[28px]">About the bottle</h2>
                <div className="df-prose mt-4" dangerouslySetInnerHTML={{ __html: product.descriptionHtml }} />
              </div>
            ) : null}
            {specs.length ? (
              <div>
                <h2 className="text-[24px] font-bold text-ink-900 md:text-[28px]">Specifications</h2>
                <div className="mt-4 overflow-hidden rounded-2xl ring-1 ring-line">
                  <table className="w-full border-collapse text-[14.5px]">
                    <tbody>
                      {specs.map((s) => (
                        <tr key={s.label} className="border-b border-line last:border-0">
                          <th scope="row" className="w-1/2 bg-surface-muted px-4 py-2.5 text-left font-medium text-ink-700">{s.label}</th>
                          <td className="px-4 py-2.5 text-ink-500">{s.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* ------------------------------------------------------------ reviews */}
      <section id="reviews" className="scroll-mt-32 bg-surface-muted py-12 md:py-16">
        <div className="df-container">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="text-[13px] font-semibold uppercase tracking-wider text-primary-700">Customer love</p>
              <h2 className="mt-1 text-[26px] font-bold text-ink-900 md:text-[34px]">Ratings &amp; reviews</h2>
            </div>
            {product.rating ? (
              <div className="flex items-center gap-4 rounded-2xl bg-white px-5 py-3 shadow-sm ring-1 ring-line">
                <span className="text-[40px] font-bold leading-none text-ink-900">{product.rating.toFixed(1)}</span>
                <div>
                  <ReviewStars value={product.rating} size={17} />
                  {product.reviewCount ? (
                    <p className="mt-1 text-[13px] text-ink-500">Based on {product.reviewCount} ratings</p>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>

          {reviewCards.length ? (
            <div className="mt-6">
              <ReviewSlider>
                {reviewCards.map((review, i) => (
                  <div key={`${review.author}-${i}`} className="w-[85%] shrink-0 snap-start sm:w-[calc(50%-8px)] lg:w-[calc(33.333%-11px)]">
                    <ReviewCard review={review} />
                  </div>
                ))}
              </ReviewSlider>
            </div>
          ) : null}

          <div className="mt-8 max-w-2xl">
            <ReviewForm productId={product.id} />
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- FAQ */}
      {faqs.length ? (
      <section className="py-12 md:py-16">
        <div className="df-container max-w-3xl">
          <h2 className="mb-6 text-center text-[24px] font-bold text-ink-900 md:text-[28px]">Frequently asked questions</h2>
          <Accordion items={faqs} defaultOpen={-1} />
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
      <style>{'#main + footer { display: none; }'}</style>

      <MobileBuyBar product={buyProduct} />
    </>
  );
}
