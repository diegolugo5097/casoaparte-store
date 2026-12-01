import { Field, ImageField } from './ui.jsx';
import { useSiteForm } from './useSiteForm.js';

export function SaveBar({ dirty, busy, onSave }) {
  return (
    <div className="row">
      {dirty && <span style={{ fontSize: '0.8rem', color: '#b54708', fontWeight: 700 }}>Cambios sin guardar</span>}
      <button className="btn btn-primary" onClick={onSave} disabled={busy || !dirty}>
        {busy ? 'Guardando…' : 'Guardar cambios'}
      </button>
    </div>
  );
}

export default function ContentAdmin() {
  const { form, set, save, busy, dirty } = useSiteForm();

  const text = (key, label, hint, props = {}) => (
    <Field label={label} hint={hint} className={props.full ? 'full' : ''}>
      {props.area ? (
        <textarea rows={props.rows || 3} value={form[key] || ''} onChange={e => set(key, e.target.value)} />
      ) : (
        <input value={form[key] || ''} onChange={e => set(key, e.target.value)} placeholder={props.placeholder} />
      )}
    </Field>
  );

  const details = form.storeDetails || [];
  const setDetail = (index, key, value) =>
    set(
      'storeDetails',
      details.map((d, i) => (i === index ? { ...d, [key]: value } : d))
    );

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Contenido del sitio</h1>
          <p>Textos e imágenes de cada sección de la página.</p>
        </div>
        <SaveBar dirty={dirty} busy={busy} onSave={save} />
      </div>

      <div className="card">
        <h2>Identidad</h2>
        <p className="hint">Nombre, logo y descripción para buscadores.</p>
        <div className="form-grid">
          {text('storeName', 'Nombre de la tienda')}
          {text('metaDescription', 'Descripción para Google', 'Una frase corta que aparece en los resultados de búsqueda.')}
          <Field label="Logo" className="full" hint="Se muestra en el encabezado y en la sección «La tienda».">
            <ImageField round value={form.logoImageId} onChange={id => set('logoImageId', id)} maxSize={800} />
          </Field>
        </div>
      </div>

      <div className="card">
        <h2>Portada (hero)</h2>
        <p className="hint">
          En el título, cada renglón va en una línea. Usa {'{texto}'} para pintarlo de azul y [texto] para rosado.
        </p>
        <div className="form-grid">
          {text('heroKicker', 'Texto superior')}
          {text('heroBadge', 'Etiqueta rosada', 'Déjalo vacío para ocultarla.')}
          {text('heroTitle', 'Título grande', null, { area: true, full: true, rows: 3 })}
          {text('heroDescription', 'Descripción', null, { area: true, full: true })}
          {text('heroPrimaryCta', 'Botón principal')}
          {text('heroSecondaryCta', 'Botón secundario')}
          <Field label="Imagen destacada" className="full" hint="Ideal: figura con fondo transparente.">
            <ImageField value={form.heroImageId} onChange={id => set('heroImageId', id)} maxSize={1200} />
          </Field>
        </div>
      </div>

      <div className="card">
        <h2>Secciones</h2>
        <p className="hint">Encabezados de Colecciones, Ofertas, Destacados y Catálogo. La sección de Ofertas solo aparece cuando hay descuentos activos.</p>
        <div className="form-grid form-grid-3">
          {text('preordersEyebrow', 'Pre-ventas · etiqueta')}
          {text('preordersTitle', 'Pre-ventas · título', null, { area: true, rows: 2 })}
          {text('preordersDescription', 'Pre-ventas · descripción', null, { area: true })}
          {text('offersEyebrow', 'Ofertas · etiqueta')}
          {text('offersTitle', 'Ofertas · título', null, { area: true, rows: 2 })}
          {text('offersDescription', 'Ofertas · descripción', null, { area: true })}
          {text('categoriesEyebrow', 'Colecciones · etiqueta')}
          {text('featuredEyebrow', 'Destacados · etiqueta')}
          {text('catalogEyebrow', 'Catálogo · etiqueta')}
          {text('categoriesTitle', 'Colecciones · título', null, { area: true, rows: 2 })}
          {text('featuredTitle', 'Destacados · título', null, { area: true, rows: 2 })}
          {text('catalogTitle', 'Catálogo · título', null, { area: true, rows: 2 })}
          {text('categoriesDescription', 'Colecciones · descripción', null, { area: true })}
          {text('featuredDescription', 'Destacados · descripción', null, { area: true })}
          {text('catalogDescription', 'Catálogo · descripción', null, { area: true })}
        </div>
      </div>

      <div className="card">
        <h2>La tienda</h2>
        <p className="hint">Bloque azul al final de la página.</p>
        <div className="form-grid">
          {text('storeEyebrow', 'Etiqueta')}
          {text('storeTitle', 'Título')}
          {text('storeText', 'Texto', null, { area: true, full: true, rows: 4 })}
        </div>

        <div className="stack" style={{ marginTop: 16, gap: 10 }}>
          <strong style={{ fontSize: '0.85rem' }}>Puntos destacados</strong>
          {details.map((detail, index) => (
            <div key={index} className="row" style={{ alignItems: 'flex-start' }}>
              <input
                className="input"
                style={{ flex: '1 1 180px' }}
                placeholder="Título"
                value={detail.title}
                onChange={e => setDetail(index, 'title', e.target.value)}
              />
              <input
                className="input"
                style={{ flex: '2 1 260px' }}
                placeholder="Descripción"
                value={detail.text}
                onChange={e => setDetail(index, 'text', e.target.value)}
              />
              <button
                className="btn btn-sm btn-danger"
                style={{ marginTop: 4 }}
                onClick={() => set('storeDetails', details.filter((_, i) => i !== index))}
              >
                ✕
              </button>
            </div>
          ))}
          {details.length < 6 && (
            <button
              className="btn btn-sm"
              style={{ justifySelf: 'start' }}
              onClick={() => set('storeDetails', [...details, { title: '', text: '' }])}
            >
              + Agregar punto
            </button>
          )}
        </div>
      </div>

      <div className="card">
        <h2>Redes sociales y pie de página</h2>
        <p className="hint">Pega el enlace completo. Las redes vacías no se muestran.</p>
        <div className="form-grid">
          {text('instagram', 'Instagram', null, { placeholder: 'https://instagram.com/…' })}
          {text('facebook', 'Facebook', null, { placeholder: 'https://facebook.com/…' })}
          {text('tiktok', 'TikTok', null, { placeholder: 'https://tiktok.com/@…' })}
          {text('footerText', 'Texto del pie de página')}
        </div>
      </div>

      <div className="row" style={{ justifyContent: 'flex-end', marginTop: 18 }}>
        <SaveBar dirty={dirty} busy={busy} onSave={save} />
      </div>
    </>
  );
}
