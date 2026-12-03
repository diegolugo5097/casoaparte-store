import { useState } from 'react';
import { api } from '../lib/api.js';
import { Reveal } from '../lib/reveal.jsx';
import { Stars, StarInput } from './Stars.jsx';

const COLORS = ['#1E97E0', '#F83189', '#1E4C9E', '#f5a524', '#22c55e', '#8b5cf6'];

const colorFor = name => {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORS[hash % COLORS.length];
};

function timeAgo(value) {
  const days = Math.floor((Date.now() - new Date(value).getTime()) / 86400000);
  if (days < 1) return 'hoy';
  if (days === 1) return 'ayer';
  if (days < 30) return `hace ${days} días`;
  const months = Math.floor(days / 30);
  if (months < 12) return `hace ${months} ${months === 1 ? 'mes' : 'meses'}`;
  const years = Math.floor(months / 12);
  return `hace ${years} ${years === 1 ? 'año' : 'años'}`;
}

function ReviewForm({ onClose, onPublished }) {
  const [form, setForm] = useState({ name: '', rating: 0, comment: '', website: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(null);

  const set = (key, value) => setForm(f => ({ ...f, [key]: value }));

  const submit = async event => {
    event.preventDefault();
    if (!form.rating) return setError('Elige cuántas estrellas nos das.');
    setBusy(true);
    setError('');
    try {
      const result = await api('/reviews', { method: 'POST', auth: false, body: form });
      setSent(result);
      if (result.published) {
        onPublished({
          id: `local-${Date.now()}`,
          name: form.name.trim(),
          rating: form.rating,
          comment: form.comment.trim(),
          createdAt: new Date().toISOString()
        });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <div className="review-form review-thanks">
        <div className="review-thanks-icon">💖</div>
        <h3>¡Gracias por tu reseña!</h3>
        <p>
          {sent.published
            ? 'Ya está publicada. Nos ayuda muchísimo.'
            : 'La publicaremos en cuanto la revisemos. Nos ayuda muchísimo.'}
        </p>
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Cerrar
        </button>
      </div>
    );
  }

  return (
    <form className="review-form" onSubmit={submit}>
      <div className="review-form-head">
        <h3>Califica tu experiencia</h3>
        <button type="button" className="review-form-close" onClick={onClose} aria-label="Cerrar">
          ×
        </button>
      </div>

      <StarInput value={form.rating} onChange={value => set('rating', value)} />

      <label>
        <span>Tu nombre</span>
        <input required minLength={2} maxLength={60} value={form.name} onChange={e => set('name', e.target.value)} />
      </label>

      <label>
        <span>Tu reseña</span>
        <textarea
          required
          minLength={5}
          maxLength={600}
          rows={4}
          placeholder="¿Qué compraste? ¿Cómo fue la atención, el pago y la entrega?"
          value={form.comment}
          onChange={e => set('comment', e.target.value)}
        />
        <small>{form.comment.length}/600</small>
      </label>

      {/* Campo trampa contra bots (invisible para las personas) */}
      <input
        className="hp-field"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        value={form.website}
        onChange={e => set('website', e.target.value)}
      />

      {error && <div className="cart-error">{error}</div>}

      <button className="btn btn-primary" disabled={busy}>
        {busy ? 'Enviando…' : 'Publicar reseña'}
      </button>
    </form>
  );
}

export default function ReviewsSection({ site, reviews, formOpen, setFormOpen, SectionHeader }) {
  const [items, setItems] = useState(reviews.items);
  const [visible, setVisible] = useState(6);
  const stats = reviews.stats;

  return (
    <section className="section reviews-section" id="resenas">
      <div className="container">
        <SectionHeader eyebrow={site.reviewsEyebrow} title={site.reviewsTitle} description={site.reviewsDescription} />

        <div className="reviews-layout">
          <Reveal variant="left" className="reviews-summary">
            {stats.count > 0 ? (
              <>
                <div className="reviews-average">{stats.average.toFixed(1).replace('.', ',')}</div>
                <Stars value={stats.average} size={24} />
                <p className="reviews-count">
                  {stats.count} reseña{stats.count === 1 ? '' : 's'}
                </p>
                <div className="reviews-bars">
                  {[5, 4, 3, 2, 1].map(star => {
                    const n = stats.distribution[star] || 0;
                    return (
                      <div key={star} className="reviews-bar">
                        <span>{star}★</span>
                        <div>
                          <i style={{ '--w': `${stats.count ? (n / stats.count) * 100 : 0}%` }} />
                        </div>
                        <b>{n}</b>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="reviews-empty-icon">⭐</div>
                <p className="reviews-count">Aún no hay reseñas. ¡Sé el primero en calificarnos!</p>
              </>
            )}
            <button type="button" className="btn btn-primary" onClick={() => setFormOpen(true)}>
              ✍️ Escribir una reseña
            </button>
          </Reveal>

          <div className="reviews-main">
            {formOpen && (
              <ReviewForm
                onClose={() => setFormOpen(false)}
                onPublished={review => setItems(list => [review, ...list])}
              />
            )}

            <div className="reviews-grid">
              {items.slice(0, visible).map((review, index) => (
                <Reveal key={review.id} delay={(index % 2) * 90} className="review-card">
                  <div className="review-head">
                    <span className="review-avatar" style={{ background: colorFor(review.name) }}>
                      {review.name.trim()[0]?.toUpperCase()}
                    </span>
                    <div>
                      <strong>{review.name}</strong>
                      <span>{timeAgo(review.createdAt)}</span>
                    </div>
                    <Stars value={review.rating} size={15} />
                  </div>
                  <p>{review.comment}</p>
                </Reveal>
              ))}
            </div>

            {items.length > visible && (
              <div className="catalog-more">
                <button className="btn btn-secondary" onClick={() => setVisible(v => v + 6)}>
                  Ver más reseñas
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
