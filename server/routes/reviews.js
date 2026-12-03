import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { query } from '../db.js';
import { getSite } from '../data.js';

const router = Router();

const reviewLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 4,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Ya enviaste varias reseñas. Inténtalo de nuevo más tarde.' }
});

const clean = (value, max) =>
  String(value ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim()
    .slice(0, max);

/** Reseñas publicadas y estadísticas (promedio, total y cuántas de cada estrella). */
export async function getPublicReviews(limit = 30) {
  const [list, stats] = await Promise.all([
    query(
      `SELECT id, name, rating, comment, created_at AS "createdAt"
         FROM reviews WHERE status = 'approved'
        ORDER BY created_at DESC LIMIT $1`,
      [limit]
    ),
    query(
      `SELECT rating, COUNT(*)::int AS n FROM reviews WHERE status = 'approved' GROUP BY rating`
    )
  ]);

  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  stats.rows.forEach(r => (distribution[r.rating] = r.n));
  const count = Object.values(distribution).reduce((a, b) => a + b, 0);
  const sum = Object.entries(distribution).reduce((a, [stars, n]) => a + stars * n, 0);

  return {
    items: list.rows,
    stats: { count, average: count ? Math.round((sum / count) * 10) / 10 : 0, distribution }
  };
}

router.post('/reviews', reviewLimiter, async (req, res, next) => {
  try {
    // Campo trampa: los humanos no lo ven; los bots de spam lo llenan
    if (req.body.website) return res.status(201).json({ ok: true, published: false });

    const name = clean(req.body.name, 60);
    const comment = clean(req.body.comment, 600);
    const rating = Math.round(Number(req.body.rating));

    if (name.length < 2) return res.status(400).json({ error: 'Escribe tu nombre.' });
    if (!(rating >= 1 && rating <= 5)) return res.status(400).json({ error: 'Elige de 1 a 5 estrellas.' });
    if (comment.length < 5) return res.status(400).json({ error: 'Cuéntanos un poco más en tu reseña.' });
    if ((comment.match(/https?:\/\//g) || []).length > 1) {
      return res.status(400).json({ error: 'La reseña no puede tener enlaces.' });
    }

    const site = await getSite();
    if (!site.reviewsEnabled) return res.status(403).json({ error: 'Las reseñas están desactivadas.' });

    const status = site.reviewsAutoApprove ? 'approved' : 'pending';
    await query('INSERT INTO reviews (name, rating, comment, status) VALUES ($1, $2, $3, $4)', [
      name,
      rating,
      comment,
      status
    ]);

    res.status(201).json({ ok: true, published: status === 'approved' });
  } catch (error) {
    next(error);
  }
});

export default router;
