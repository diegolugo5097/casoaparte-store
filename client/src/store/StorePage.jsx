import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './store.css';
import './animations.css';
import './dark.css';
import './commerce.css';
import './reviews.css';
import { useTheme } from '../lib/theme.js';
import { Reveal } from '../lib/reveal.jsx';
import { api } from '../lib/api.js';
import { activeDiscount, imageUrl, normalize, parseAccentText, productWhatsappMessage, whatsappLink } from '../lib/format.js';
import ProductCard from './ProductCard.jsx';
import ProductModal from './ProductModal.jsx';
import BotWidget from './BotWidget.jsx';
import { CartIcon, FacebookIcon, InstagramIcon, SearchIcon, TikTokIcon, WhatsAppIcon } from './Icons.jsx';
import ReviewsSection from './ReviewsSection.jsx';
import { Stars } from './Stars.jsx';
import CartDrawer from './CartDrawer.jsx';
import PreorderProgress from './PreorderProgress.jsx';
import PriceTag from './PriceTag.jsx';
import { CartProvider, useCart } from '../lib/cart.jsx';

const PAGE_SIZE = 24;
const OFFERS = 'Ofertas';
const PREORDERS = 'Pre-venta';

function HeaderCart() {
  const cart = useCart();
  const [pop, setPop] = useState(false);

  useEffect(() => {
    if (!cart.bump) return undefined;
    setPop(true);
    const t = setTimeout(() => setPop(false), 600);
    return () => clearTimeout(t);
  }, [cart.bump]);

  if (!cart.enabled) return null;
  const badge = cart.pendingOrder ? '!' : cart.count;

  return (
    <button
      type="button"
      className={`header-cart${pop ? ' pop' : ''}`}
      onClick={() => cart.setOpen(true)}
      aria-label={`Carrito (${cart.count} productos)`}
      title={cart.pendingOrder ? 'Tienes un pedido pendiente de pago' : 'Carrito'}
    >
      <CartIcon />
      {(cart.count > 0 || cart.pendingOrder) && (
        <span className={`header-cart-badge${cart.pendingOrder ? ' pending' : ''}`}>{badge}</span>
      )}
    </button>
  );
}

function AccentText({ value, animated = false }) {
  const lines = parseAccentText(value);
  if (animated) {
    return lines.map((parts, index) => (
      <span key={index} className="hero-line" style={{ '--line': index }}>
        <span>
          {parts.map((part, i) => (
            <span key={i} className={part.tone || undefined}>
              {part.text}
            </span>
          ))}
        </span>
      </span>
    ));
  }
  return lines.map((parts, index) => (
    <span key={index}>
      {parts.map((part, i) =>
        part.tone ? (
          <span key={i} className={part.tone}>
            {part.text}
          </span>
        ) : (
          <span key={i}>{part.text}</span>
        )
      )}
      {index < lines.length - 1 && <br />}
    </span>
  ));
}

function SectionHeader({ eyebrow, title, description }) {
  return (
    <Reveal className="section-header">
      {eyebrow && <div className="eyebrow">{eyebrow}</div>}
      <h2 className="section-title">
        <AccentText value={title} />
      </h2>
      {description && <p className="section-description">{description}</p>}
    </Reveal>
  );
}

export default function StorePage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [category, setCategory] = useState('Todos');
  const [search, setSearch] = useState('');
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [selected, setSelected] = useState(null);
  const [scrolled, setScrolled] = useState(false);
  const [reviewFormOpen, setReviewFormOpen] = useState(false);

  // Los botones flotantes (bot y WhatsApp) se detienen justo antes del footer
  useEffect(() => {
    if (!data) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const footer = document.querySelector('footer');
      if (!footer) return;
      const lift = Math.max(0, window.innerHeight - footer.getBoundingClientRect().top);
      document.documentElement.style.setProperty('--float-lift', `${Math.round(lift)}px`);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
      document.documentElement.style.removeProperty('--float-lift');
    };
  }, [data]);
  const { theme, toggle: toggleTheme } = useTheme();
  const heroVisualRef = useRef(null);

  // Encabezado compacto al hacer scroll
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // La figura del hero sigue suavemente al mouse
  const onHeroMove = event => {
    const el = heroVisualRef.current;
    if (!el || event.pointerType !== 'mouse') return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--mx', ((event.clientX - rect.left) / rect.width - 0.5).toFixed(3));
    el.style.setProperty('--my', ((event.clientY - rect.top) / rect.height - 0.5).toFixed(3));
  };

  const onHeroLeave = () => {
    heroVisualRef.current?.style.setProperty('--mx', 0);
    heroVisualRef.current?.style.setProperty('--my', 0);
  };

  useEffect(() => {
    api('/bootstrap', { auth: false })
      .then(setData)
      .catch(err => setError(err.message));
  }, []);

  const site = data?.site;
  const products = data?.products || [];
  const categories = data?.categories || [];

  // Título y descripción de la pestaña
  useEffect(() => {
    if (!site) return;
    document.title = site.storeName;
    document.querySelector('meta[name="description"]')?.setAttribute('content', site.metaDescription);
  }, [site]);

  // Abrir producto desde un enlace compartido (?p=CODIGO)
  useEffect(() => {
    if (!products.length) return;
    const code = new URLSearchParams(window.location.search).get('p');
    if (code) {
      const product = products.find(p => p.code.toUpperCase() === code.toUpperCase());
      if (product) setSelected(product);
    }
  }, [products]);

  const openProduct = useCallback(product => {
    setSelected(product);
    const url = new URL(window.location.href);
    url.searchParams.set('p', product.code);
    window.history.replaceState(null, '', url);
  }, []);

  const closeProduct = useCallback(() => {
    setSelected(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('p');
    window.history.replaceState(null, '', url);
  }, []);

  const scrollToCatalog = () =>
    document.getElementById('catalogo')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const filterCategory = name => {
    setCategory(name);
    setVisible(PAGE_SIZE);
    scrollToCatalog();
  };

  const searchCatalog = text => {
    setSearch(text);
    setCategory('Todos');
    setVisible(PAGE_SIZE);
    scrollToCatalog();
  };

  const featured = useMemo(() => products.filter(p => p.featured), [products]);
  const preorders = useMemo(() => products.filter(p => p.preorder), [products]);
  const onSale = useMemo(
    () =>
      products
        .filter(p => activeDiscount(p))
        .sort((a, b) => activeDiscount(b).percent - activeDiscount(a).percent),
    [products]
  );

  const filtered = useMemo(() => {
    const terms = normalize(search).split(/\s+/).filter(Boolean);
    return products.filter(product => {
      if (category === OFFERS) {
        if (!activeDiscount(product)) return false;
      } else if (category === PREORDERS) {
        if (!product.preorder) return false;
      } else if (category !== 'Todos' && normalize(product.category) !== normalize(category)) return false;
      if (!terms.length) return true;
      const haystack = normalize(
        [product.name, product.collection, product.category, product.code, product.description].join(' ')
      );
      return terms.every(term => haystack.includes(term));
    });
  }, [products, category, search]);

  if (error) {
    return <div className="error-state">No fue posible cargar la tienda. {error}</div>;
  }

  if (!data) {
    return <div className="loading" style={{ minHeight: '100vh' }}>Cargando CasoAparte Store</div>;
  }

  const logo = imageUrl(site.logoImageId);
  const avatar = imageUrl(site.bot.avatarImageId) || imageUrl(site.bot.mascotImageId);
  const heroImage = imageUrl(site.heroImageId);
  const socials = [
    ['Instagram', site.instagram, InstagramIcon],
    ['Facebook', site.facebook, FacebookIcon],
    ['TikTok', site.tiktok, TikTokIcon],
    ['WhatsApp', whatsappLink(site.whatsappNumber, site.whatsappGreeting), WhatsAppIcon]
  ].filter(([, url]) => url);
  const reviewStats = data.reviews?.stats || { count: 0, average: 0 };
  const openReviewForm = () => {
    setReviewFormOpen(true);
    document.getElementById('resenas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <CartProvider products={products} enabled={site.payment?.enabled !== false}>
      <header className={`site-header${scrolled ? ' scrolled' : ''}`}>
        <div className="container header-inner">
          <a href="/" className="brand" aria-label={site.storeName}>
            {logo ? <img className="brand-logo" src={logo} alt="" /> : <div className="brand-mark" />}
            <span>
              CasoAparte <strong>Store</strong>
            </span>
          </a>

          <nav className="nav">
            <a href="#categorias">Colecciones</a>
            {onSale.length > 0 && <a href="#ofertas">Ofertas</a>}
            {site.reviewsEnabled && <a href="#resenas">Reseñas</a>}
            {preorders.length > 0 && <a href="#preventas">Pre-ventas</a>}
            {featured.length > 0 && <a href="#destacados">Destacados</a>}
            <a href="#catalogo">Catálogo</a>
            <a href="#tienda">La tienda</a>
          </nav>

          <div className="header-actions">
            <HeaderCart />
            <button
              type="button"
              className="theme-toggle"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo noche'}
              title={theme === 'dark' ? 'Modo claro' : 'Modo noche'}
            >
              <svg className="icon-moon" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
              </svg>
              <svg
                className="icon-sun"
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="4.2" fill="currentColor" />
                <path d="M12 2v2.2M12 19.8V22M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2 12h2.2M19.8 12H22M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6" />
              </svg>
            </button>
            <a href="#catalogo" className="header-cta">
              Ver catálogo
            </a>
          </div>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="container hero-inner">
            <div className="hero-content">
              <div className="hero-kicker">{site.heroKicker}</div>

              <h1 className="hero-title">
                <AccentText value={site.heroTitle} animated />
              </h1>

              <p className="hero-description">{site.heroDescription}</p>

              <div className="hero-actions">
                <a href="#catalogo" className="btn btn-primary">
                  {site.heroPrimaryCta}
                </a>
                <a href="#categorias" className="btn btn-secondary">
                  {site.heroSecondaryCta}
                </a>
              </div>
            </div>

            <div className="hero-visual" ref={heroVisualRef} onPointerMove={onHeroMove} onPointerLeave={onHeroLeave}>
              <div className="hero-circle" />
              <div className="hero-placeholder">
                {heroImage ? (
                  <img className="hero-editorial-image" src={heroImage} alt={`Pieza destacada de ${site.storeName}`} />
                ) : (
                  <div className="hero-placeholder-inner">
                    <div className="hero-placeholder-icon">◆</div>
                    <div className="hero-placeholder-title">Pieza destacada</div>
                  </div>
                )}
              </div>
              {site.heroBadge && <div className="hero-badge">{site.heroBadge}</div>}
            </div>
          </div>
        </section>

        <section className="section categories" id="categorias">
          <div className="container">
            <SectionHeader
              eyebrow={site.categoriesEyebrow}
              title={site.categoriesTitle}
              description={site.categoriesDescription}
            />

            <div className="category-grid">
              {categories.map((cat, index) => (
                <Reveal key={cat.id} variant="up" delay={index * 110} className="reveal-wrap">
                <button className="category-card" onClick={() => filterCategory(cat.name)}>
                  {cat.imageId && (
                    <img className="category-card-image" src={imageUrl(cat.imageId)} alt="" loading="lazy" />
                  )}
                  <span className="category-number">{String(index + 1).padStart(2, '0')}</span>
                  <span className="category-line" />
                  <h3>{cat.name}</h3>
                  <p>{cat.description || cat.subtitle}</p>
                </button>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {onSale.length > 0 && (
          <section className="section offers-section" id="ofertas">
            <div className="container">
              <SectionHeader
                eyebrow={site.offersEyebrow}
                title={site.offersTitle}
                description={site.offersDescription}
              />
              <div className="product-grid">
                {onSale.slice(0, 8).map((product, index) => (
                  <ProductCard key={product.id} product={product} index={index} onOpen={openProduct} avatar={avatar} />
                ))}
              </div>
              {onSale.length > 8 && (
                <div className="catalog-more">
                  <button className="btn btn-secondary" onClick={() => filterCategory(OFFERS)}>
                    Ver las {onSale.length} ofertas
                  </button>
                </div>
              )}
            </div>
          </section>
        )}

        {preorders.length > 0 && (
          <section className="section preorders-section" id="preventas">
            <div className="container">
              <SectionHeader
                eyebrow={site.preordersEyebrow}
                title={site.preordersTitle}
                description={site.preordersDescription}
              />
              <div className="preorder-list">
                {preorders.slice(0, 6).map((product, index) => (
                  <Reveal key={product.id} delay={(index % 3) * 100} className="preorder-item">
                    <button type="button" className="preorder-item-media" onClick={() => openProduct(product)}>
                      {product.images?.[0] ? (
                        <img src={imageUrl(product.images[0])} alt={product.name} loading="lazy" />
                      ) : (
                        <div className="image-placeholder">Imagen pendiente</div>
                      )}
                    </button>
                    <div className="preorder-item-body">
                      <span className="preorder-item-cat">{product.category}</span>
                      <h3>{product.name}</h3>
                      <PreorderProgress info={product.preorder} avatar={avatar} size="section" />
                      <div className="preorder-item-foot">
                        <PriceTag product={product} />
                        {Number(product.price) ? (
                          <button type="button" className="btn btn-primary btn-sm-pill" onClick={() => openProduct(product)}>
                            {product.preorder.full && product.preorder.closeWhenFull ? 'Ver detalles' : 'Reservar'}
                          </button>
                        ) : (
                          <a
                            className="btn btn-whatsapp btn-sm-pill"
                            href={whatsappLink(site.whatsappNumber, productWhatsappMessage(product))}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <WhatsAppIcon size={15} /> Consultar
                          </a>
                        )}
                      </div>
                    </div>
                  </Reveal>
                ))}
              </div>
              {preorders.length > 6 && (
                <div className="catalog-more">
                  <button className="btn btn-secondary" onClick={() => filterCategory(PREORDERS)}>
                    Ver las {preorders.length} pre-ventas
                  </button>
                </div>
              )}
            </div>
          </section>
        )}

        {featured.length > 0 && (
          <section className="section featured-section" id="destacados">
            <div className="container">
              <SectionHeader
                eyebrow={site.featuredEyebrow}
                title={site.featuredTitle}
                description={site.featuredDescription}
              />
              <div className="product-grid">
                {featured.map((product, index) => (
                  <ProductCard key={product.id} product={product} index={index} onOpen={openProduct} avatar={avatar} />
                ))}
              </div>
            </div>
          </section>
        )}

        <section className="section products-section" id="catalogo">
          <div className="container">
            <SectionHeader
              eyebrow={site.catalogEyebrow}
              title={site.catalogTitle}
              description={site.catalogDescription}
            />

            <div className="catalog-toolbar">
              <div className="filter-group">
                {[
                  'Todos',
                  ...(onSale.length ? [OFFERS] : []),
                  ...(preorders.length ? [PREORDERS] : []),
                  ...categories.map(c => c.name)
                ].map(name => (
                  <button
                    key={name}
                    className={`filter-btn${category === name ? ' active' : ''}${name === OFFERS ? ' filter-offers' : ''}${name === PREORDERS ? ' filter-preorders' : ''}`}
                    onClick={() => {
                      setCategory(name);
                      setVisible(PAGE_SIZE);
                    }}
                  >
                    {name === OFFERS ? `🔥 ${OFFERS}` : name === PREORDERS ? `📦 ${PREORDERS}` : name}
                  </button>
                ))}
              </div>

              <div className="catalog-meta">
                <label className="catalog-search">
                  <SearchIcon />
                  <input
                    type="search"
                    value={search}
                    placeholder="Buscar producto, personaje, colección…"
                    onChange={event => {
                      setSearch(event.target.value);
                      setVisible(PAGE_SIZE);
                    }}
                  />
                </label>
                <div className="product-count">
                  {filtered.length === 1 ? '1 producto' : `${filtered.length} productos`}
                </div>
              </div>
            </div>

            <div className="product-grid" key={category}>
              {filtered.length === 0 ? (
                <div className="empty-state">
                  No encontramos productos{search ? ` para "${search}"` : ' en esta categoría'}.{' '}
                  <a
                    href={whatsappLink(
                      site.whatsappNumber,
                      `${site.whatsappGreeting}\nEstoy buscando: ${search || category}`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: 'var(--pink)', fontWeight: 800 }}
                  >
                    Pregúntanos por WhatsApp
                  </a>
                </div>
              ) : (
                filtered
                  .slice(0, visible)
                  .map((product, index) => (
                    <ProductCard key={product.id} product={product} index={index} onOpen={openProduct} avatar={avatar} />
                  ))
              )}
            </div>

            {filtered.length > visible && (
              <div className="catalog-more">
                <button className="btn btn-secondary" onClick={() => setVisible(v => v + PAGE_SIZE)}>
                  Ver más productos ({filtered.length - visible})
                </button>
              </div>
            )}
          </div>
        </section>

        {site.reviewsEnabled && (
          <ReviewsSection
            site={site}
            reviews={data.reviews}
            formOpen={reviewFormOpen}
            setFormOpen={setReviewFormOpen}
            SectionHeader={SectionHeader}
          />
        )}

        <section className="section store-section" id="tienda">
          <div className="container store-grid">
            <Reveal variant="left">
              <div className="eyebrow">{site.storeEyebrow}</div>
              <h2 className="store-title">{site.storeTitle}</h2>
              <p className="store-text">{site.storeText}</p>

              <div className="store-details">
                {site.storeDetails.map((detail, index) => (
                  <div className="store-detail" key={index}>
                    <div className="store-detail-icon">{['+', 'C', 'Q', '★', '♦', '●'][index]}</div>
                    <div>
                      <strong>{detail.title}</strong>
                      <span>{detail.text}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hero-actions">
                <a
                  className="btn btn-whatsapp"
                  href={whatsappLink(site.whatsappNumber, site.whatsappGreeting)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <WhatsAppIcon size={18} /> Escríbenos por WhatsApp
                </a>
              </div>
            </Reveal>

            {site.reviewsEnabled && (
              <Reveal variant="scale" delay={150} className="store-rating">
                {reviewStats.count > 0 ? (
                  <>
                    <span className="store-rating-label">Calificación de nuestros clientes</span>
                    <div className="store-rating-number">
                      {reviewStats.average.toFixed(1).replace('.', ',')}
                      <small>/5</small>
                    </div>
                    <Stars value={reviewStats.average} size={30} />
                    <p>
                      Basado en {reviewStats.count} reseña{reviewStats.count === 1 ? '' : 's'}
                    </p>
                    <div className="store-rating-actions">
                      <a className="btn btn-secondary" href="#resenas">
                        Leer reseñas
                      </a>
                      <button type="button" className="btn btn-primary" onClick={openReviewForm}>
                        Calificar
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="store-rating-label">¿Ya compraste con nosotros?</span>
                    <Stars value={0} size={30} />
                    <p>Cuéntanos cómo te fue y ayuda a otros coleccionistas.</p>
                    <button type="button" className="btn btn-primary" onClick={openReviewForm}>
                      Dejar la primera reseña
                    </button>
                  </>
                )}
              </Reveal>
            )}
          </div>
        </section>
      </main>

      <footer>
        <div className="container footer-inner">
          <div className="footer-brand">{site.storeName}</div>
          {socials.length > 0 && (
            <div className="footer-social">
              {socials.map(([label, url, Icon]) => (
                <a key={label} className={`social-link social-${label.toLowerCase()}`} href={url} target="_blank" rel="noopener noreferrer">
                  <Icon size={20} />
                  <span>{label}</span>
                </a>
              ))}
            </div>
          )}
          <div className="footer-copy">
            {site.footerText}{' '}
            <a className="footer-admin" href="/admin">
              · Admin
            </a>
          </div>
        </div>
      </footer>

      <a
        className="wa-float"
        href={whatsappLink(site.whatsappNumber, site.whatsappGreeting)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Escríbenos por WhatsApp"
      >
        <WhatsAppIcon size={28} />
      </a>

      <BotWidget
        site={site}
        faqs={data.faqs}
        reviews={site.reviewsEnabled ? data.reviews : null}
        products={products}
        categories={categories}
        onOpenProduct={openProduct}
        onShowCategory={filterCategory}
        onSearch={searchCatalog}
      />

      <ProductModal product={selected} whatsappNumber={site.whatsappNumber} onClose={closeProduct} avatar={avatar} />

      <CartDrawer site={site} />
    </CartProvider>
  );
}
