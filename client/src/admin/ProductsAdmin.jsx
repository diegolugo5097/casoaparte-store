import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { STATUSES, formatPrice, imageUrl, normalize } from '../lib/format.js';
import { useAdmin } from './AdminApp.jsx';
import { Drawer, Field, GalleryEditor, Switch, useToast } from './ui.jsx';

const CTA_SUGGESTIONS = ['Consultar', '¡A Estrenar!', '¡Arma tu colección ya!', 'Pedir por WhatsApp', 'Reservar'];

const pad = n => String(n).padStart(2, '0');

/** ISO → valor para <input type="datetime-local"> en la hora del navegador. */
function toLocalInput(value) {
  if (!value) return '';
  const d = new Date(value);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const fromLocalInput = value => (value ? new Date(value).toISOString() : null);

/** Estado del descuento según las fechas: active | scheduled | expired | null. */
export function discountStatus(p, now = Date.now()) {
  if (!p.discountPercent) return null;
  if (p.discountStarts && new Date(p.discountStarts).getTime() > now) return 'scheduled';
  if (p.discountEnds && new Date(p.discountEnds).getTime() <= now) return 'expired';
  return 'active';
}

const STATUS_LABEL = { active: 'Activo', scheduled: 'Programado', expired: 'Vencido' };
const discounted = (price, percent) => Math.round((price * (100 - percent)) / 100 / 100) * 100;

function DiscountEditor({ form, set }) {
  const percent = Number(form.discountPercent) || 0;
  const price = Number(form.price) || 0;

  const setEndIn = hours => {
    const end = new Date(Date.now() + hours * 3600 * 1000);
    end.setMinutes(59, 0, 0);
    set('discountEnds', toLocalInput(end));
  };

  const endOfMonth = () => {
    const now = new Date();
    set('discountEnds', toLocalInput(new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59)));
  };

  const status = discountStatus({
    discountPercent: percent,
    discountStarts: fromLocalInput(form.discountStarts),
    discountEnds: fromLocalInput(form.discountEnds)
  });

  return (
    <div className="card">
      <div className="row">
        <div>
          <h2>Descuento</h2>
          <p className="hint" style={{ marginBottom: 0 }}>
            Se aplica solo entre las fechas que elijas y desaparece al vencer. Sin fechas = activo hasta que lo quites.
          </p>
        </div>
        <span className="spacer" />
        {status && <span className={`badge discount-${status}`}>{STATUS_LABEL[status]}</span>}
      </div>

      <div className="row" style={{ margin: '16px 0 12px' }}>
        {[10, 15, 20, 30, 50].map(value => (
          <button
            key={value}
            type="button"
            className={`btn btn-sm${percent === value ? ' btn-primary' : ''}`}
            onClick={() => set('discountPercent', value)}
          >
            -{value}%
          </button>
        ))}
        <input
          className="input"
          style={{ width: 110, minHeight: 32 }}
          type="number"
          min={0}
          max={95}
          placeholder="Otro %"
          value={form.discountPercent}
          onChange={e => set('discountPercent', e.target.value)}
        />
        {percent > 0 && (
          <button
            type="button"
            className="btn btn-sm btn-danger"
            onClick={() => {
              set('discountPercent', '');
              set('discountStarts', '');
              set('discountEnds', '');
            }}
          >
            Quitar descuento
          </button>
        )}
      </div>

      {percent > 0 && (
        <>
          <div className="form-grid">
            <Field label="Empieza" hint="Vacío = desde ya.">
              <input
                type="datetime-local"
                value={form.discountStarts}
                onChange={e => set('discountStarts', e.target.value)}
              />
            </Field>
            <Field label="Termina" hint="Vacío = sin fecha de fin.">
              <input type="datetime-local" value={form.discountEnds} onChange={e => set('discountEnds', e.target.value)} />
            </Field>
          </div>

          <div className="row" style={{ marginTop: 10 }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--muted)' }}>Duración rápida:</span>
            <button type="button" className="btn btn-sm" onClick={() => setEndIn(24)}>24 horas</button>
            <button type="button" className="btn btn-sm" onClick={() => setEndIn(72)}>3 días</button>
            <button type="button" className="btn btn-sm" onClick={() => setEndIn(168)}>1 semana</button>
            <button type="button" className="btn btn-sm" onClick={endOfMonth}>Hasta fin de mes</button>
            <button type="button" className="btn btn-sm" onClick={() => set('discountEnds', '')}>Sin fin</button>
          </div>

          <div className="discount-preview">
            {price ? (
              <>
                <s>{formatPrice(price)}</s>
                <strong>{formatPrice(discounted(price, percent))}</strong>
                <span>ahorran {formatPrice(price - discounted(price, percent))}</span>
              </>
            ) : (
              <span style={{ color: 'var(--danger)' }}>Ponle un precio al producto para poder aplicar el descuento.</span>
            )}
          </div>
        </>
      )}
    </div>
  );
}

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
  discountPercent: '',
  discountStarts: '',
  discountEnds: '',
  isPreorder: false,
  preorderGoal: '',
  preorderInitial: 0,
  preorderEta: '',
  preorderCloseFull: true,
  images: []
};

function PreorderEditor({ form, set, product }) {
  const ordered = product?.orderedCount || 0;
  const reserved = (Number(form.preorderInitial) || 0) + ordered;
  const goal = Number(form.preorderGoal) || 0;
  const pct = goal ? Math.min(100, Math.round((reserved / goal) * 100)) : 0;

  return (
    <div className="card">
      <div className="row">
        <div>
          <h2>Pre-venta</h2>
          <p className="hint" style={{ marginBottom: 0 }}>
            Aparece en la sección de pre-ventas con la barra de carga y la mascota.
          </p>
        </div>
        <span className="spacer" />
        <Switch checked={form.isPreorder} onChange={v => set('isPreorder', v)} label="Es pre-venta" />
      </div>

      {form.isPreorder && (
        <>
          <div className="form-grid form-grid-3" style={{ marginTop: 16 }}>
            <Field label="Meta de reservas" hint="Unidades para completar la carga.">
              <input type="number" min={1} value={form.preorderGoal} onChange={e => set('preorderGoal', e.target.value)} />
            </Field>
            <Field label="Reservas por fuera" hint="Hechas por WhatsApp o en persona.">
              <input
                type="number"
                min={0}
                value={form.preorderInitial}
                onChange={e => set('preorderInitial', e.target.value)}
              />
            </Field>
            <Field label="Llegada estimada" hint="Ej: Febrero 2027">
              <input value={form.preorderEta || ''} onChange={e => set('preorderEta', e.target.value)} />
            </Field>
          </div>

          {!Number(form.price) && (
            <div className="error-box" style={{ marginTop: 14, background: '#fffaeb', color: '#b54708' }}>
              Este producto no tiene precio: los clientes no podrán reservarlo por el carrito y verán un botón de
              «Consultar» por WhatsApp. Ponle precio arriba para habilitar las reservas en línea.
            </div>
          )}

          <div className="preorder-admin-bar">
            <div style={{ width: `${pct}%` }} />
          </div>
          <p className="hint" style={{ marginTop: 6 }}>
            {reserved} reservas ({ordered} por la página + {Number(form.preorderInitial) || 0} por fuera)
            {goal ? ` de ${goal} · ${pct}%` : ''}. Los pedidos cancelados no cuentan.
          </p>

          <Switch
            checked={form.preorderCloseFull}
            onChange={v => set('preorderCloseFull', v)}
            label="Cerrar las reservas al completar la meta"
          />
        </>
      )}
    </div>
  );
}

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
    discountPercent: product.discountPercent ?? '',
    discountStarts: toLocalInput(product.discountStarts),
    discountEnds: toLocalInput(product.discountEnds),
    isPreorder: !!product.isPreorder,
    preorderGoal: product.preorderGoal ?? '',
    preorderInitial: product.preorderInitial ?? 0,
    preorderEta: product.preorderEta ?? '',
    preorderCloseFull: product.preorderCloseFull ?? true,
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
        discountStarts: fromLocalInput(form.discountStarts),
        discountEnds: fromLocalInput(form.discountEnds),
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

        <DiscountEditor form={form} set={set} />

        <PreorderEditor form={form} set={set} product={product} />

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
      if (filter === 'discount' && !discountStatus(p)) return false;
      if (filter === 'preorder' && !p.isPreorder) return false;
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
          <option value="discount">Con descuento</option>
          <option value="preorder">Pre-venta</option>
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
                    {p.isPreorder &&
                      ` · pre-venta ${(p.preorderInitial || 0) + (p.orderedCount || 0)}/${p.preorderGoal || '∞'}`}
                  </span>
                </td>
                <td className="hide-sm">
                  <span className="badge">{p.category || 'Sin categoría'}</span>
                </td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  {!p.price ? (
                    <span className="badge warn">Consultar</span>
                  ) : discountStatus(p) === 'active' ? (
                    <>
                      <s style={{ color: 'var(--muted)', fontSize: '0.75rem' }}>{formatPrice(p.price)}</s>
                      <div style={{ color: 'var(--pink)', fontWeight: 800 }}>
                        {formatPrice(discounted(p.price, p.discountPercent))}
                      </div>
                    </>
                  ) : (
                    formatPrice(p.price)
                  )}
                  {discountStatus(p) && (
                    <div>
                      <span className={`badge discount-${discountStatus(p)}`}>
                        -{p.discountPercent}% · {STATUS_LABEL[discountStatus(p)]}
                      </span>
                    </div>
                  )}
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
