import { query } from './db.js';
import { DEFAULT_SITE } from './defaults.js';

export async function getSite() {
  const { rows } = await query("SELECT value FROM settings WHERE key = 'site'");
  const stored = rows[0]?.value || {};
  return {
    ...DEFAULT_SITE,
    ...stored,
    bot: { ...DEFAULT_SITE.bot, ...(stored.bot || {}) },
    payment: { ...DEFAULT_SITE.payment, ...(stored.payment || {}) }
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
            p.is_preorder AS "isPreorder", p.preorder_goal AS "preorderGoal",
            p.preorder_initial AS "preorderInitial", p.preorder_eta AS "preorderEta",
            p.preorder_close_full AS "preorderCloseFull",
            (SELECT COALESCE(SUM(oi.quantity), 0)::int
               FROM order_items oi JOIN orders o ON o.id = oi.order_id
              WHERE oi.product_id = p.id AND o.status <> 'cancelado') AS "orderedCount",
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

/** Estado de la pre-venta de un producto (o null si no es pre-venta). */
export function preorderInfo(product) {
  if (!product.isPreorder) return null;
  const goal = Number(product.preorderGoal) || 0;
  const reserved = (Number(product.preorderInitial) || 0) + (Number(product.orderedCount) || 0);
  return {
    goal,
    reserved,
    eta: product.preorderEta || null,
    full: goal > 0 && reserved >= goal,
    closeWhenFull: product.preorderCloseFull !== false
  };
}

const NOT_SELLABLE = new Set(['agotado', 'reservado']);

/** ¿Se puede agregar al carrito? Devuelve null si sí, o el motivo si no. */
export function notSellableReason(product) {
  if (!product.active) return 'no está disponible';
  if (!Number(product.price)) return 'no tiene precio publicado';
  const status = String(product.status || '').trim().toLowerCase();
  if (NOT_SELLABLE.has(status)) return `está ${status}`;
  const pre = preorderInfo(product);
  if (pre?.full && pre.closeWhenFull) return 'ya completó sus cupos de pre-venta';
  return null;
}

export const ORDER_STATUSES = ['pendiente', 'comprobante', 'pagado', 'enviado', 'entregado', 'cancelado'];

export async function getOrders({ id = null, limit = 300 } = {}) {
  const params = [];
  let where = '';
  if (id) {
    params.push(id);
    where = 'WHERE o.id = $1';
  }
  params.push(limit);
  const { rows } = await query(
    `SELECT o.id, o.code, o.status, o.customer, o.total, o.admin_notes AS "adminNotes",
            o.proof_sent_at AS "proofSentAt", o.created_at AS "createdAt", o.updated_at AS "updatedAt",
            COALESCE(json_agg(json_build_object(
              'productId', oi.product_id, 'code', oi.code, 'name', oi.name,
              'unitPrice', oi.unit_price, 'originalPrice', oi.original_price,
              'discountPercent', oi.discount_percent, 'quantity', oi.quantity,
              'isPreorder', oi.is_preorder
            ) ORDER BY oi.id) FILTER (WHERE oi.id IS NOT NULL), '[]') AS items
       FROM orders o
       LEFT JOIN order_items oi ON oi.order_id = o.id
      ${where}
      GROUP BY o.id
      ORDER BY o.created_at DESC
      LIMIT $${params.length}`,
    params
  );
  return rows;
}
