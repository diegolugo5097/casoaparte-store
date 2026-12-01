export const imageUrl = id => (id ? `/api/images/${id}` : null);

export function normalize(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

export function formatPrice(price) {
  const number = Number(price);
  if (!Number.isFinite(number) || number <= 0) return 'Consultar';
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0
  }).format(number);
}

export const STATUSES = ['Nuevo', 'Disponible', 'Reservado', 'Agotado', 'Próximamente'];

export function statusClass(status) {
  switch (normalize(status)) {
    case 'disponible':
      return 'status-available';
    case 'nuevo':
      return 'status-new';
    case 'agotado':
      return 'status-sold';
    case 'reservado':
      return 'status-reserved';
    default:
      return 'status-coming';
  }
}

export function whatsappLink(number, message) {
  const digits = String(number || '').replace(/\D/g, '');
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}

export function productWhatsappMessage(product) {
  const discount = activeDiscount(product);
  return [
    'Hola, quiero consultar por este producto de CasoAparte Store:',
    '',
    `Producto: ${product.name || 'Sin nombre'}`,
    `Código: ${product.code || 'No disponible'}`,
    discount
      ? `Precio con descuento: ${formatPrice(discount.finalPrice)} (antes ${formatPrice(product.price)}, -${discount.percent}%)`
      : `Precio: ${Number(product.price) ? formatPrice(product.price) : 'por confirmar'}`,
    product.preorder ? `Pre-venta${product.preorder.eta ? ` · llegada estimada ${product.preorder.eta}` : ''}` : null,
    `Estado: ${product.status || 'Consultar'}`,
    '',
    product.preorder ? '¿Cuál es el precio y cómo puedo reservarlo?' : '¿Sigue disponible?'
  ]
    .filter(line => line !== null)
    .join('\n');
}

/**
 * Convierte el título con marcado simple en fragmentos:
 * {texto} → azul, [texto] → rosado, saltos de línea → renglones.
 */
export function parseAccentText(value) {
  return String(value || '')
    .split('\n')
    .map(line => {
      const parts = [];
      const regex = /\{([^}]+)\}|\[([^\]]+)\]/g;
      let last = 0;
      let match;
      while ((match = regex.exec(line))) {
        if (match.index > last) parts.push({ text: line.slice(last, match.index) });
        parts.push(match[1] ? { text: match[1], tone: 'blue' } : { text: match[2], tone: 'pink' });
        last = regex.lastIndex;
      }
      if (last < line.length) parts.push({ text: line.slice(last) });
      return parts;
    });
}

/* ---------------- Descuentos ---------------- */

/** Descuento vigente ahora mismo (el servidor lo envía; aquí se vuelve a validar la fecha de fin). */
export function activeDiscount(product, now = Date.now()) {
  const d = product?.discount;
  if (!d || !d.percent) return null;
  if (d.endsAt && new Date(d.endsAt).getTime() <= now) return null;
  return d;
}

/** Precio que realmente se paga. */
export const finalPrice = product => activeDiscount(product)?.finalPrice ?? product?.price;

/** "2d 5h", "5h 12m", "12m 30s" — tiempo restante hasta una fecha. */
export function formatCountdown(endsAt, now = Date.now()) {
  const ms = new Date(endsAt).getTime() - now;
  if (!(ms > 0)) return '';
  const s = Math.floor(ms / 1000);
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
}

export function formatDate(value) {
  return new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(
    new Date(value)
  );
}
