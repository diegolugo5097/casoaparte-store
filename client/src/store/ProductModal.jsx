import { useEffect, useState } from 'react';
import PriceTag from './PriceTag.jsx';
import {
  activeDiscount,
  formatDate,
  imageUrl,
  productWhatsappMessage,
  statusClass,
  whatsappLink
} from '../lib/format.js';
import { WhatsAppIcon } from './Icons.jsx';

export default function ProductModal({ product, whatsappNumber, onClose }) {
  const [active, setActive] = useState(0);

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

            <div className="modal-actions">
              <a className="btn btn-whatsapp" href={link} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon size={18} />
                {product.cta || 'Consultar'}
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
