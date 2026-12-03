import { useState } from 'react';
import { api } from '../lib/api.js';
import { useAdmin } from './AdminApp.jsx';
import { SaveBar } from './ContentAdmin.jsx';
import { Field, Switch, useToast } from './ui.jsx';
import { useSiteForm } from './useSiteForm.js';

const STATUS = {
  pending: { label: 'Por aprobar', tone: 'order-warn' },
  approved: { label: 'Publicada', tone: 'order-ok' },
  hidden: { label: 'Oculta', tone: 'order-off' }
};

const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
const formatDate = value =>
  new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

export default function ReviewsAdmin() {
  const { data, setData } = useAdmin();
  const notify = useToast();
  const { form, set, save, busy, dirty } = useSiteForm();
  const [filter, setFilter] = useState('pending');

  const reviews = data.reviews || [];
  const approved = reviews.filter(r => r.status === 'approved');
  const average = approved.length ? approved.reduce((s, r) => s + r.rating, 0) / approved.length : 0;
  const pendingCount = reviews.filter(r => r.status === 'pending').length;

  const visible = reviews.filter(r => filter === 'all' || r.status === filter);

  const setStatus = async (review, status) => {
    try {
      const list = await api(`/admin/reviews/${review.id}`, { method: 'PATCH', body: { status } });
      setData(d => ({ ...d, reviews: list }));
      notify(status === 'approved' ? 'Reseña publicada.' : status === 'hidden' ? 'Reseña ocultada.' : 'Reseña actualizada.');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const remove = async review => {
    if (!window.confirm(`¿Eliminar la reseña de ${review.name}?`)) return;
    try {
      const list = await api(`/admin/reviews/${review.id}`, { method: 'DELETE' });
      setData(d => ({ ...d, reviews: list }));
      notify('Reseña eliminada.');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Reseñas</h1>
          <p>
            {approved.length} publicadas · promedio {average ? average.toFixed(1).replace('.', ',') : '—'} ★
            {pendingCount > 0 && ` · ${pendingCount} por aprobar`}
          </p>
        </div>
        <SaveBar dirty={dirty} busy={busy} onSave={save} />
      </div>

      <div className="card">
        <h2>Opciones</h2>
        <p className="hint">Cualquier visitante puede dejar una reseña con su nombre, estrellas y comentario, sin registrarse.</p>
        <div className="stack" style={{ gap: 12 }}>
          <Switch checked={form.reviewsEnabled} onChange={v => set('reviewsEnabled', v)} label="Mostrar la sección de reseñas" />
          <Switch
            checked={form.reviewsAutoApprove}
            onChange={v => set('reviewsAutoApprove', v)}
            label="Publicar reseñas nuevas sin revisarlas"
          />
          <p className="hint" style={{ margin: 0 }}>
            {form.reviewsAutoApprove
              ? 'Las reseñas aparecen en la página apenas se envían. Puedes ocultarlas después.'
              : 'Recomendado: las reseñas nuevas esperan tu aprobación antes de aparecer. Así evitas spam o comentarios ofensivos.'}
          </p>
        </div>
        <div className="form-grid form-grid-3" style={{ marginTop: 16 }}>
          <Field label="Etiqueta">
            <input value={form.reviewsEyebrow} onChange={e => set('reviewsEyebrow', e.target.value)} />
          </Field>
          <Field label="Título" hint="{texto} = azul, [texto] = rosado">
            <input value={form.reviewsTitle} onChange={e => set('reviewsTitle', e.target.value)} />
          </Field>
          <Field label="Descripción">
            <input value={form.reviewsDescription} onChange={e => set('reviewsDescription', e.target.value)} />
          </Field>
        </div>
      </div>

      <div className="toolbar" style={{ marginTop: 18 }}>
        {[
          ['pending', `Por aprobar (${pendingCount})`],
          ['approved', `Publicadas (${approved.length})`],
          ['hidden', 'Ocultas'],
          ['all', 'Todas']
        ].map(([key, label]) => (
          <button key={key} className={`btn btn-sm${filter === key ? ' btn-dark' : ''}`} onClick={() => setFilter(key)}>
            {label}
          </button>
        ))}
      </div>

      {visible.length === 0 && (
        <div className="card" style={{ textAlign: 'center', color: 'var(--muted)' }}>
          {filter === 'pending' ? 'No hay reseñas esperando aprobación. 🎉' : 'No hay reseñas aquí.'}
        </div>
      )}

      {visible.map(review => (
        <div key={review.id} className="list-item review-admin">
          <div className="grow">
            <div className="row" style={{ gap: 8 }}>
              <strong>{review.name}</strong>
              <span className="review-admin-stars">{stars(review.rating)}</span>
              <span className={`badge ${STATUS[review.status]?.tone}`}>{STATUS[review.status]?.label}</span>
            </div>
            <p className="review-admin-text">{review.comment}</p>
            <small>{formatDate(review.createdAt)}</small>
          </div>
          <div className="review-admin-actions">
            {review.status !== 'approved' && (
              <button className="btn btn-sm btn-primary" onClick={() => setStatus(review, 'approved')}>
                Publicar
              </button>
            )}
            {review.status !== 'hidden' && (
              <button className="btn btn-sm" onClick={() => setStatus(review, 'hidden')}>
                Ocultar
              </button>
            )}
            <button className="btn btn-sm btn-danger" onClick={() => remove(review)}>
              Eliminar
            </button>
          </div>
        </div>
      ))}
    </>
  );
}
