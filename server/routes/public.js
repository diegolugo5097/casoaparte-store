import { Router } from 'express';
import { query } from '../db.js';
import { getPublicReviews } from './reviews.js';
import { getSite, getCategories, getProducts, getFaqs, activeDiscount, preorderInfo } from '../data.js';

const router = Router();

/** Todo lo que necesita la tienda pública en una sola llamada. */
router.get('/bootstrap', async (req, res, next) => {
  try {
    const [site, categories, products, faqs, reviews] = await Promise.all([
      getSite(),
      getCategories({ onlyActive: true }),
      getProducts({ onlyActive: true }),
      getFaqs({ onlyActive: true }),
      getPublicReviews()
    ]);

    const activeCategoryIds = new Set(categories.map(c => c.id));

    res.set('Cache-Control', 'no-cache');
    res.json({
      site,
      categories,
      products: products
        .filter(p => p.categoryId === null || activeCategoryIds.has(p.categoryId))
        .map(product => {
          const {
            active, sortOrder, discountPercent, discountStarts, discountEnds,
            isPreorder, preorderGoal, preorderInitial, preorderEta, preorderCloseFull, orderedCount,
            ...p
          } = product;
          return {
            ...p,
            discount: activeDiscount(product),
            preorder: preorderInfo(product)
          };
        }),
      faqs: faqs.map(({ id, question, answer, keywords }) => ({ id, question, answer, keywords })),
      reviews: site.reviewsEnabled ? reviews : { items: [], stats: { count: 0, average: 0, distribution: {} } }
    });
  } catch (error) {
    next(error);
  }
});

/** Sirve imágenes guardadas en la base. Son inmutables: un cambio crea un ID nuevo. */
router.get('/images/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).end();

    const { rows } = await query('SELECT data, mime FROM images WHERE id = $1', [id]);
    if (!rows[0]) return res.status(404).end();

    res.set('Content-Type', rows[0].mime);
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(rows[0].data);
  } catch (error) {
    next(error);
  }
});

export default router;
