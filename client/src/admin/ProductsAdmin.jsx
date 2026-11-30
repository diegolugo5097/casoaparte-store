import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { STATUSES, formatPrice, imageUrl, normalize } from '../lib/format.js';
import { useAdmin } from './AdminApp.jsx';
import { Drawer, Field, GalleryEditor, Switch, useToast } from './ui.jsx';

const CTA_SUGGESTIONS = ['Consultar', '¡A Estrenar!', '¡Arma tu colección ya!', 'Pedir por WhatsApp', 'Reservar'];

const EMPTY = {
  code: '',
  name: '',
  categoryId: '',
  collection: '',
  year: '',
  description: '',
  price: '',
  status: 'Disponible',
  featured: false,
  cta: 'Consultar',
  active: true,
  sortOrder: '',
  images: []
};

/** Sugiere el siguiente código según los productos de la categoría (KM061 → KM062). */
function suggestCode(products, categoryId) {
  const codes = products.filter(p => String(p.categoryId) === String(categoryId)).map(p => p.code);
  const parsed = codes.map(c => c.match(/^([A-Z]+)(\d+)$/)).filter(Boolean);
  if (!parsed.length) return '';
  const prefix = parsed[0][1];
  const width = parsed[0][2].length;
  const max = Math.max(...parsed.filter(m => m[1] === prefix).map(m => Number(m[2])));
  return `${prefix}${String(max + 1).padStart(width, '0')}`;
}

function ProductEditor({ product, onClose, onSaved, onDeleted }) {
  const { data } = useAdmin();
  const notify = useToast();
  const isNew = !product.id;
  const [form, setForm] = useState(() => ({
    ...EMPTY,
    ...product,
    categoryId: product.categoryId ?? '',
    year: product.year ?? '',
    price: product.price ?? '',
    sortOrder: product.sortOrder ?? '',
    images: product.images || []
  }));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key, value) => setForm(f => ({ ...f, [key]: value }));

  const changeCategory = value => {
    setForm(f => ({
      ...f,
      categoryId: value,
      code: isNew && !f.code ? suggestCode(data.products, value) : f.code
    }));
  };

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const body = {
        ...form,
        sortOrder:
          form.sortOrder === ''
            ? isNew
              ? Math.max(0, ...data.products.map(p => p.sortOrder)) + 10
              : 0
            : form.sortOrder
      };
      const saved = await api(isNew ? '/admin/products' : `/admin/products/${product.id}`, {
        method: isNew ? 'POST' : 'PUT',
        body
      });
      notify(isNew ? 'Producto creado.' : 'Cambios guardados.');
      onSaved(saved);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`¿Eliminar "${product.name}"? Esta acción no se puede deshacer.`)) return;
    try {
      await api(`/admin/products/${product.id}`, { method: 'DELETE' });
      notify('Producto eliminado.');
      onDeleted(product.id);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <Drawer
      title={isNew ? 'Nuevo producto' : `Editar ${product.code}`}
      onClose={onClose}
      footer={
        <>
          {!isNew && (
            <button className="btn btn-danger" onClick={remove}>
              Eliminar
            </button>
          )}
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

        <div className="card">
          <h2>Fotos</h2>
          <p className="hint">
            La primera es la principal. Arrastra para reordenar. Se optimizan automáticamente (jpg, png, webp, jfif…).
          </p>
          <GalleryEditor images={form.images} onChange={images => set('images', images)} />
        </div>

        <div className="form-grid">
          <Field label="Categoría">
            <select value={form.categoryId} onChange={e => changeCategory(e.target.value)}>
              <option value="">Sin categoría</option>
              {data.categories.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Código *" hint="Único. Ej: KM062, DND005, BAN020">
            <input value={form.code} onChange={e => set('code', e.target.value.toUpperCase())} />
          </Field>
          <Field label="Nombre del producto *" className="full">
            <input value={form.name} onChange={e => set('name', e.target.value)} />
          </Field>
          <Field label="Colección / editorial">
            <input value={form.collection || ''} onChange={e => set('collection', e.target.value)} />
          </Field>
          <Field label="Año">
            <input type="number" value={form.year} onChange={e => set('year', e.target.value)} />
          </Field>
          <Field label="Descripción" className="full">
            <textarea rows={6} value={form.description || ''} onChange={e => set('description', e.target.value)} />
          </Field>
          <Field label="Precio (COP)" hint={form.price ? formatPrice(form.price) : 'Vacío = "Consultar"'}>
            <input inputMode="numeric" value={form.price} onChange={e => set('price', e.target.value.replace(/\D/g, ''))} />
          </Field>
          <Field label="Estado">
            <select value={form.status} onChange={e => set('status', e.target.value)}>
              {[...new Set([...STATUSES, form.status])].map(s => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label="Texto del botón" hint="El botón abre WhatsApp con los datos del producto.">
            <input list="cta-list" value={form.cta || ''} onChange={e => set('cta', e.target.value)} />
            <datalist id="cta-list">
              {CTA_SUGGESTIONS.map(c => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
          <Field label="Orden" hint="Menor número = aparece primero.">
            <input type="number" value={form.sortOrder} onChange={e => set('sortOrder', e.target.value)} />
          </Field>
        </div>

        <div className="row" style={{ gap: 28 }}>
          <Switch checked={form.active} onChange={v => set('active', v)} label="Visible en la tienda" />
          <Switch pink checked={form.featured} onChange={v => set('featured', v)} label="Destacado" />
        </div>
      </div>
    </Drawer>
  );
}

export default function ProductsAdmin() {
  const { data, setData } = useAdmin();
  const notify = useToast();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [filter, setFilter] = useState('');
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    if (params.get('nuevo')) {
      setEditing({ ...EMPTY });
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  const products = data.products;

  const visible = useMemo(() => {
    const terms = normalize(search).split(/\s+/).filter(Boolean);
    return products.filter(p => {
      if (category && String(p.categoryId) !== category) return false;
      if (filter === 'inactive' && p.active) return false;
      if (filter === 'featured' && !p.featured) return false;
      if (filter === 'noimages' && p.images.length) return false;
      if (filter === 'noprice' && p.price) return false;
      const hay = normalize(`${p.code} ${p.name} ${p.collection}`);
      return terms.every(t => hay.includes(t));
    });
  }, [products, search, category, filter]);

  const replaceProduct = saved =>
    setData(d => {
      const exists = d.products.some(p => p.id === saved.id);
      const list = exists ? d.products.map(p => (p.id === saved.id ? saved : p)) : [...d.products, saved];
      return { ...d, products: list.sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id) };
    });

  const quick = async (product, changes) => {
    try {
      replaceProduct(await api(`/admin/products/${product.id}`, { method: 'PATCH', body: changes }));
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Productos</h1>
          <p>
            {products.length} productos · {products.filter(p => p.active).length} visibles
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setEditing({ ...EMPTY })}>
          + Nuevo producto
        </button>
      </div>

      <div className="toolbar">
        <input
          className="input"
          type="search"
          placeholder="Buscar por código o nombre…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select className="input" value={category} onChange={e => setCategory(e.target.value)}>
          <option value="">Todas las categorías</option>
          {data.categories.map(c => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select className="input" value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="">Todos</option>
          <option value="featured">Destacados</option>
          <option value="inactive">Ocultos</option>
          <option value="noimages">Sin fotos</option>
          <option value="noprice">Sin precio</option>
        </select>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th />
              <th>Producto</th>
              <th className="hide-sm">Categoría</th>
              <th>Precio</th>
              <th className="hide-sm">Estado</th>
              <th>Destacado</th>
              <th>Visible</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {visible.map(p => (
              <tr key={p.id} className={p.active ? '' : 'inactive'}>
                <td>
                  {p.images[0] ? (
                    <img className="thumb" src={imageUrl(p.images[0])} alt="" loading="lazy" />
                  ) : (
                    <div className="thumb thumb-empty">SIN FOTO</div>
                  )}
                </td>
                <td className="name-cell">
                  <strong title={p.name}>{p.name}</strong>
                  <span className="code">
                    {p.code} · {p.images.length} foto{p.images.length === 1 ? '' : 's'}
                  </span>
                </td>
                <td className="hide-sm">
                  <span className="badge">{p.category || 'Sin categoría'}</span>
                </td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  {p.price ? formatPrice(p.price) : <span className="badge warn">Consultar</span>}
                </td>
                <td className="hide-sm">
                  <select
                    className="status-select"
                    value={p.status}
                    onChange={e => quick(p, { status: e.target.value })}
                  >
                    {[...new Set([...STATUSES, p.status])].map(s => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </td>
                <td>
                  <Switch pink checked={p.featured} onChange={v => quick(p, { featured: v })} />
                </td>
                <td>
                  <Switch checked={p.active} onChange={v => quick(p, { active: v })} />
                </td>
                <td>
                  <button className="btn btn-sm" onClick={() => setEditing(p)}>
                    Editar
                  </button>
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={8} style={{ padding: 30, textAlign: 'center', color: 'var(--muted)' }}>
                  No hay productos con esos filtros.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <ProductEditor
          product={editing}
          onClose={() => setEditing(null)}
          onSaved={saved => {
            replaceProduct(saved);
            setEditing(null);
          }}
          onDeleted={id => {
            setData(d => ({ ...d, products: d.products.filter(p => p.id !== id) }));
            setEditing(null);
          }}
        />
      )}
    </>
  );
}
