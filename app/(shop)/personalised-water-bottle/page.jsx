import BottlePage, { PATH, PRODUCT_ID } from '@/components/landing/BottlePage';
import { getProductById } from '@/lib/catalog';
import { metaFor } from '@/lib/utils';

export const revalidate = 86400;

export async function generateMetadata() {
  const product = await getProductById(PRODUCT_ID);
  return metaFor({
    title: 'Alkaline Mineral Glass Water Bottle 500 ml',
    description:
      'Turn RO water into mineral-rich alkaline water. 500 ml BPA-free glass bottle with a built-in filter, NSF certified. Free delivery and COD across India.',
    path: PATH,
    image: product?.images?.[0],
    keywords: 'alkaline water bottle, mineral water bottle, glass water bottle, Doctor Fresh',
  });
}

// The public page. Placeholder reviews appear only under `next dev`, so the
// layout can be checked locally; a production build never includes them.
export default function PersonalisedBottlePage() {
  return <BottlePage showSampleReviews={process.env.NODE_ENV === 'development'} />;
}
