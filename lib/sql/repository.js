// Read-only repository over the existing DoctorFresh database.
//
// Each loader returns the full collection in the app's own shape, or null when
// the database cannot answer — the cache then serves the last good copy.
// Nothing here writes, alters or migrates.

import { unstable_cache } from 'next/cache';
import { query, isDbEnabled } from '@/lib/db';
import { cached, clearCache } from './cache';
import {
  TABLES, PRODUCT_COLUMNS, CATEGORY_COLUMNS, SUBCATEGORY_COLUMNS, BLOG_COLUMNS,
} from './schema';
import {
  mapProduct, mapCategory, mapBlogPost, mapBlogCategory, mapReview,
  groupAttributes, isLive,
} from './map';
import { ratingFallback } from './rating-fallback';
import { warmMedia } from '@/lib/blob';
import { BOTTLE } from '@/data/bottle';

const cols = (list) => list.map((c) => `\`${c}\``).join(', ');

const num = (v) => Number(v) || 0;

// A collection may be served from its last good copy for this long while the
// database cannot answer — never to save a read, which would cost the tag the
// live site depends on.
const GRACE_MS = Number(process.env.DB_CACHE_GRACE_MS) || 30 * 60_000;

/* ---------------------------------------------------------------- categories */

async function loadCategories() {
  const rows = await query(
    `SELECT ${cols(CATEGORY_COLUMNS)} FROM \`${TABLES.categories}\` ORDER BY \`sort_id\``,
  );
  if (rows === null) return null;

  const subRows = await query(
    `SELECT ${cols(SUBCATEGORY_COLUMNS)} FROM \`${TABLES.subcategories}\` ORDER BY \`sort_id\``,
  );

  // `sub_category.category` is a text column holding the parent category id.
  const byParent = new Map();
  for (const s of subRows || []) {
    const pid = num(s.category);
    if (!byParent.has(pid)) byParent.set(pid, []);
    byParent.get(pid).push(s);
  }

  return rows
    .filter((r) => r.slug_url)
    .map((row) => mapCategory(row, byParent.get(num(row.category_id)) || []));
}

export function getCategoriesFromDb() {
  if (!isDbEnabled()) return Promise.resolve(null);
  return cached('categories', loadCategories);
}

/* ------------------------------------------------------------------ products */

async function loadAttributeIndex() {
  const [attributes, filters] = await Promise.all([
    query(`SELECT \`attribute_id\`, \`title\`, \`sort_id\` FROM \`${TABLES.attributes}\``),
    query(`SELECT \`attribute_filter_id\`, \`attribute_id\`, \`title\`, \`sort_id\` FROM \`${TABLES.attributeFilters}\``),
  ]);

  return {
    attributeById: new Map((attributes || []).map((a) => [num(a.attribute_id), a])),
    filterById: new Map((filters || []).map((f) => [num(f.attribute_filter_id), f])),
  };
}

async function loadReviewIndex() {
  const rows = await query(
    `SELECT * FROM \`${TABLES.productReviews}\` ORDER BY \`created_at\` DESC`,
  );

  const byProduct = new Map();
  for (const r of (rows || []).filter((r) => isLive(r))) {
    const pid = num(r.product_id);
    if (!byProduct.has(pid)) byProduct.set(pid, []);
    byProduct.get(pid).push(mapReview(r));
  }
  return byProduct;
}

async function loadProducts() {
  await warmMedia(); // uploaded photos in Vercel Blob, read by productImages()/blogImage()
  const rows = await query(
    `SELECT ${cols(PRODUCT_COLUMNS)} FROM \`${TABLES.products}\` ORDER BY \`sort_id\``,
  );
  if (rows === null) return null;

  const categories = (await getCategoriesFromDb()) || [];
  const catById = new Map(categories.map((c) => [c.id, c]));
  const subById = new Map();
  for (const c of categories) {
    for (const s of c.subcategories) subById.set(s.id, s);
  }

  const [{ attributeById, filterById }, reviewsByProduct] = await Promise.all([
    loadAttributeIndex(),
    loadReviewIndex(),
  ]);

  const products = rows
    // Not filtered on `status`: the live site still serves rows marked '0'
    // (product 1736 returns 200 today), so filtering here would 404 a working URL.
    .filter((row) => row.slug)
    .map((row) => {
      const id = num(row.product_id);
      const filterIds = String(row.attribute_filters || '')
        .split(',').map((s) => num(s)).filter(Boolean);

      return mapProduct(row, {
        category: catById.get(num(row.category)) || null,
        subcategories: String(row.sub_category || '')
          .split(',')
          .map((s) => subById.get(num(s)))
          .filter(Boolean),
        attributes: groupAttributes(filterIds, attributeById, filterById),
        reviews: reviewsByProduct.get(id) || [],
        fallback: ratingFallback[id],
      });
    });

  // Category and subcategory listings are driven by membership, so the id lists
  // are filled in here rather than being stored anywhere.
  for (const c of categories) {
    c.productIds = products.filter((p) => p.category?.href === c.href).map((p) => p.id);
    for (const s of c.subcategories) {
      s.productIds = products.filter((p) => p.subcategoryHrefs.includes(s.href)).map((p) => p.id);
    }
  }

  return products;
}

export const PRODUCT_TAG = 'df-products';

const loadProductsShared = unstable_cache(
  async () => {
    const result = await loadProducts();
    if (result === null) throw new Error('products unavailable');
    return result;
  },
  // The bottle's price override is part of the key: the cache outlives a
  // deploy, so changing that price must not keep serving the old one.
  ['df-products', `bottle-price-${BOTTLE.priceOverride ?? 'catalogue'}`],
  { tags: [PRODUCT_TAG], revalidate: 86_400 },
);

let lastProducts = null;

export function getProductsFromDb() {
  if (!isDbEnabled()) return Promise.resolve(null);
  return loadProductsShared().then(
    (value) => {
      lastProducts = { at: Date.now(), value };
      return value;
    },
    () => (lastProducts && Date.now() - lastProducts.at < GRACE_MS ? lastProducts.value : null),
  );
}

/* --------------------------------------------------------------------- blogs */

async function loadBlogs() {
  await warmMedia(); // uploaded photos in Vercel Blob, read by productImages()/blogImage()
  const rows = await query(
    `SELECT ${cols(BLOG_COLUMNS)} FROM \`${TABLES.blogs}\` ORDER BY \`date\` DESC`,
  );
  if (rows === null) return null;

  const catRows = await query(
    // Ordered so the category chips do not shuffle between renders.
    `SELECT \`blog_category_id\`, \`name\`, \`slug_url\`
       FROM \`${TABLES.blogCategories}\` ORDER BY \`blog_category_id\``,
  );
  const categories = (catRows || []).filter((r) => r.slug_url).map(mapBlogCategory);
  const slugById = new Map(categories.map((c) => [c.id, c.slug]));

  const posts = rows
    .filter((row) => row.blog_url && isLive(row))
    .map((row) => {
      const slug = slugById.get(num(row.blog_category));
      return mapBlogPost(row, slug ? [slug] : []);
    });

  return { posts, categories };
}

/**
 * Posts are the one collection edited in the admin all day, so they are held
 * where a save can actually drop them: the framework's own store, shared by
 * every server, under a tag.
 *
 * Every render of a blog page goes through this call, and that is the point —
 * a page that read the posts this way is filed under the same tag, so the
 * saved page is dropped along with the data. Put a plain memory cache in front
 * of it and the render never touches the tag, which is exactly how an edited
 * post could sit unchanged on the live site for five minutes after a save.
 */
export const BLOG_TAG = 'df-blogs';

const loadBlogsShared = unstable_cache(
  async () => {
    const result = await loadBlogs();
    // A failed read must not be stored, or every server would serve "no posts"
    // for the next day; thrown, it leaves the store untouched.
    if (result === null) throw new Error('blogs unavailable');
    return result;
  },
  ['df-blogs'],
  { tags: [BLOG_TAG], revalidate: 86_400 },
);

let lastBlogs = null;

export function getBlogsFromDb() {
  if (!isDbEnabled()) return Promise.resolve(null);
  return loadBlogsShared().then(
    (value) => {
      lastBlogs = { at: Date.now(), value };
      return value;
    },
    () => (lastBlogs && Date.now() - lastBlogs.at < GRACE_MS ? lastBlogs.value : null),
  );
}

/** Drops the cached catalogue, forcing the next read to hit the database. */
export { clearCache as clearRepositoryCache } from './cache';
