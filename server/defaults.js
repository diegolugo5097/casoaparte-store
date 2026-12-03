/**
 * Valores por defecto del sitio. Todo esto se puede cambiar desde
 * el panel de administrador (Contenido y Bot).
 */
export const DEFAULT_SITE = {
  storeName: 'CasoAparte Store',
  metaDescription: 'CasoAparte Store — Coleccionables, Krosmaster, D&D y Bandai.',
  logoImageId: null,

  whatsappNumber: '573237478096',
  whatsappGreeting: 'Hola, vengo de la página de CasoAparte Store.',
  instagram: '',
  facebook: '',
  tiktok: '',

  heroKicker: 'Coleccionables · Juegos · Cultura',
  heroTitle: 'Tu colección.\nTu {caso}.\nTu [Aparte.]',
  heroDescription:
    'Un espacio para quienes coleccionan, juegan y encuentran piezas que merecen un lugar especial. Krosmaster, D&D, Bandai y mucho más.',
  heroPrimaryCta: 'Explorar catálogo',
  heroSecondaryCta: 'Ver colecciones',
  heroBadge: 'Colecciona diferente',
  heroImageId: null,

  categoriesEyebrow: 'Explora',
  categoriesTitle: 'Tres mundos.\nUna colección.',
  categoriesDescription:
    'Explora nuestras principales líneas de productos y descubre piezas para jugar, coleccionar o regalar.',

  offersEyebrow: 'Por tiempo limitado',
  offersTitle: 'Ofertas {que vuelan}.',
  offersDescription: 'Piezas con descuento especial. Aprovecha antes de que se acabe el tiempo.',

  featuredEyebrow: 'Selección CasoAparte',
  featuredTitle: 'Destacados',
  featuredDescription: 'Una selección de productos que merecen estar al frente de la colección.',

  catalogEyebrow: 'Catálogo completo',
  catalogTitle: 'Encuentra tu próxima pieza.',
  catalogDescription: 'Consulta nuestro catálogo completo y explora los productos disponibles.',

  storeEyebrow: 'CasoAparte Store',
  storeTitle: 'Una tienda para quienes coleccionan diferente.',
  storeText:
    'CasoAparte Store nace alrededor de una idea sencilla: encontrar productos que realmente quieras conservar. Desde Krosmaster hasta nuevas líneas de colección, construimos un catálogo pensado para jugadores y coleccionistas.',
  storeDetails: [
    { title: 'Compra y colección', text: 'Productos seleccionados para coleccionistas.' },
    { title: 'Catálogo en evolución', text: 'Nuevas piezas y colecciones se incorporan periódicamente.' },
    { title: 'Atención personalizada', text: 'Consulta disponibilidad y detalles de cada producto.' }
  ],

  footerText: '© 2026 CasoAparte Store · Todos los derechos reservados.',

  payment: {
    enabled: true,
    methodName: 'Bre-B',
    keyLabel: 'Llave Nequi Negocios',
    key: '0092809395',
    accountName: 'Casoapartestore',
    holderName: 'Juan Acevedo',
    qrImageId: null,
    instructions:
      'Escanea el código QR desde la app de tu banco o Nequi, o transfiere a la llave Bre-B. Paga el valor exacto del pedido y luego envíanos el comprobante por WhatsApp.',
    shippingNote: 'El costo del envío se confirma por WhatsApp según tu ciudad.'
  },

  reviewsEnabled: true,
  reviewsAutoApprove: false,
  reviewsEyebrow: 'Reseñas',
  reviewsTitle: 'Lo que dicen {nuestros coleccionistas}.',
  reviewsDescription: 'Opiniones reales de quienes ya compraron en CasoAparte Store. ¿Ya tienes tu pieza? Cuéntanos cómo te fue.',

  preordersEyebrow: 'Pre-venta',
  preordersTitle: 'Asegura la tuya {antes que nadie}.',
  preordersDescription:
    'Reserva productos que vienen en camino. Cuando la carga se complete, hacemos el pedido y te avisamos la fecha de llegada.',

  bot: {
    enabled: true,
    name: 'Suertudo',
    tagline: 'Asistente de CasoAparte',
    greeting:
      '¡Miau! Soy Suertudo, el asistente de CasoAparte Store. Puedo ayudarte a encontrar productos o resolver dudas. ¿Qué buscas hoy?',
    teaser: '¿Te echo una mano? 🎲',
    fallback:
      'Mmm, esa no me la sé. Pero alguien del equipo te puede ayudar por WhatsApp en un momento.',
    avatarImageId: null,
    mascotImageId: null
  }
};

export const DEFAULT_CATEGORIES = [
  {
    name: 'Krosmaster',
    subtitle: 'Figuras · Colecciones · Promos',
    description: 'Miniaturas, temporadas, promociones y colecciones.',
    asset: 'categoria-krosmaster.webp'
  },
  {
    name: 'D&D',
    subtitle: 'Miniaturas · Accesorios · Coleccionables',
    description: 'Productos para aventureros, jugadores y coleccionistas.',
    asset: 'categoria-dnd.webp'
  },
  {
    name: 'Bandai',
    subtitle: 'Juegos de Mesa · Familiares · Competitivos',
    description: 'Juegos de mesa para compartir, competir y coleccionar.',
    asset: null
  }
];

export const DEFAULT_FAQS = [
  {
    question: '¿Cómo compro un producto?',
    answer:
      'Abre el producto que te guste y toca el botón de consulta. Te llevará a WhatsApp con los datos del producto para confirmar disponibilidad, pago y entrega.',
    keywords: 'comprar, compra, pedido, pedir, como compro, adquirir'
  },
  {
    question: '¿Hacen envíos?',
    answer:
      'Escríbenos por WhatsApp contándonos tu ciudad y te confirmamos las opciones, el costo y el tiempo de entrega.',
    keywords: 'envio, envios, enviar, domicilio, despacho, ciudad, entrega, llega'
  },
  {
    question: '¿Qué medios de pago aceptan?',
    answer: 'Te confirmamos los medios de pago disponibles por WhatsApp al momento de tu pedido.',
    keywords: 'pago, pagar, transferencia, nequi, daviplata, tarjeta, efectivo, medios'
  },
  {
    question: '¿Puedo apartar un producto?',
    answer: 'Escríbenos por WhatsApp con el producto que te interesa y te contamos cómo reservarlo.',
    keywords: 'apartar, reservar, reserva, separar, guardar'
  },
  {
    question: '¿Qué es Krosmaster?',
    answer:
      'Krosmaster es un juego de estrategia con miniaturas coleccionables de Ankama, ambientado en el universo de Dofus y Wakfu. Tenemos figuras individuales, promos, cajas de temporada y expansiones.',
    keywords: 'krosmaster, que es, dofus, wakfu, ankama, miniaturas'
  },
  {
    question: '¿Qué significa el estado de cada producto?',
    answer:
      '"Nuevo" es un producto sellado o a estrenar. "Disponible" está listo para entrega. "Reservado" ya está apartado por alguien y "Agotado" no tiene existencias por ahora.',
    keywords: 'estado, nuevo, disponible, reservado, agotado, sellado, usado'
  }
];
