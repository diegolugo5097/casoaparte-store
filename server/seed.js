import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, migrate, withTransaction } from './db.js';
import { saveRawWebp } from './images.js';
import { DEFAULT_SITE, DEFAULT_CATEGORIES, DEFAULT_FAQS } from './defaults.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEED_DIR = path.join(__dirname, 'seed');

function readAsset(name) {
  const file = path.join(SEED_DIR, 'assets', name);
  return fs.existsSync(file) ? fs.readFileSync(file) : null;
}

/**
 * Carga el catálogo inicial (productos de la hoja de cálculo + fotos de Drive).
 * Solo corre si la base está vacía, salvo que se use --force.
 */
export async function seed({ force = false, log = console.log } = {}) {
  await migrate();

  const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM products');
  if (rows[0].n > 0 && !force) {
    log('La base ya tiene productos: se omite la carga inicial.');
    return false;
  }

  await withTransaction(async db => {
    if (force) {
      await db.query('TRUNCATE product_images, products, categories, faqs, settings, images RESTART IDENTITY CASCADE');
    }

    const asset = async name => {
      const buffer = readAsset(name);
      return buffer ? saveRawWebp(buffer, db) : null;
    };

    // Configuración del sitio
    const site = structuredClone(DEFAULT_SITE);
    site.logoImageId = await asset('logo.webp');
    site.heroImageId = await asset('hero.webp');
    site.bot.avatarImageId = await asset('mascota-avatar.webp');
    site.bot.mascotImageId = await asset('mascota.webp');
    site.payment.qrImageId = await asset('qr-breb.webp');
    await db.query(
      `INSERT INTO settings (key, value) VALUES ('site', $1)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [site]
    );

    // Categorías
    const categoryIds = {};
    for (const [index, category] of DEFAULT_CATEGORIES.entries()) {
      const imageId = category.asset ? await asset(category.asset) : null;
      const result = await db.query(
        `INSERT INTO categories (name, subtitle, description, image_id, sort_order)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [category.name, category.subtitle, category.description, imageId, (index + 1) * 10]
      );
      categoryIds[category.name] = result.rows[0].id;
    }

    // Productos + fotos
    const products = JSON.parse(fs.readFileSync(path.join(SEED_DIR, 'productos.json'), 'utf8'));
    for (const p of products) {
      const result = await db.query(
        `INSERT INTO products
           (code, category_id, name, collection, year, description, price, status, featured, cta, active, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
        [
          p.code, categoryIds[p.category] ?? null, p.name, p.collection, p.year, p.description,
          p.price, p.status || 'Disponible', p.featured, p.cta, p.active, p.sort_order
        ]
      );
      const productId = result.rows[0].id;

      for (const [position, file] of p.images.entries()) {
        const buffer = fs.readFileSync(path.join(SEED_DIR, 'imagenes', file));
        const imageId = await saveRawWebp(buffer, db);
        await db.query(
          'INSERT INTO product_images (product_id, image_id, position) VALUES ($1, $2, $3)',
          [productId, imageId, position]
        );
      }
    }

    // Preguntas frecuentes del bot
    for (const [index, faq] of DEFAULT_FAQS.entries()) {
      await db.query(
        'INSERT INTO faqs (question, answer, keywords, sort_order) VALUES ($1, $2, $3, $4)',
        [faq.question, faq.answer, faq.keywords, (index + 1) * 10]
      );
    }

    log(`Catálogo inicial cargado: ${products.length} productos.`);
  });

  return true;
}

/**
 * Para bases que ya existían antes de la v1.3: agrega la configuración de pago
 * Bre-B y sube el código QR una sola vez.
 */
export async function ensurePaymentDefaults({ log = console.log } = {}) {
  const { rows } = await pool.query("SELECT value FROM settings WHERE key = 'site'");
  const site = rows[0]?.value || {};
  if (site.payment) return;

  const qr = readAsset('qr-breb.webp');
  const qrImageId = qr ? await saveRawWebp(qr) : null;
  const next = { ...site, payment: { ...DEFAULT_SITE.payment, qrImageId } };

  await pool.query(
    `INSERT INTO settings (key, value) VALUES ('site', $1)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [next]
  );
  log('Configuración de pago Bre-B agregada.');
}

// Ejecución directa: npm run seed  /  npm run seed:force
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  seed({ force: process.argv.includes('--force') })
    .then(() => pool.end())
    .catch(error => {
      console.error(error);
      process.exit(1);
    });
}
