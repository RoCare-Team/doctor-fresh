import { notFound } from 'next/navigation';
import BottlePage from '@/components/landing/BottlePage';

/**
 * Internal design preview of the bottle landing page, with the placeholder
 * reviews filled into the slider so the layout can be shown on the live site.
 *
 * Open it as /personalised-water-bottle/preview?key=<REVIEW_PREVIEW_KEY>.
 * Without that environment variable, or with a wrong key, it is a 404, so the
 * public never sees invented reviews. It is never indexed or cached. Unset the
 * variable once the design is signed off and this route switches itself off.
 */
export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Design preview',
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default async function BottlePreviewPage({ searchParams }) {
  const { key } = await searchParams;
  const expected = process.env.REVIEW_PREVIEW_KEY;
  if (!expected || expected.length < 8 || key !== expected) notFound();

  return <BottlePage showSampleReviews />;
}
