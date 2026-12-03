import { useEffect, useRef, useState } from 'react';
import { answer } from '../lib/bot.js';
import { activeDiscount, finalPrice, formatPrice, imageUrl, whatsappLink } from '../lib/format.js';
import { SendIcon } from './Icons.jsx';

let messageId = 0;
const nextId = () => ++messageId;

export default function BotWidget({ site, faqs, products, categories, reviews, onOpenProduct, onShowCategory, onSearch }) {
  const bot = site.bot;
  const avatar = imageUrl(bot.avatarImageId) || imageUrl(bot.mascotImageId);

  const [open, setOpen] = useState(false);
  const [teaser, setTeaser] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  // Mensaje de bienvenida
  useEffect(() => {
    setMessages([{ id: nextId(), from: 'bot', text: bot.greeting, chips: 'menu' }]);
  }, [bot.greeting]);

  // Burbuja de invitación (una vez por sesión)
  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem('casoaparte_bot_teaser') === '1';
    } catch {
      /* sin almacenamiento */
    }
    if (seen) return undefined;
    const timer = setTimeout(() => setTeaser(true), 5000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    document.body.classList.toggle('bot-open', open);
    if (open) {
      setTeaser(false);
      try {
        sessionStorage.setItem('casoaparte_bot_teaser', '1');
      } catch {
        /* sin almacenamiento */
      }
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [open]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, typing]);

  const wa = text =>
    whatsappLink(site.whatsappNumber, [site.whatsappGreeting, text ? `\n${text}` : ''].join(''));

  const pushBot = reply => {
    setTyping(true);
    setTimeout(() => {
      setTyping(false);
      setMessages(list => [...list, { id: nextId(), from: 'bot', ...reply }]);
    }, 450 + Math.min(reply.text?.length || 0, 200) * 3);
  };

  const pushUser = text => setMessages(list => [...list, { id: nextId(), from: 'user', text }]);

  const send = text => {
    const value = text.trim();
    if (!value) return;
    pushUser(value);
    setInput('');
    pushBot(answer(value, { faqs, products, categories, bot, payment: site.payment, reviews }));
  };

  const askFaq = faq => {
    pushUser(faq.question);
    pushBot({ text: faq.answer, chips: 'after-faq' });
  };

  const showFeatured = () => {
    pushUser('Ver destacados');
    const featured = products.filter(p => p.featured).slice(0, 4);
    pushBot(
      featured.length
        ? { text: 'Estos son nuestros destacados del momento:', products: featured, chips: 'after-products' }
        : { text: 'Por ahora no hay destacados, pero puedes ver todo el catálogo.', chips: 'menu' }
    );
  };

  const askSearch = () => {
    pushUser('Quiero buscar un producto');
    pushBot({ text: 'Escríbeme el nombre del producto, personaje o colección que buscas. Por ejemplo: "Qilby", "Wingspan" o "dados".' });
  };

  const renderChips = (chips, messageIndex) => {
    if (!chips || messageIndex !== messages.length - 1) return null;

    const whatsappChip = (label = '💬 Hablar por WhatsApp', text = '') => (
      <a key="wa" className="bot-chip wa" href={wa(text)} target="_blank" rel="noopener noreferrer">
        {label}
      </a>
    );

    let items = [];

    if (chips === 'menu') {
      items = [
        ...faqs.slice(0, 4).map(faq => (
          <button key={`f${faq.id}`} className="bot-chip" onClick={() => askFaq(faq)}>
            {faq.question}
          </button>
        )),
        <button key="search" className="bot-chip" onClick={askSearch}>🔎 Buscar un producto</button>,
        ...(products.some(p => activeDiscount(p))
          ? [
              <button key="offers" className="bot-chip" onClick={() => send('Ver ofertas')}>
                🔥 Ver ofertas
              </button>
            ]
          : []),
        <button key="featured" className="bot-chip" onClick={showFeatured}>⭐ Ver destacados</button>,
        whatsappChip()
      ];
    } else if (chips === 'after-faq' || chips === 'after-products') {
      items = [
        <button key="menu" className="bot-chip" onClick={() => pushBot({ text: '¿En qué más te ayudo?', chips: 'menu' })}>
          Ver más opciones
        </button>,
        whatsappChip()
      ];
    } else if (chips.search) {
      items = [
        <button
          key="all"
          className="bot-chip"
          onClick={() => {
            onSearch(chips.search);
            setOpen(false);
          }}
        >
          Ver los {chips.total} en el catálogo
        </button>,
        whatsappChip()
      ];
    } else if (chips.preorders) {
      items = [
        <button key="pre" className="bot-chip" onClick={() => { onShowCategory('Pre-venta'); setOpen(false); }}>
          Ver las pre-ventas
        </button>,
        whatsappChip()
      ];
    } else if (chips.offers) {
      items = [
        <button
          key="offers"
          className="bot-chip"
          onClick={() => {
            onShowCategory('Ofertas');
            setOpen(false);
          }}
        >
          Ver las {chips.offers} ofertas
        </button>,
        whatsappChip()
      ];
    } else if (chips.category) {
      items = [
        <button
          key="cat"
          className="bot-chip"
          onClick={() => {
            onShowCategory(chips.category.name);
            setOpen(false);
          }}
        >
          Ver todo {chips.category.name}
        </button>,
        whatsappChip()
      ];
    } else if (chips.whatsapp !== undefined) {
      items = [
        whatsappChip('💬 Preguntar por WhatsApp', `Tengo una pregunta: ${chips.whatsapp}`),
        <button key="menu" className="bot-chip" onClick={() => pushBot({ text: 'Estas son algunas cosas en las que te puedo ayudar:', chips: 'menu' })}>
          Ver opciones
        </button>
      ];
    }

    return <div className="bot-chips">{items}</div>;
  };

  if (!bot.enabled) return null;

  return (
    <>
      {teaser && !open && (
        <div className="bot-teaser" onClick={() => setOpen(true)}>
          {bot.teaser}
          <button
            aria-label="Cerrar"
            onClick={event => {
              event.stopPropagation();
              setTeaser(false);
              try {
                sessionStorage.setItem('casoaparte_bot_teaser', '1');
              } catch {
                /* sin almacenamiento */
              }
            }}
          >
            ×
          </button>
        </div>
      )}

      {open && (
        <div className="bot-panel" role="dialog" aria-label={`Chat con ${bot.name}`}>
          <div className="bot-header">
            {avatar && <img src={avatar} alt={bot.name} />}
            <div>
              <strong>{bot.name}</strong>
              <span>{bot.tagline}</span>
            </div>
            <div className="bot-header-actions">
              <button
                className="bot-icon-btn"
                title="Reiniciar conversación"
                aria-label="Reiniciar conversación"
                onClick={() => setMessages([{ id: nextId(), from: 'bot', text: bot.greeting, chips: 'menu' }])}
              >
                ↺
              </button>
              <button className="bot-icon-btn" aria-label="Cerrar chat" onClick={() => setOpen(false)}>
                ×
              </button>
            </div>
          </div>

          <div className="bot-messages" ref={listRef}>
            {messages.map((message, index) => (
              <div key={message.id} style={{ display: 'contents' }}>
                <div className={`bot-row ${message.from}`}>
                  {message.from === 'bot' && avatar && <img className="bot-row-avatar" src={avatar} alt="" />}
                  <div className="bot-bubble">{message.text}</div>
                </div>

                {message.products?.length > 0 && (
                  <div className="bot-products">
                    {message.products.map(product => (
                      <button key={product.id} className="bot-product" onClick={() => onOpenProduct(product)}>
                        {product.images?.[0] ? (
                          <img src={imageUrl(product.images[0])} alt="" loading="lazy" />
                        ) : (
                          <div className="bot-product-ph" />
                        )}
                        <div>
                          <strong>{product.name}</strong>
                          <span>
                            {activeDiscount(product) && <em className="bot-sale">-{activeDiscount(product).percent}%</em>}
                            {formatPrice(finalPrice(product))} · {product.status}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {renderChips(message.chips, index)}
              </div>
            ))}

            {typing && (
              <div className="bot-row bot">
                {avatar && <img className="bot-row-avatar" src={avatar} alt="" />}
                <div className="bot-bubble">
                  <span className="bot-typing">
                    <i />
                    <i />
                    <i />
                  </span>
                </div>
              </div>
            )}
          </div>

          <form
            className="bot-input"
            onSubmit={event => {
              event.preventDefault();
              send(input);
            }}
          >
            <input
              ref={inputRef}
              value={input}
              onChange={event => setInput(event.target.value)}
              placeholder="Escribe tu pregunta…"
              maxLength={200}
            />
            <button type="submit" disabled={!input.trim()} aria-label="Enviar">
              <SendIcon />
            </button>
          </form>
        </div>
      )}

      <button
        className="bot-launcher"
        onClick={() => setOpen(value => !value)}
        aria-label={open ? 'Cerrar asistente' : `Abrir asistente ${bot.name}`}
      >
        {avatar ? <img src={avatar} alt="" /> : <span style={{ color: 'white', fontSize: '1.8rem' }}>?</span>}
        {!open && <span className="bot-launcher-dot" />}
      </button>
    </>
  );
}
