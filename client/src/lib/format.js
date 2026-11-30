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
  return [
    'Hola, quiero consultar por este producto de CasoAparte Store:',
    '',
    `Producto: ${product.name || 'Sin nombre'}`,
    `Código: ${product.code || 'No disponible'}`,
    `Precio: ${formatPrice(product.price)}`,
    `Estado: ${product.status || 'Consultar'}`,
    '',
    '¿Sigue disponible?'
  ].join('\n');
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
