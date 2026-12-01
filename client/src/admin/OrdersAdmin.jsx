import { useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { formatPrice, normalize, whatsappLink } from '../lib/format.js';
import { useAdmin } from './AdminApp.jsx';
import { Drawer, Field, useToast } from './ui.jsx';

export const ORDER_STATUS = {
  pendiente: { label: 'Pendiente de pago', tone: 'warn' },
  comprobante: { label: 'Comprobante enviado', tone: 'info' },
  pagado: { label: 'Pagado', tone: 'ok' },
  enviado: { label: 'Enviado', tone: 'ok' },
  entregado: { label: 'Entregado', tone: 'done' },
  cancelado: { label: 'Cancelado', tone: 'off' }
};

const formatDateTime = value =>
  new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

export function StatusBadge({ status }) {
  const info = ORDER_STATUS[status] || { label: status, tone: '' };
  return <span className={`badge order-${info.tone}`}>{info.label}</span>;
}

function OrderDetail({ order, onClose, onChange, onDeleted }) {
  const notify = useToast();
  const [notes, setNotes] = useState(order.adminNotes || '');
  const c = order.customer;

  const update = async changes => {
    try {
      onChange(await api(`/admin/orders/${order.id}`, { method: 'PATCH', body: changes }));
      notify('Pedido actualizado.');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const remove = async () => {
    if (!window.confirm(`¿Eliminar el pedido ${order.code}? Si era una pre-venta, se liberan sus cupos.`)) return;
    try {
      await api(`/admin/orders/${order.id}`, { method: 'DELETE' });
      notify('Pedido eliminado.');
      onDeleted(order.id);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const phone = String(c.phone || '').replace(/\D/g, '');
  const customerWa = whatsappLink(phone.length === 10 ? `57${phone}` : phone, `Hola ${c.name.split(' ')[0]}, te escribimos de CasoAparte Store por tu pedido ${order.code}.`);

  return (
    <Drawer
      title={`Pedido ${order.code}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-danger" onClick={remove}>
            Eliminar
          </button>
          <span className="spacer" />
          <a className="btn" href={customerWa} target="_blank" rel="noopener noreferrer">
            Escribir al cliente ↗
          </a>
        </>
      }
    >
      <div className="stack">
        <div className="card">
          <div className="row">
            <div>
              <h2>{formatPrice(order.total)}</h2>
              <p className="hint" style={{ marginBottom: 0 }}>
                Creado el {formatDateTime(order.createdAt)}
                {order.proofSentAt && ` · comprobante enviado el ${formatDateTime(order.proofSentAt)}`}
              </p>
            </div>
            <span className="spacer" />
            <StatusBadge status={order.status} />
          </div>

          <div className="status-steps">
            {Object.entries(ORDER_STATUS).map(([key, info]) => (
              <button
                key={key}
                className={`btn btn-sm${order.status === key ? ' btn-dark' : ''}`}
                onClick={() => order.status !== key && update({ status: key })}
              >
                {info.label}
              </button>
            ))}
          </div>
          <p className="hint" style={{ marginTop: 10, marginBottom: 0 }}>
            Revisa en WhatsApp el comprobante y en tu app de Nequi que el dinero llegó antes de marcarlo como «Pagado».
          </p>
        </div>

        <div className="card">
          <h2>Productos</h2>
          <table className="order-items">
            <tbody>
              {order.items.map((item, index) => (
                <tr key={index}>
                  <td>
                    <strong>{item.name}</strong>
                    <div className="code">
                      {item.code}
                      {item.isPreorder && ' · pre-venta'}
                      {item.discountPercent ? ` · -${item.discountPercent}% (antes ${formatPrice(item.originalPrice)})` : ''}
                    </div>
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {item.quantity} × {formatPrice(item.unitPrice)}
                  </td>
                  <td style={{ textAlign: 'right', fontWeight: 800 }}>{formatPrice(item.quantity * item.unitPrice)}</td>
                </tr>
              ))}
              <tr>
                <td colSpan={2} style={{ fontWeight: 800 }}>
                  Total
                </td>
                <td style={{ textAlign: 'right', fontWeight: 900, fontSize: '1.05rem' }}>{formatPrice(order.total)}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="card">
          <h2>Comprador</h2>
          <dl className="customer-data">
            <dt>Nombre</dt>
            <dd>{c.name}</dd>
            <dt>Documento</dt>
            <dd>{c.document}</dd>
            <dt>Celular</dt>
            <dd>{c.phone}</dd>
            {c.email && (
              <>
                <dt>Correo</dt>
                <dd>{c.email}</dd>
              </>
            )}
            <dt>Ciudad</dt>
            <dd>{c.city}</dd>
            <dt>Dirección</dt>
            <dd>
              {c.address}
              {c.neighborhood && `, barrio ${c.neighborhood}`}
            </dd>
            {c.notes && (
              <>
                <dt>Notas</dt>
                <dd>{c.notes}</dd>
              </>
            )}
          </dl>
        </div>

        <div className="card">
          <Field label="Notas internas" hint="Solo las ven los administradores. Ej: número de guía, transportadora…">
            <textarea rows={3} value={notes} onChange={e => setNotes(e.target.value)} />
          </Field>
          <button
            className="btn btn-sm"
            style={{ marginTop: 10 }}
            disabled={notes === (order.adminNotes || '')}
            onClick={() => update({ adminNotes: notes })}
          >
            Guardar nota
          </button>
        </div>
      </div>
    </Drawer>
  );
}

export default function OrdersAdmin() {
  const { data, setData, reload } = useAdmin();
  const [status, setStatus] = useState('activos');
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState(null);

  const orders = data.orders || [];
  const counts = useMemo(() => {
    const result = {};
    orders.forEach(o => (result[o.status] = (result[o.status] || 0) + 1));
    return result;
  }, [orders]);

  const visible = orders.filter(o => {
    if (status === 'activos' && ['entregado', 'cancelado'].includes(o.status)) return false;
    if (status !== 'activos' && status !== 'todos' && o.status !== status) return false;
    const hay = normalize(`${o.code} ${o.customer.name} ${o.customer.phone} ${o.customer.document} ${o.customer.city}`);
    return normalize(search)
      .split(/\s+/)
      .filter(Boolean)
      .every(t => hay.includes(t));
  });

  const replace = order => setData(d => ({ ...d, orders: d.orders.map(o => (o.id === order.id ? order : o)) }));
  const open = orders.find(o => o.id === openId);

  const revenue = orders
    .filter(o => ['pagado', 'enviado', 'entregado'].includes(o.status))
    .reduce((sum, o) => sum + o.total, 0);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Pedidos</h1>
          <p>
            {orders.length} pedidos · {revenue ? formatPrice(revenue) : '$ 0'} en pedidos pagados
          </p>
        </div>
        <button className="btn" onClick={reload}>
          ↻ Actualizar
        </button>
      </div>

      <div className="toolbar">
        <input
          className="input"
          type="search"
          placeholder="Buscar por código, nombre, celular, cédula…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select className="input" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="activos">Por atender</option>
          <option value="todos">Todos</option>
          {Object.entries(ORDER_STATUS).map(([key, info]) => (
            <option key={key} value={key}>
              {info.label} ({counts[key] || 0})
            </option>
          ))}
        </select>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Pedido</th>
              <th>Cliente</th>
              <th className="hide-sm">Productos</th>
              <th>Total</th>
              <th>Estado</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {visible.map(o => (
              <tr key={o.id} className={o.status === 'cancelado' ? 'inactive' : ''}>
                <td>
                  <strong>{o.code}</strong>
                  <div className="code">{formatDateTime(o.createdAt)}</div>
                </td>
                <td className="name-cell">
                  <strong>{o.customer.name}</strong>
                  <span className="code">
                    {o.customer.city} · {o.customer.phone}
                  </span>
                </td>
                <td className="hide-sm" style={{ maxWidth: 260 }}>
                  <span className="code">
                    {o.items.map(i => `${i.quantity}× ${i.name}`).join(', ')}
                  </span>
                </td>
                <td style={{ fontWeight: 800, whiteSpace: 'nowrap' }}>{formatPrice(o.total)}</td>
                <td>
                  <StatusBadge status={o.status} />
                </td>
                <td>
                  <button className="btn btn-sm" onClick={() => setOpenId(o.id)}>
                    Ver
                  </button>
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={6} style={{ padding: 30, textAlign: 'center', color: 'var(--muted)' }}>
                  {orders.length ? 'No hay pedidos con esos filtros.' : 'Todavía no hay pedidos. Aparecerán aquí cuando alguien compre por el carrito.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {open && (
        <OrderDetail
          order={open}
          onClose={() => setOpenId(null)}
          onChange={order => {
            replace(order);
            // Los cupos de pre-venta dependen de los pedidos
            if (order.items.some(i => i.isPreorder)) reload();
          }}
          onDeleted={id => {
            setData(d => ({ ...d, orders: d.orders.filter(o => o.id !== id) }));
            setOpenId(null);
            reload();
          }}
        />
      )}
    </>
  );
}
