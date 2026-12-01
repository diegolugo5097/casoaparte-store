import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { loadCustomer, notSellableReason, saveCustomer, useCart } from '../lib/cart.jsx';
import { activeDiscount, finalPrice, formatPrice, imageUrl, whatsappLink } from '../lib/format.js';
import { WhatsAppIcon } from './Icons.jsx';

const STEPS = ['Carrito', 'Tus datos', 'Pago'];

function orderWhatsappMessage(order, site) {
  const c = order.customer;
  const p = site.payment;
  const lines = order.items.map(
    i =>
      `• ${i.quantity} x ${i.name}${i.isPreorder ? ' (pre-venta)' : ''}${
        i.discountPercent ? ` (-${i.discountPercent}%)` : ''
      } — ${formatPrice(i.unitPrice * i.quantity)}`
  );
  return [
    `Hola, acabo de pagar mi pedido *${order.code}* de ${site.storeName} 🧾`,
    '',
    '*Productos:*',
    ...lines,
    '',
    `*Total pagado:* ${formatPrice(order.total)}`,
    `*Método:* ${p.methodName}${p.key ? ` (llave ${p.key})` : ''}`,
    '',
    '*Datos del comprador:*',
    `Nombre: ${c.name}`,
    `Documento: ${c.document}`,
    `Celular: ${c.phone}`,
    c.email ? `Correo: ${c.email}` : null,
    `Ciudad: ${c.city}`,
    `Dirección: ${c.address}${c.neighborhood ? `, barrio ${c.neighborhood}` : ''}`,
    c.notes ? `Notas: ${c.notes}` : null,
    '',
    'Adjunto el comprobante de pago. ✅'
  ]
    .filter(line => line !== null)
    .join('\n');
}

function CopyButton({ value, label = 'Copiar' }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(String(value));
    } catch {
      const area = document.createElement('textarea');
      area.value = String(value);
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      area.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <button type="button" className={`copy-btn${copied ? ' copied' : ''}`} onClick={copy}>
      {copied ? '¡Copiado!' : label}
    </button>
  );
}

export default function CartDrawer({ site }) {
  const cart = useCart();
  const { lines, total, open, setOpen, pendingOrder, setPendingOrder } = cart;
  const [step, setStep] = useState(0);
  const [customer, setCustomer] = useState(() => ({
    name: '',
    document: '',
    phone: '',
    email: '',
    city: '',
    address: '',
    neighborhood: '',
    notes: '',
    ...loadCustomer()
  }));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);

  // Si hay un pedido sin pagar, abrir directo en el paso de pago
  useEffect(() => {
    if (open) setStep(pendingOrder ? 2 : done ? 3 : step > 1 ? 1 : step);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    document.body.style.overflow = 'hidden';
    const onKey = event => event.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
    };
  }, [open, setOpen]);

  if (!open) return null;

  const set = (key, value) => setCustomer(c => ({ ...c, [key]: value }));
  const blocked = lines.find(l => notSellableReason(l.product, l.quantity - 1));

  const createOrder = async event => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const order = await api('/orders', {
        method: 'POST',
        auth: false,
        body: {
          items: lines.map(l => ({ productId: l.product.id, quantity: l.quantity })),
          customer
        }
      });
      saveCustomer({ ...customer, notes: '' });
      setPendingOrder(order);
      cart.clear();
      setStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const sendProof = () => {
    const order = pendingOrder;
    const link = whatsappLink(site.whatsappNumber, orderWhatsappMessage(order, site));
    // Se abre WhatsApp de inmediato (los navegadores bloquean ventanas abiertas después de una espera)
    window.open(link, '_blank', 'noopener');
    api(`/orders/${order.code}/proof`, { method: 'POST', auth: false, body: { token: order.token } }).catch(() => {});
    setDone(order);
    setPendingOrder(null);
    setStep(3);
  };

  const cancelPending = () => {
    if (!window.confirm('¿Seguro? Tendrás que hacer el pedido de nuevo.')) return;
    const order = pendingOrder;
    api(`/orders/${order.code}/cancel`, { method: 'POST', auth: false, body: { token: order.token } }).catch(() => {});
    setPendingOrder(null);
    setStep(0);
  };

  const payment = pendingOrder?.payment || site.payment;

  return (
    <div className="cart-backdrop" onMouseDown={event => event.target === event.currentTarget && setOpen(false)}>
      <aside className="cart-drawer" role="dialog" aria-modal="true" aria-label="Carrito de compras">
        <div className="cart-head">
          <h2>{step === 3 ? '¡Pedido enviado!' : step === 2 ? `Pedido ${pendingOrder?.code || ''}` : 'Tu carrito'}</h2>
          <button className="cart-close" onClick={() => setOpen(false)} aria-label="Cerrar">
            ×
          </button>
        </div>

        {step < 3 && (
          <ol className="cart-steps">
            {STEPS.map((label, index) => (
              <li key={label} className={index === step ? 'active' : index < step ? 'done' : ''}>
                <span>{index < step ? '✓' : index + 1}</span>
                {label}
              </li>
            ))}
          </ol>
        )}

        <div className="cart-body">
          {/* ---------------- Paso 1: carrito ---------------- */}
          {step === 0 &&
            (lines.length === 0 ? (
              <div className="cart-empty">
                <div className="cart-empty-icon">🛒</div>
                <p>Tu carrito está vacío.</p>
                <button
                  className="btn btn-secondary"
                  onClick={() => {
                    setOpen(false);
                    document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth' });
                  }}
                >
                  Ver catálogo
                </button>
              </div>
            ) : (
              <ul className="cart-lines">
                {lines.map(({ product, quantity }) => {
                  const discount = activeDiscount(product);
                  const maxed = !!notSellableReason(product, quantity);
                  const problem = notSellableReason(product, quantity - 1);
                  return (
                    <li key={product.id} className="cart-line">
                      {product.images?.[0] ? (
                        <img src={imageUrl(product.images[0])} alt="" />
                      ) : (
                        <div className="cart-line-ph" />
                      )}
                      <div className="cart-line-info">
                        <strong>{product.name}</strong>
                        <div className="cart-line-tags">
                          {product.preorder && <span className="tag-preorder">Pre-venta</span>}
                          {discount && <span className="tag-sale">-{discount.percent}%</span>}
                        </div>
                        <div className="cart-line-price">
                          {discount && <s>{formatPrice(product.price)}</s>}
                          {formatPrice(finalPrice(product))}
                        </div>
                        {problem && <div className="cart-line-error">{problem}</div>}
                      </div>
                      <div className="qty">
                        <button onClick={() => cart.setQuantity(product.id, quantity - 1)} aria-label="Quitar uno">
                          {quantity === 1 ? '🗑' : '−'}
                        </button>
                        <span>{quantity}</span>
                        <button
                          onClick={() => cart.setQuantity(product.id, quantity + 1)}
                          disabled={maxed}
                          aria-label="Agregar uno"
                        >
                          +
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ))}

          {/* ---------------- Paso 2: datos ---------------- */}
          {step === 1 && (
            <form id="checkout-form" className="checkout-form" onSubmit={createOrder}>
              <p className="checkout-hint">Usaremos estos datos para el envío y para confirmar tu pago.</p>
              <label className="full">
                <span>Nombre completo *</span>
                <input required minLength={3} autoComplete="name" value={customer.name} onChange={e => set('name', e.target.value)} />
              </label>
              <label>
                <span>Cédula / documento *</span>
                <input required inputMode="numeric" value={customer.document} onChange={e => set('document', e.target.value)} />
              </label>
              <label>
                <span>Celular (WhatsApp) *</span>
                <input required type="tel" autoComplete="tel" value={customer.phone} onChange={e => set('phone', e.target.value)} />
              </label>
              <label className="full">
                <span>Correo</span>
                <input type="email" autoComplete="email" value={customer.email} onChange={e => set('email', e.target.value)} />
              </label>
              <label>
                <span>Ciudad / municipio *</span>
                <input required autoComplete="address-level2" value={customer.city} onChange={e => set('city', e.target.value)} />
              </label>
              <label>
                <span>Barrio</span>
                <input value={customer.neighborhood} onChange={e => set('neighborhood', e.target.value)} />
              </label>
              <label className="full">
                <span>Dirección *</span>
                <input
                  required
                  minLength={5}
                  autoComplete="street-address"
                  placeholder="Calle, número, apto, casa…"
                  value={customer.address}
                  onChange={e => set('address', e.target.value)}
                />
              </label>
              <label className="full">
                <span>Notas para el pedido</span>
                <textarea
                  rows={2}
                  placeholder="Ej: entregar en portería, es un regalo…"
                  value={customer.notes}
                  onChange={e => set('notes', e.target.value)}
                />
              </label>
              {error && <div className="cart-error full">{error}</div>}
            </form>
          )}

          {/* ---------------- Paso 3: pago ---------------- */}
          {step === 2 && pendingOrder && (
            <div className="pay">
              <div className="pay-total">
                <span>Total a pagar</span>
                <strong>{formatPrice(pendingOrder.total)}</strong>
                <CopyButton value={pendingOrder.total} label="Copiar valor" />
              </div>

              <div className="pay-card">
                <div className="pay-brand">
                  <b>{payment.methodName}</b>
                  <span>{payment.accountName}</span>
                </div>
                {payment.qrImageId && (
                  <div className="pay-qr">
                    <img src={imageUrl(payment.qrImageId)} alt={`Código QR ${payment.methodName}`} />
                  </div>
                )}
                {payment.holderName && <div className="pay-holder">{payment.holderName}</div>}
                {payment.key && (
                  <div className="pay-key">
                    <span>🔑 {payment.key}</span>
                    <CopyButton value={payment.key} label="Copiar llave" />
                  </div>
                )}
                {payment.keyLabel && <div className="pay-key-label">{payment.keyLabel}</div>}
                {payment.qrImageId && (
                  <a className="pay-download" href={imageUrl(payment.qrImageId)} download={`QR-${payment.methodName}.webp`}>
                    Descargar QR
                  </a>
                )}
              </div>

              <ol className="pay-steps">
                <li>{payment.instructions}</li>
                <li>
                  Toca <b>«Ya pagué»</b> y envía la captura del comprobante en el chat de WhatsApp que se abre.
                </li>
              </ol>

              <details className="pay-summary">
                <summary>Resumen del pedido ({pendingOrder.items.reduce((s, i) => s + i.quantity, 0)} productos)</summary>
                <ul>
                  {pendingOrder.items.map(i => (
                    <li key={i.productId}>
                      <span>
                        {i.quantity} × {i.name}
                        {i.isPreorder && <em> · pre-venta</em>}
                      </span>
                      <b>{formatPrice(i.unitPrice * i.quantity)}</b>
                    </li>
                  ))}
                </ul>
                <p>
                  Envío a: {pendingOrder.customer.address}, {pendingOrder.customer.city}
                </p>
              </details>

              {payment.shippingNote && <p className="pay-note">{payment.shippingNote}</p>}
            </div>
          )}

          {/* ---------------- Listo ---------------- */}
          {step === 3 && done && (
            <div className="cart-done">
              <div className="cart-done-icon">🎉</div>
              <h3>¡Gracias, {done.customer.name.split(' ')[0]}!</h3>
              <p>
                Tu pedido <b>{done.code}</b> quedó registrado. Si WhatsApp no se abrió, toca el botón de abajo y adjunta
                tu comprobante.
              </p>
              <a
                className="btn btn-whatsapp"
                href={whatsappLink(site.whatsappNumber, orderWhatsappMessage(done, site))}
                target="_blank"
                rel="noopener noreferrer"
              >
                <WhatsAppIcon size={18} /> Abrir WhatsApp otra vez
              </a>
            </div>
          )}
        </div>

        {/* ---------------- Pie ---------------- */}
        {step === 0 && lines.length > 0 && (
          <div className="cart-foot">
            <div className="cart-total">
              <span>Total</span>
              <strong>{formatPrice(total)}</strong>
            </div>
            <p className="cart-foot-note">{payment.shippingNote}</p>
            <button className="btn btn-primary cart-cta" disabled={!!blocked} onClick={() => setStep(1)}>
              Continuar con mis datos →
            </button>
          </div>
        )}

        {step === 1 && (
          <div className="cart-foot">
            <div className="cart-total">
              <span>Total</span>
              <strong>{formatPrice(total)}</strong>
            </div>
            <div className="cart-foot-row">
              <button className="btn btn-secondary" onClick={() => setStep(0)}>
                ← Volver
              </button>
              <button className="btn btn-primary cart-cta" form="checkout-form" disabled={busy}>
                {busy ? 'Creando pedido…' : 'Ir a pagar →'}
              </button>
            </div>
          </div>
        )}

        {step === 2 && pendingOrder && (
          <div className="cart-foot">
            <button className="btn btn-whatsapp cart-cta" onClick={sendProof}>
              <WhatsAppIcon size={18} /> Ya pagué · Enviar comprobante
            </button>
            <button className="cart-link" onClick={cancelPending}>
              Cancelar este pedido
            </button>
          </div>
        )}

        {step === 3 && (
          <div className="cart-foot">
            <button
              className="btn btn-secondary cart-cta"
              onClick={() => {
                setDone(null);
                setStep(0);
                setOpen(false);
              }}
            >
              Seguir mirando
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
