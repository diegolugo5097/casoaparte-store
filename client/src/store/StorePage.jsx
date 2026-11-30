import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './store.css';
import './animations.css';
import { Reveal } from '../lib/reveal.jsx';
import { api } from '../lib/api.js';
import { imageUrl, normalize, parseAccentText, whatsappLink } from '../lib/format.js';
import ProductCard from './ProductCard.jsx';
import ProductModal from './ProductModal.jsx';
import BotWidget from './BotWidget.jsx';
import { SearchIcon, WhatsAppIcon } from './Icons.jsx';

const PAGE_SIZE = 24;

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

  const filtered = useMemo(() => {
    const terms = normalize(search).split(/\s+/).filter(Boolean);
    return products.filter(product => {
      if (category !== 'Todos' && normalize(product.category) !== normalize(category)) return false;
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
  const heroImage = imageUrl(site.heroImageId);
  const socials = [
    ['Instagram', site.instagram],
    ['Facebook', site.facebook],
    ['TikTok', site.tiktok]
  ].filter(([, url]) => url);

  return (
    <>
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
            {featured.length > 0 && <a href="#destacados">Destacados</a>}
            <a href="#catalogo">Catálogo</a>
            <a href="#tienda">La tienda</a>
          </nav>

          <a href="#catalogo" className="header-cta">
            Ver catálogo
          </a>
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
                  <ProductCard key={product.id} product={product} index={index} onOpen={openProduct} />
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
                {['Todos', ...categories.map(c => c.name)].map(name => (
                  <button
                    key={name}
                    className={`filter-btn${category === name ? ' active' : ''}`}
                    onClick={() => {
                      setCategory(name);
                      setVisible(PAGE_SIZE);
                    }}
                  >
                    {name}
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
                    <ProductCard key={product.id} product={product} index={index} onOpen={openProduct} />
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

            <Reveal variant="scale" delay={150} className="store-visual">
              {logo ? (
                <img className="store-logo" src={logo} alt={site.storeName} loading="lazy" />
              ) : (
                <div className="store-visual-mark">
                  <span>
                    CASOAPARTE
                    <br />
                    STORE
                  </span>
                </div>
              )}
            </Reveal>
          </div>
        </section>
      </main>

      <footer>
        <div className="container footer-inner">
          <div className="footer-brand">{site.storeName}</div>
          {socials.length > 0 && (
            <div className="footer-social">
              {socials.map(([label, url]) => (
                <a key={label} href={url} target="_blank" rel="noopener noreferrer">
                  {label}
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
        products={products}
        categories={categories}
        onOpenProduct={openProduct}
        onShowCategory={filterCategory}
        onSearch={searchCatalog}
      />

      <ProductModal product={selected} whatsappNumber={site.whatsappNumber} onClose={closeProduct} />
    </>
  );
}
