import { useState } from 'react';
import { api } from '../lib/api.js';
import { imageUrl } from '../lib/format.js';
import { useAdmin } from './AdminApp.jsx';
import { Drawer, Field, ImageField, Switch, useToast } from './ui.jsx';

function CategoryEditor({ category, onClose }) {
  const { setData } = useAdmin();
  const notify = useToast();
  const isNew = !category.id;
  const [form, setForm] = useState({ subtitle: '', description: '', imageId: null, sortOrder: '', active: true, ...category });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key, value) => setForm(f => ({ ...f, [key]: value }));

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const categories = await api(isNew ? '/admin/categories' : `/admin/categories/${category.id}`, {
        method: isNew ? 'POST' : 'PUT',
        body: form
      });
      setData(d => ({
        ...d,
        categories,
        products: d.products.map(p => ({ ...p, category: categories.find(c => c.id === p.categoryId)?.name ?? null }))
      }));
      notify('Categoría guardada.');
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Drawer
      title={isNew ? 'Nueva categoría' : `Editar ${category.name}`}
      onClose={onClose}
      footer={
        <>
          <span className="spacer" />
          <button className="btn" onClick={onClose}>
            Cancelar
          </button>
          <button className="btn btn-primary" onClick={save} disabled={busy}>
            {busy ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      }
    >
      <div className="stack">
        {error && <div className="error-box">{error}</div>}
        <Field label="Nombre *">
          <input value={form.name || ''} onChange={e => set('name', e.target.value)} />
        </Field>
        <Field label="Subtítulo" hint="Ej: Figuras · Colecciones · Promos">
          <input value={form.subtitle || ''} onChange={e => set('subtitle', e.target.value)} />
        </Field>
        <Field label="Descripción (se ve en la tarjeta de la portada)">
          <textarea rows={3} value={form.description || ''} onChange={e => set('description', e.target.value)} />
        </Field>
        <Field label="Imagen de la tarjeta" hint="Ideal: figura recortada con fondo transparente (PNG/WebP).">
          <ImageField value={form.imageId} onChange={id => set('imageId', id)} maxSize={1000} />
        </Field>
        <Field label="Orden" hint="Menor número = aparece primero.">
          <input type="number" value={form.sortOrder ?? ''} onChange={e => set('sortOrder', e.target.value)} />
        </Field>
        <Switch checked={form.active} onChange={v => set('active', v)} label="Visible en la tienda" />
      </div>
    </Drawer>
  );
}

export default function CategoriesAdmin() {
  const { data, setData } = useAdmin();
  const notify = useToast();
  const [editing, setEditing] = useState(null);

  const remove = async category => {
    if (!window.confirm(`¿Eliminar la categoría "${category.name}"?`)) return;
    try {
      const categories = await api(`/admin/categories/${category.id}`, { method: 'DELETE' });
      setData(d => ({ ...d, categories }));
      notify('Categoría eliminada.');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Categorías</h1>
          <p>Aparecen como tarjetas en la portada y como filtros del catálogo.</p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => setEditing({ sortOrder: (data.categories.at(-1)?.sortOrder || 0) + 10 })}
        >
          + Nueva categoría
        </button>
      </div>

      {data.categories.map(c => (
        <div key={c.id} className="list-item">
          {c.imageId ? <img src={imageUrl(c.imageId)} alt="" /> : <div className="thumb thumb-empty" style={{ width: 56, height: 56 }}>SIN IMG</div>}
          <div className="grow">
            <strong>
              {c.name} {!c.active && <span className="badge">Oculta</span>}
            </strong>
            <small>
              {c.productCount} productos activos · {c.subtitle || 'Sin subtítulo'}
            </small>
          </div>
          <button className="btn btn-sm" onClick={() => setEditing(c)}>
            Editar
          </button>
          <button className="btn btn-sm btn-danger" onClick={() => remove(c)}>
            Eliminar
          </button>
        </div>
      ))}

      {editing && <CategoryEditor category={editing} onClose={() => setEditing(null)} />}
    </>
  );
}
