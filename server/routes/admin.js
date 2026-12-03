import { Router } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { query, withTransaction } from '../db.js';
import { requireAdmin, signToken, checkPassword, hashPassword } from '../auth.js';
import { saveImage, cleanupOrphanImages } from '../images.js';
import { getSite, getCategories, getProducts, getFaqs, getOrders, ORDER_STATUSES } from '../data.js';
import { DEFAULT_SITE } from '../defaults.js';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024, files: 12 },
  fileFilter: (req, file, cb) =>
    file.mimetype.startsWith('image/') || /\.(jfif|heic|heif|avif)$/i.test(file.originalname)
      ? cb(null, true)
      : cb(new HttpError(400, `"${file.originalname}" no es una imagen.`))
});

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const text = value => {
  if (value === undefined || value === null) return null;
  const trimmed = String(value).trim();
  return trimmed === '' ? null : trimmed;
};

const intOrNull = value => {
  if (value === '' || value === null || value === undefined) return null;
  const number = Number(String(value).replace(/[^\d-]/g, ''));
  return Number.isFinite(number) ? Math.round(number) : null;
};

const bool = value => value === true || value === 'true' || value === 1 || value === '1';

// ------------------------------------------------------------------
// Autenticación
// ------------------------------------------------------------------

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' }
});

router.post(
  '/auth/login',
  loginLimiter,
  wrap(async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    const { rows } = await query('SELECT * FROM admins WHERE email = $1', [email]);
    const admin = rows[0];

    if (!admin || !(await checkPassword(password, admin.password_hash))) {
      throw new HttpError(401, 'Correo o contraseña incorrectos.');
    }

    res.json({
      token: signToken(admin),
      admin: { id: admin.id, email: admin.email, name: admin.name }
    });
  })
);

router.use(requireAdmin);

router.get(
  '/auth/me',
  wrap(async (req, res) => {
    const { rows } = await query('SELECT id, email, name FROM admins WHERE id = $1', [req.admin.id]);
    if (!rows[0]) throw new HttpError(401, 'La cuenta ya no existe.');
    res.json(rows[0]);
  })
);

// ------------------------------------------------------------------
// Resumen para el panel
// ------------------------------------------------------------------

router.get(
  '/overview',
  wrap(async (req, res) => {
    const [site, categories, products, faqs, orders, reviews] = await Promise.all([
      getSite(),
      getCategories(),
      getProducts(),
      getFaqs(),
      getOrders(),
      listReviews()
    ]);
    res.json({ site, categories, products, faqs, orders, reviews });
  })
);

// ------------------------------------------------------------------
// Imágenes
// ------------------------------------------------------------------

router.post(
  '/upload',
  upload.array('files', 12),
  wrap(async (req, res) => {
    if (!req.files?.length) throw new HttpError(400, 'No se recibió ninguna imagen.');
    const maxSize = Math.min(Number(req.query.maxSize) || 1400, 2400);
    const lossless = req.query.lossless === '1';

    const ids = [];
    for (const file of req.files) {
      try {
        ids.push(await saveImage(file.buffer, { maxSize, lossless }));
      } catch {
        throw new HttpError(400, `No se pudo procesar "${file.originalname}".`);
      }
    }
    res.json({ ids });
  })
);

// ------------------------------------------------------------------
// Productos
// ------------------------------------------------------------------

function productPayload(body) {
  const code = text(body.code)?.toUpperCase();
  const name = text(body.name);

  if (!code) throw new HttpError(400, 'El código es obligatorio.');
  if (!/^[A-Z0-9_-]+$/.test(code)) {
    throw new HttpError(400, 'El código solo puede tener letras, números, guiones y guion bajo.');
  }
  if (!name) throw new HttpError(400, 'El nombre del producto es obligatorio.');

  const dateOrNull = (value, label) => {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) throw new HttpError(400, `La fecha de ${label} no es válida.`);
    return date.toISOString();
  };

  let discountPercent = intOrNull(body.discountPercent);
  if (discountPercent !== null && (discountPercent < 0 || discountPercent > 95)) {
    throw new HttpError(400, 'El descuento debe estar entre 1% y 95%.');
  }
  if (!discountPercent) discountPercent = null;

  const discountStarts = discountPercent ? dateOrNull(body.discountStarts, 'inicio del descuento') : null;
  const discountEnds = discountPercent ? dateOrNull(body.discountEnds, 'fin del descuento') : null;

  if (discountStarts && discountEnds && new Date(discountEnds) <= new Date(discountStarts)) {
    throw new HttpError(400, 'La fecha de fin del descuento debe ser posterior a la de inicio.');
  }
  if (discountPercent && !intOrNull(body.price)) {
    throw new HttpError(400, 'Para aplicar un descuento el producto necesita un precio.');
  }

  const images = Array.isArray(body.images)
    ? [...new Set(body.images.map(Number).filter(Number.isInteger))]
    : [];

  return {
    code,
    name,
    categoryId: intOrNull(body.categoryId),
    collection: text(body.collection),
    year: intOrNull(body.year),
    description: text(body.description),
    price: intOrNull(body.price),
    status: text(body.status) || 'Disponible',
    featured: bool(body.featured),
    cta: text(body.cta),
    active: body.active === undefined ? true : bool(body.active),
    sortOrder: intOrNull(body.sortOrder) ?? 0,
    discountPercent,
    discountStarts,
    discountEnds,
    isPreorder: bool(body.isPreorder),
    preorderGoal: bool(body.isPreorder) ? intOrNull(body.preorderGoal) : null,
    preorderInitial: bool(body.isPreorder) ? Math.max(0, intOrNull(body.preorderInitial) ?? 0) : 0,
    preorderEta: bool(body.isPreorder) ? text(body.preorderEta) : null,
    preorderCloseFull: body.preorderCloseFull === undefined ? true : bool(body.preorderCloseFull),
    images
  };
}

async function setProductImages(db, productId, images) {
  await db.query('DELETE FROM product_images WHERE product_id = $1', [productId]);
  for (const [position, imageId] of images.entries()) {
    await db.query(
      `INSERT INTO product_images (product_id, image_id, position)
       SELECT $1, id, $3 FROM images WHERE id = $2`,
      [productId, imageId, position]
    );
  }
}

async function saveProduct(id, body) {
  const p = productPayload(body);

  try {
    const productId = await withTransaction(async db => {
      const values = [
        p.code, p.categoryId, p.name, p.collection, p.year, p.description, p.price,
        p.status, p.featured, p.cta, p.active, p.sortOrder,
        p.discountPercent, p.discountStarts, p.discountEnds,
        p.isPreorder, p.preorderGoal, p.preorderInitial, p.preorderEta, p.preorderCloseFull
      ];

      let result;
      if (id) {
        result = await db.query(
          `UPDATE products SET code=$1, category_id=$2, name=$3, collection=$4, year=$5,
                  description=$6, price=$7, status=$8, featured=$9, cta=$10, active=$11,
                  sort_order=$12, discount_percent=$13, discount_starts=$14, discount_ends=$15,
                  is_preorder=$16, preorder_goal=$17, preorder_initial=$18, preorder_eta=$19,
                  preorder_close_full=$20, updated_at=now()
            WHERE id=$21 RETURNING id`,
          [...values, id]
        );
        if (!result.rows[0]) throw new HttpError(404, 'El producto no existe.');
      } else {
        result = await db.query(
          `INSERT INTO products (code, category_id, name, collection, year, description, price,
                                 status, featured, cta, active, sort_order,
                                 discount_percent, discount_starts, discount_ends,
                                 is_preorder, preorder_goal, preorder_initial, preorder_eta, preorder_close_full)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20) RETURNING id`,
          values
        );
      }

      await setProductImages(db, result.rows[0].id, p.images);
      return result.rows[0].id;
    });

    cleanupOrphanImages().catch(console.error);
    return (await getProducts({ id: productId }))[0];
  } catch (error) {
    if (error.code === '23505') throw new HttpError(409, `Ya existe un producto con el código ${p.code}.`);
    throw error;
  }
}

router.get('/products', wrap(async (req, res) => res.json(await getProducts())));

router.post('/products', wrap(async (req, res) => res.status(201).json(await saveProduct(null, req.body))));

router.put('/products/:id', wrap(async (req, res) => res.json(await saveProduct(Number(req.params.id), req.body))));

// Cambios rápidos desde la tabla (activo, destacado, estado, precio, orden)
router.patch(
  '/products/:id',
  wrap(async (req, res) => {
    const allowed = {
      active: ['active', bool],
      featured: ['featured', bool],
      status: ['status', text],
      price: ['price', intOrNull],
      sortOrder: ['sort_order', intOrNull]
    };

    const sets = [];
    const values = [];
    for (const [key, [column, parse]] of Object.entries(allowed)) {
      if (key in req.body) {
        values.push(parse(req.body[key]));
        sets.push(`${column} = $${values.length}`);
      }
    }
    if (!sets.length) throw new HttpError(400, 'No hay cambios.');

    values.push(Number(req.params.id));
    const { rowCount } = await query(
      `UPDATE products SET ${sets.join(', ')}, updated_at = now() WHERE id = $${values.length}`,
      values
    );
    if (!rowCount) throw new HttpError(404, 'El producto no existe.');
    res.json((await getProducts({ id: Number(req.params.id) }))[0]);
  })
);

router.delete(
  '/products/:id',
  wrap(async (req, res) => {
    await query('DELETE FROM products WHERE id = $1', [Number(req.params.id)]);
    cleanupOrphanImages().catch(console.error);
    res.status(204).end();
  })
);

// ------------------------------------------------------------------
// Categorías
// ------------------------------------------------------------------

async function saveCategory(id, body) {
  const name = text(body.name);
  if (!name) throw new HttpError(400, 'El nombre de la categoría es obligatorio.');

  const values = [
    name,
    text(body.subtitle),
    text(body.description),
    intOrNull(body.imageId),
    intOrNull(body.sortOrder) ?? 0,
    body.active === undefined ? true : bool(body.active)
  ];

  try {
    if (id) {
      const { rowCount } = await query(
        `UPDATE categories SET name=$1, subtitle=$2, description=$3, image_id=$4, sort_order=$5, active=$6
          WHERE id=$7`,
        [...values, id]
      );
      if (!rowCount) throw new HttpError(404, 'La categoría no existe.');
    } else {
      await query(
        `INSERT INTO categories (name, subtitle, description, image_id, sort_order, active)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        values
      );
    }
  } catch (error) {
    if (error.code === '23505') throw new HttpError(409, `Ya existe la categoría "${name}".`);
    throw error;
  }

  cleanupOrphanImages().catch(console.error);
  return getCategories();
}

router.get('/categories', wrap(async (req, res) => res.json(await getCategories())));
router.post('/categories', wrap(async (req, res) => res.status(201).json(await saveCategory(null, req.body))));
router.put('/categories/:id', wrap(async (req, res) => res.json(await saveCategory(Number(req.params.id), req.body))));

router.delete(
  '/categories/:id',
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    const { rows } = await query('SELECT COUNT(*)::int AS n FROM products WHERE category_id = $1', [id]);
    if (rows[0].n > 0) {
      throw new HttpError(
        409,
        `Esta categoría tiene ${rows[0].n} producto(s). Muévelos a otra categoría antes de eliminarla.`
      );
    }
    await query('DELETE FROM categories WHERE id = $1', [id]);
    res.json(await getCategories());
  })
);

// ------------------------------------------------------------------
// Configuración del sitio (textos, WhatsApp, redes, bot)
// ------------------------------------------------------------------

router.get('/settings', wrap(async (req, res) => res.json(await getSite())));

router.put(
  '/settings',
  wrap(async (req, res) => {
    const current = await getSite();
    const next = { ...current };

    for (const key of Object.keys(DEFAULT_SITE)) {
      if (!(key in req.body) || key === 'bot' || key === 'payment') continue;
      const value = req.body[key];

      if (key.endsWith('ImageId')) next[key] = intOrNull(value);
      else if (typeof DEFAULT_SITE[key] === 'boolean') next[key] = bool(value);
      else if (key === 'storeDetails') {
        next[key] = (Array.isArray(value) ? value : [])
          .slice(0, 6)
          .map(d => ({ title: text(d?.title) || '', text: text(d?.text) || '' }))
          .filter(d => d.title || d.text);
      } else next[key] = value === null || value === undefined ? '' : String(value);
    }

    for (const group of ['bot', 'payment']) {
      if (!req.body[group] || typeof req.body[group] !== 'object') continue;
      const merged = { ...current[group] };
      for (const key of Object.keys(DEFAULT_SITE[group])) {
        if (!(key in req.body[group])) continue;
        const value = req.body[group][key];
        if (key === 'enabled') merged[key] = bool(value);
        else if (key.endsWith('ImageId')) merged[key] = intOrNull(value);
        else merged[key] = value === null || value === undefined ? '' : String(value);
      }
      next[group] = merged;
    }

    next.whatsappNumber = String(next.whatsappNumber || '').replace(/\D/g, '');
    if (next.whatsappNumber.length < 10) {
      throw new HttpError(400, 'El número de WhatsApp debe incluir el indicativo del país (ej. 573237478096).');
    }

    await query(
      `INSERT INTO settings (key, value) VALUES ('site', $1)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [next]
    );

    cleanupOrphanImages().catch(console.error);
    res.json(await getSite());
  })
);

// ------------------------------------------------------------------
// Preguntas frecuentes del bot
// ------------------------------------------------------------------

async function saveFaq(id, body) {
  const question = text(body.question);
  const answer = text(body.answer);
  if (!question || !answer) throw new HttpError(400, 'La pregunta y la respuesta son obligatorias.');

  const values = [
    question,
    answer,
    text(body.keywords),
    intOrNull(body.sortOrder) ?? 0,
    body.active === undefined ? true : bool(body.active)
  ];

  if (id) {
    const { rowCount } = await query(
      'UPDATE faqs SET question=$1, answer=$2, keywords=$3, sort_order=$4, active=$5 WHERE id=$6',
      [...values, id]
    );
    if (!rowCount) throw new HttpError(404, 'La pregunta no existe.');
  } else {
    await query('INSERT INTO faqs (question, answer, keywords, sort_order, active) VALUES ($1,$2,$3,$4,$5)', values);
  }
  return getFaqs();
}

router.get('/faqs', wrap(async (req, res) => res.json(await getFaqs())));
router.post('/faqs', wrap(async (req, res) => res.status(201).json(await saveFaq(null, req.body))));
router.put('/faqs/:id', wrap(async (req, res) => res.json(await saveFaq(Number(req.params.id), req.body))));
router.delete(
  '/faqs/:id',
  wrap(async (req, res) => {
    await query('DELETE FROM faqs WHERE id = $1', [Number(req.params.id)]);
    res.json(await getFaqs());
  })
);

// ------------------------------------------------------------------
// Pedidos
// ------------------------------------------------------------------

router.get('/orders', wrap(async (req, res) => res.json(await getOrders())));

router.patch(
  '/orders/:id',
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    const sets = [];
    const values = [];

    if ('status' in req.body) {
      if (!ORDER_STATUSES.includes(req.body.status)) throw new HttpError(400, 'Estado de pedido no válido.');
      values.push(req.body.status);
      sets.push(`status = $${values.length}`);
    }
    if ('adminNotes' in req.body) {
      values.push(text(req.body.adminNotes));
      sets.push(`admin_notes = $${values.length}`);
    }
    if (!sets.length) throw new HttpError(400, 'No hay cambios.');

    values.push(id);
    const { rowCount } = await query(
      `UPDATE orders SET ${sets.join(', ')}, updated_at = now() WHERE id = $${values.length}`,
      values
    );
    if (!rowCount) throw new HttpError(404, 'El pedido no existe.');
    res.json((await getOrders({ id }))[0]);
  })
);

router.delete(
  '/orders/:id',
  wrap(async (req, res) => {
    await query('DELETE FROM orders WHERE id = $1', [Number(req.params.id)]);
    res.status(204).end();
  })
);

// ------------------------------------------------------------------
// Reseñas
// ------------------------------------------------------------------

async function listReviews() {
  const { rows } = await query(
    `SELECT id, name, rating, comment, status, created_at AS "createdAt"
       FROM reviews ORDER BY created_at DESC LIMIT 500`
  );
  return rows;
}

router.get('/reviews', wrap(async (req, res) => res.json(await listReviews())));

router.patch(
  '/reviews/:id',
  wrap(async (req, res) => {
    if (!['pending', 'approved', 'hidden'].includes(req.body.status)) {
      throw new HttpError(400, 'Estado de reseña no válido.');
    }
    const { rowCount } = await query('UPDATE reviews SET status = $1 WHERE id = $2', [
      req.body.status,
      Number(req.params.id)
    ]);
    if (!rowCount) throw new HttpError(404, 'La reseña no existe.');
    res.json(await listReviews());
  })
);

router.delete(
  '/reviews/:id',
  wrap(async (req, res) => {
    await query('DELETE FROM reviews WHERE id = $1', [Number(req.params.id)]);
    res.json(await listReviews());
  })
);

// ------------------------------------------------------------------
// Administradores
// ------------------------------------------------------------------

const listAdmins = async () =>
  (await query('SELECT id, email, name, created_at AS "createdAt" FROM admins ORDER BY id')).rows;

router.get('/admins', wrap(async (req, res) => res.json(await listAdmins())));

router.post(
  '/admins',
  wrap(async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Escribe un correo válido.');
    if (password.length < 8) throw new HttpError(400, 'La contraseña debe tener al menos 8 caracteres.');

    try {
      await query('INSERT INTO admins (email, name, password_hash) VALUES ($1, $2, $3)', [
        email,
        text(req.body.name),
        await hashPassword(password)
      ]);
    } catch (error) {
      if (error.code === '23505') throw new HttpError(409, 'Ya existe un administrador con ese correo.');
      throw error;
    }
    res.status(201).json(await listAdmins());
  })
);

router.delete(
  '/admins/:id',
  wrap(async (req, res) => {
    const id = Number(req.params.id);
    if (id === Number(req.admin.id)) throw new HttpError(400, 'No puedes eliminar tu propia cuenta.');
    await query('DELETE FROM admins WHERE id = $1', [id]);
    res.json(await listAdmins());
  })
);

router.put(
  '/account/password',
  wrap(async (req, res) => {
    const current = String(req.body.currentPassword || '');
    const next = String(req.body.newPassword || '');
    if (next.length < 8) throw new HttpError(400, 'La nueva contraseña debe tener al menos 8 caracteres.');

    const { rows } = await query('SELECT password_hash FROM admins WHERE id = $1', [req.admin.id]);
    if (!rows[0] || !(await checkPassword(current, rows[0].password_hash))) {
      throw new HttpError(400, 'La contraseña actual no es correcta.');
    }

    await query('UPDATE admins SET password_hash = $1 WHERE id = $2', [await hashPassword(next), req.admin.id]);
    res.json({ ok: true });
  })
);

export { HttpError };
export default router;
