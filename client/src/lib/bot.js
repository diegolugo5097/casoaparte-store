import { activeDiscount, finalPrice, normalize } from './format.js';

const STOP_WORDS = new Set(
  (
    'de la el los las un una unos unas y o u en por para con sin que es son mi mis me te tu ' +
    'tienes tiene tienen tendras hay quiero queria quisiera busco buscando buscar algo del al se lo le ' +
    'su sus como cual cuales tengo ver veo muestrame muestra mostrar ensename precio precios cuanto ' +
    'vale valen cuesta cuestan favor porfa porfavor gracias hola buenas algun alguna figura figuras ' +
    'producto productos venden vendes disponible esta estan'
  ).split(' ')
);

const CATEGORY_ALIASES = {
  krosmaster: ['krosmaster', 'kros', 'krosmoz'],
  'd&d': ['d&d', 'dnd', 'dungeons', 'dragones', 'rol'],
  bandai: ['bandai', 'juego de mesa', 'juegos de mesa', 'mesa', 'familiar']
};

export function tokenize(text) {
  return normalize(text)
    .replace(/[^a-z0-9ñ&\s]/g, ' ')
    .split(/\s+/)
    .filter(token => token.length > 1 && !STOP_WORDS.has(token));
}

function bestFaq(text, faqs) {
  const normalized = ` ${normalize(text).replace(/[^a-z0-9ñ&\s]/g, ' ')} `;
  const tokens = new Set(tokenize(text));
  let best = null;

  for (const faq of faqs) {
    let score = 0;
    const keywords = String(faq.keywords || '')
      .split(',')
      .map(k => normalize(k))
      .filter(k => k.length >= 3);

    for (const keyword of keywords) {
      if (normalized.includes(` ${keyword} `) || normalized.includes(` ${keyword}`)) score += 3;
    }
    for (const token of tokenize(faq.question)) {
      if (tokens.has(token)) score += 1;
    }
    if (!best || score > best.score) best = { faq, score };
  }

  return best && best.score >= 3 ? best.faq : null;
}

function detectCategory(text, categories) {
  const normalized = ` ${normalize(text)} `;
  for (const category of categories) {
    const key = normalize(category.name);
    const aliases = CATEGORY_ALIASES[key] || [key];
    if (aliases.some(alias => normalized.includes(alias))) return category;
  }
  return null;
}

function searchProducts(text, products) {
  const tokens = tokenize(text);
  if (!tokens.length) return [];

  const needed = Math.max(1, Math.ceil(tokens.length / 2));

  return products
    .map(product => {
      const name = normalize(product.name);
      const haystack = normalize(
        [product.name, product.collection, product.category, product.code, product.description?.slice(0, 160)].join(' ')
      );
      let matched = 0;
      let score = 0;
      for (const token of tokens) {
        if (name.includes(token)) {
          matched++;
          score += 3;
        } else if (haystack.includes(token)) {
          matched++;
          score += 1;
        }
      }
      return { product, matched, score };
    })
    .filter(r => r.matched >= needed)
    .sort((a, b) => b.score - a.score)
    .map(r => r.product);
}

/**
 * Decide qué responder a un mensaje libre del usuario.
 * Devuelve { text, products?, chips? } — los chips son acciones.
 */
export function answer(message, { faqs, products, categories, bot, payment, reviews }) {
  const text = normalize(message);
  const tokens = tokenize(message);

  if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|holi|que mas)\b/.test(text) && tokens.length === 0) {
    return {
      text: '¡Hola! 😺 Cuéntame qué producto o personaje buscas, o elige una de estas opciones.',
      chips: 'menu'
    };
  }

  if (/\b(gracias|muchas gracias|listo|perfecto|genial)\b/.test(text) && tokens.length <= 1) {
    return { text: '¡Con gusto! Si necesitas algo más, aquí estoy. 🎲', chips: 'menu' };
  }

  if (payment?.enabled !== false && /\b(pago|pagar|pagos|bre-?b|breb|nequi|llave|transferencia|transferir|consignar|carrito|comprar en linea)\b/.test(text)) {
    return {
      text:
        `Puedes comprar directo en la página: agrega los productos al carrito 🛒, llena tus datos y paga con ${payment.methodName}` +
        (payment.key ? ` (${payment.keyLabel || 'llave'}: ${payment.key})` : '') +
        ' escaneando el QR. Al final te llevo a WhatsApp para que envíes el comprobante.',
      chips: 'after-faq'
    };
  }

  if (/\b(resena|resenas|opinion|opiniones|calificacion|calificar|comentarios|confiable|confianza)\b/.test(text) && reviews) {
    const { count, average } = reviews.stats || {};
    return {
      text: count
        ? `Nuestros clientes nos califican con ${String(average).replace('.', ',')} de 5 estrellas en ${count} reseña${count === 1 ? '' : 's'} ⭐. Puedes leerlas o dejar la tuya en la sección de Reseñas.`
        : 'Todavía estamos recogiendo reseñas. Si ya compraste, ¡nos encantaría leer la tuya en la sección de Reseñas!',
      chips: 'after-faq'
    };
  }

  if (/\b(preventa|pre-venta|pre venta|preventas|reservar|reserva|apartar|encargar|encargo)\b/.test(text)) {
    const pre = products.filter(p => p.preorder);
    if (pre.length) {
      return {
        text: `Tenemos ${pre.length} producto${pre.length === 1 ? '' : 's'} en pre-venta 📦. Reservas pagando por el carrito y te lo enviamos cuando llegue la carga.`,
        products: pre.slice(0, 4),
        chips: { preorders: pre.length }
      };
    }
  }

  if (/\b(oferta|ofertas|descuento|descuentos|promo|promocion|promociones|rebaja|rebajas|sale)\b/.test(text)) {
    const deals = products
      .filter(p => activeDiscount(p))
      .sort((a, b) => activeDiscount(b).percent - activeDiscount(a).percent);
    if (deals.length) {
      return {
        text: `¡Sí! Ahora mismo hay ${deals.length} producto${deals.length === 1 ? '' : 's'} con descuento 🔥`,
        products: deals.slice(0, 4),
        chips: deals.length > 4 ? { offers: deals.length } : 'after-products'
      };
    }
    return {
      text: 'En este momento no tenemos descuentos activos, pero escríbenos por WhatsApp y te avisamos de las próximas promos.',
      chips: { whatsapp: '¿Tienen promociones próximamente?' }
    };
  }

  const featuredIntent = /\b(destacad|novedad|nuevo|recomienda|recomendado|top|mejor)/.test(text);
  const cheapIntent = /\b(barat|economic|menos de|bajo precio|regalo)/.test(text);

  const faq = bestFaq(message, faqs);
  const category = detectCategory(message, categories);
  const categoryAliases = category ? CATEGORY_ALIASES[normalize(category.name)] || [] : [];
  const remainingTokens = tokens.filter(
    t => !categoryAliases.some(alias => alias.includes(t)) && !/^(destacad|barat|economic|regalo)/.test(t)
  );

  let found = remainingTokens.length ? searchProducts(remainingTokens.join(' '), products) : [];
  if (category && remainingTokens.length) {
    const inCategory = found.filter(p => p.categoryId === category.id);
    if (inCategory.length) found = inCategory;
  }

  if (faq && !found.length) {
    return { text: faq.answer, chips: 'after-faq' };
  }

  if (found.length) {
    return {
      text:
        found.length === 1
          ? 'Encontré esto en el catálogo:'
          : `Encontré ${found.length} producto${found.length > 1 ? 's' : ''} que coinciden:`,
      products: found.slice(0, 4),
      chips: found.length > 4 ? { search: remainingTokens.join(' '), total: found.length } : 'after-products'
    };
  }

  const pool = category ? products.filter(p => p.categoryId === category.id) : products;

  if (cheapIntent) {
    const cheapest = pool
      .filter(p => Number(p.price) > 0 && normalize(p.status) !== 'agotado')
      .sort((a, b) => finalPrice(a) - finalPrice(b))
      .slice(0, 4);
    if (cheapest.length) {
      return {
        text: `Estas son las opciones más económicas${category ? ` de ${category.name}` : ''}:`,
        products: cheapest,
        chips: 'after-products'
      };
    }
  }

  if (featuredIntent) {
    const featured = pool.filter(p => p.featured).slice(0, 4);
    if (featured.length) {
      return { text: 'Estos son nuestros destacados del momento:', products: featured, chips: 'after-products' };
    }
  }

  if (category) {
    return {
      text: `En ${category.name} tenemos ${pool.length} producto${pool.length === 1 ? '' : 's'}. ${category.description || ''}`.trim(),
      products: pool.filter(p => p.images?.length).slice(0, 3),
      chips: { category }
    };
  }

  if (faq) return { text: faq.answer, chips: 'after-faq' };

  return { text: bot.fallback, chips: { whatsapp: message } };
}
