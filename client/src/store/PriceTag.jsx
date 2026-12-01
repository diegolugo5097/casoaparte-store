import { activeDiscount, formatCountdown, formatPrice } from '../lib/format.js';
import { useNow } from './useNow.js';

/**
 * Precio con descuento: precio anterior tachado, precio final y,
 * si el descuento tiene fecha de fin, una cuenta regresiva.
 */
export default function PriceTag({ product, size = 'card' }) {
  const discount = activeDiscount(product);
  const endsAt = discount?.endsAt;
  const now = useNow(size === 'modal' ? 1000 : 30000, !!endsAt);
  const live = activeDiscount(product, now);

  if (!Number(product.price)) {
    return (
      <div className={`${size === 'modal' ? 'modal-price' : 'product-price'} price-ask`}>Precio por confirmar</div>
    );
  }

  if (!live) {
    return <div className={size === 'modal' ? 'modal-price' : 'product-price'}>{formatPrice(product.price)}</div>;
  }

  const countdown = live.endsAt ? formatCountdown(live.endsAt, now) : '';

  return (
    <div className={`price-tag price-tag-${size}`}>
      <span className="price-old">{formatPrice(product.price)}</span>
      <span className={`${size === 'modal' ? 'modal-price' : 'product-price'} price-sale`}>
        {formatPrice(live.finalPrice)}
      </span>
      {countdown && (
        <span className="sale-countdown" title="Tiempo restante del descuento">
          ⏱ {size === 'modal' ? 'La oferta termina en ' : 'Termina en '}
          <b>{countdown}</b>
        </span>
      )}
    </div>
  );
}
