import { useEffect, useState } from 'react';
import PriceTag from './PriceTag.jsx';
import PreorderProgress from './PreorderProgress.jsx';
import { notSellableReason, useCart } from '../lib/cart.jsx';
import { CartIcon } from './Icons.jsx';
import {
  activeDiscount,
  formatDate,
  imageUrl,
  productWhatsappMessage,
  statusClass,
  whatsappLink
} from '../lib/format.js';
import { WhatsAppIcon } from './Icons.jsx';

export default function ProductModal({ product, whatsappNumber, onClose, avatar }) {
  const [active, setActive] = useState(0);
  const cart = useCart();

  useEffect(() => {
    setActive(0);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return undefined;
    document.body.style.overflow = 'hidden';
    const onKey = event => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
    };
  }, [product, onClose]);

  if (!product) return null;

  const images = product.images || [];
  const inCart = cart?.quantityOf(product.id) || 0;
  const blocked = cart ? notSellableReason(product, inCart) : 'sin carrito';
  const canBuy = cart?.enabled && !notSellableReason(product, 0);
  const link = whatsappLink(whatsappNumber, productWhatsappMessage(product));

  return (
    <div className="modal open" onClick={event => event.target === event.currentTarget && onClose()}>
      <div className="modal-content" role="dialog" aria-modal="true" aria-label={product.name}>
        <button className="modal-close" onClick={onClose} aria-label="Cerrar">
          ×
        </button>

        <div className="modal-grid">
          <div className="modal-gallery">
            <div className="modal-main-image">
              {images.length ? (
                <img key={images[active]} src={imageUrl(images[active])} alt={product.name} />
              ) : (
                <div className="image-placeholder">Imagen pendiente</div>
              )}
            </div>

            {images.length > 1 && (
              <div className="modal-thumbnails">
                {images.map((id, index) => (
                  <button
                    key={id}
                    type="button"
                    className={`modal-thumbnail${index === active ? ' active' : ''}`}
                    onClick={() => setActive(index)}
                  >
                    <img src={imageUrl(id)} alt={`Vista ${index + 1}`} loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="modal-info">
            <div className="modal-category">{product.category || 'Coleccionable'}</div>

            <h2 className="modal-title">{product.name || 'Producto'}</h2>

            <div className="modal-collection">
              {[product.collection, product.year].filter(Boolean).join(' · ')}
            </div>

            <div className={`modal-status ${statusClass(product.status)}`}>{product.status}</div>

            <p className="modal-description">
              {product.description || 'Consulta los detalles de este producto.'}
            </p>

            {activeDiscount(product) && (
              <div className="modal-sale-banner">
                <span>-{activeDiscount(product).percent}%</span>
                {activeDiscount(product).endsAt
                  ? `Descuento válido hasta el ${formatDate(activeDiscount(product).endsAt)}`
                  : 'Descuento por tiempo limitado'}
              </div>
            )}

            <PriceTag product={product} size="modal" />

            {product.preorder && (
              <div className="modal-preorder">
                <PreorderProgress info={product.preorder} avatar={avatar} size="modal" />
                <p>
                  Al reservar pagas el producto ahora y te lo enviamos cuando llegue la carga. Si tienes dudas sobre
                  la pre-venta, escríbenos por WhatsApp.
                </p>
              </div>
            )}

            <div className="modal-actions">
              {canBuy && (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!!blocked}
                  onClick={() => {
                    cart.add(product);
                    onClose();
                    cart.setOpen(true);
                  }}
                >
                  <CartIcon size={18} />
                  {blocked ? blocked : product.preorder ? 'Reservar ahora' : 'Agregar al carrito'}
                </button>
              )}
              <a
                className={`btn ${canBuy ? 'btn-secondary btn-wa-outline' : 'btn-whatsapp'}`}
                href={link}
                target="_blank"
                rel="noopener noreferrer"
              >
                <WhatsAppIcon size={18} />
                {canBuy ? 'Preguntar' : product.cta || 'Consultar'}
              </a>
            </div>
            {inCart > 0 && (
              <button type="button" className="modal-in-cart" onClick={() => { onClose(); cart.setOpen(true); }}>
                Tienes {inCart} en el carrito · Ver carrito →
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
