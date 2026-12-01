import { useState } from 'react';
import { activeDiscount, imageUrl, statusClass } from '../lib/format.js';
import PriceTag from './PriceTag.jsx';
import PreorderProgress from './PreorderProgress.jsx';
import { CartIcon } from './Icons.jsx';
import { notSellableReason, useCart } from '../lib/cart.jsx';
import { useReveal } from '../lib/reveal.jsx';

export default function ProductCard({ product, onOpen, index = 0, avatar }) {
  const [imageFailed, setImageFailed] = useState(false);
  const image = imageUrl(product.images?.[0]);
  const revealRef = useReveal();
  const discount = activeDiscount(product);
  const cart = useCart();
  const blocked = cart ? notSellableReason(product, cart.quantityOf(product.id)) : 'sin carrito';
  const [added, setAdded] = useState(false);

  const addToCart = event => {
    event.stopPropagation();
    if (blocked) return onOpen(product);
    cart.add(product);
    setAdded(true);
    setTimeout(() => setAdded(false), 1200);
  };

  const open = () => onOpen(product);

  return (
    <div
      ref={revealRef}
      className="reveal-wrap"
      data-reveal="up"
      style={{ '--reveal-delay': `${(index % 4) * 80}ms` }}
    >
    <article
      className="product-card"
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          open();
        }
      }}
    >
      <div className="product-image">
        {image && !imageFailed ? (
          <img src={image} alt={product.name} loading="lazy" onError={() => setImageFailed(true)} />
        ) : (
          <div className="image-placeholder">{image ? 'Imagen no disponible' : 'Imagen pendiente'}</div>
        )}

        <div className="product-category">{product.category || 'Coleccionable'}</div>

        {(product.featured || discount || product.preorder) && (
          <div className="card-badges">
            {product.preorder && <div className="preorder-badge">Pre-venta</div>}
            {discount && <div className="discount-badge">-{discount.percent}%</div>}
            {product.featured && <div className="featured-badge">Destacado</div>}
          </div>
        )}
      </div>

      <div className="product-info">
        {product.collection && <div className="product-collection">{product.collection}</div>}

        <h3 className="product-name">{product.name || 'Producto'}</h3>

        {product.description && <p className="product-description">{product.description}</p>}

        {product.preorder && <PreorderProgress info={product.preorder} avatar={avatar} size="mini" />}

        <div className="product-bottom">
          <div>
            <PriceTag product={product} />
            <div className={`product-status ${statusClass(product.status)}`}>{product.status || 'Consultar'}</div>
          </div>

          <div className="product-actions">
            {cart?.enabled && !blocked && (
              <button
                type="button"
                className={`card-cart-btn${added ? ' added' : ''}`}
                onClick={addToCart}
                aria-label={product.preorder ? `Reservar ${product.name}` : `Agregar ${product.name} al carrito`}
                title={product.preorder ? 'Reservar' : 'Agregar al carrito'}
              >
                {added ? '✓' : <CartIcon size={17} />}
              </button>
            )}
            <span className="product-button" aria-hidden="true">
              Ver →
            </span>
          </div>
        </div>
      </div>
    </article>
    </div>
  );
}
