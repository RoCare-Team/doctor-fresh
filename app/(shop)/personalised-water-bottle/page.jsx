import BottlePage, { PATH, PRODUCT_ID } from '@/components/landing/BottlePage';
import { getProductById } from '@/lib/catalog';
import { metaFor } from '@/lib/utils';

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

// The public page. Placeholder reviews appear only under `next dev`, so the
// layout can be checked locally; a production build never includes them.
export default function PersonalisedBottlePage() {
  return <BottlePage showSampleReviews={process.env.NODE_ENV === 'development'} />;
}
