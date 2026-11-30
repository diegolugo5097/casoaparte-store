import { query } from './db.js';
import { DEFAULT_SITE } from './defaults.js';

export async function getSite() {
  const { rows } = await query("SELECT value FROM settings WHERE key = 'site'");
  const stored = rows[0]?.value || {};
  return {
    ...DEFAULT_SITE,
    ...stored,
    bot: { ...DEFAULT_SITE.bot, ...(stored.bot || {}) }
  };
}

export async function getCategories({ onlyActive = false } = {}) {
  const { rows } = await query(
    `SELECT c.id, c.name, c.subtitle, c.description, c.image_id AS "imageId",
            c.sort_order AS "sortOrder", c.active,
            (SELECT COUNT(*)::int FROM products p WHERE p.category_id = c.id AND p.active) AS "productCount"
       FROM categories c
      ${onlyActive ? 'WHERE c.active' : ''}
      ORDER BY c.sort_order, c.id`
  );
  return rows;
}

export async function getProducts({ onlyActive = false, id = null } = {}) {
  const conditions = [];
  const params = [];

  if (onlyActive) conditions.push('p.active');
  if (id) {
    params.push(id);
    conditions.push(`p.id = $${params.length}`);
  }

  const { rows } = await query(
    `SELECT p.id, p.code, p.name, p.collection, p.year, p.description, p.price, p.status,
            p.featured, p.cta, p.active, p.sort_order AS "sortOrder",
            p.discount_percent AS "discountPercent", p.discount_starts AS "discountStarts",
            p.discount_ends AS "discountEnds",
            p.category_id AS "categoryId", c.name AS category,
            COALESCE(
              array_agg(pi.image_id ORDER BY pi.position) FILTER (WHERE pi.image_id IS NOT NULL),
              '{}'
            ) AS images
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       LEFT JOIN product_images pi ON pi.product_id = p.id
      ${conditions.length ? 'WHERE ' + conditions.join(' AND ') : ''}
      GROUP BY p.id, c.name
      ORDER BY p.sort_order, p.id`,
    params
  );
  return rows;
}

export async function getFaqs({ onlyActive = false } = {}) {
  const { rows } = await query(
    `SELECT id, question, answer, keywords, sort_order AS "sortOrder", active
       FROM faqs ${onlyActive ? 'WHERE active' : ''}
      ORDER BY sort_order, id`
  );
  return rows;
}

/** Devuelve el descuento vigente de un producto (o null). */
export function activeDiscount(product, now = new Date()) {
  const percent = Number(product.discountPercent);
  const price = Number(product.price);
  if (!percent || percent <= 0 || !price) return null;
  if (product.discountStarts && new Date(product.discountStarts) > now) return null;
  if (product.discountEnds && new Date(product.discountEnds) <= now) return null;
  return {
    percent,
    endsAt: product.discountEnds || null,
    // Se redondea a la centena más cercana (ej. 84.150 → 84.200)
    finalPrice: Math.round((price * (100 - percent)) / 100 / 100) * 100
  };
}
