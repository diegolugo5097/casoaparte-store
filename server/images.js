import sharp from 'sharp';
import { query } from './db.js';

/**
 * Optimiza una imagen (cualquier formato: jpg, png, webp, jfif, heic...)
 * a WebP con un ancho máximo y la guarda en la base de datos.
 */
export async function saveImage(buffer, { maxSize = 1400, quality = 82, lossless = false, db = { query } } = {}) {
  const pipeline = sharp(buffer, { failOn: 'none' })
    .rotate()
    .resize({ width: maxSize, height: maxSize, fit: 'inside', withoutEnlargement: true })
    // Sin pérdida para códigos QR: así siempre se pueden escanear
    .webp(lossless ? { lossless: true } : { quality });

  const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });

  const { rows } = await db.query(
    'INSERT INTO images (data, mime, width, height) VALUES ($1, $2, $3, $4) RETURNING id',
    [data, 'image/webp', info.width, info.height]
  );

  return rows[0].id;
}

/** Guarda tal cual un archivo que ya viene optimizado (usado por la semilla). */
export async function saveRawWebp(buffer, db = { query }) {
  const meta = await sharp(buffer).metadata();
  const { rows } = await db.query(
    'INSERT INTO images (data, mime, width, height) VALUES ($1, $2, $3, $4) RETURNING id',
    [buffer, 'image/webp', meta.width, meta.height]
  );
  return rows[0].id;
}

/** Recolecta todos los IDs de imagen referenciados dentro de un objeto de configuración. */
export function collectImageIds(value, ids = new Set()) {
  if (Array.isArray(value)) {
    value.forEach(v => collectImageIds(v, ids));
  } else if (value && typeof value === 'object') {
    for (const [key, v] of Object.entries(value)) {
      if (/ImageId$|^imageId$/.test(key) && Number.isInteger(v)) {
        ids.add(v);
      } else {
        collectImageIds(v, ids);
      }
    }
  }
  return ids;
}

/**
 * Borra imágenes que ya no usa nadie. Solo elimina las que tienen más de
 * 6 horas, para no borrar una foto recién subida que aún no se ha guardado.
 */
export async function cleanupOrphanImages() {
  const { rows } = await query("SELECT value FROM settings WHERE key = 'site'");
  const settingIds = [...collectImageIds(rows[0]?.value || {})];

  await query(
    `DELETE FROM images i
      WHERE i.created_at < now() - interval '6 hours'
        AND NOT EXISTS (SELECT 1 FROM product_images pi WHERE pi.image_id = i.id)
        AND NOT EXISTS (SELECT 1 FROM categories c WHERE c.image_id = i.id)
        AND NOT (i.id = ANY($1::int[]))`,
    [settingIds]
  );
}
