import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { finalPrice, normalize } from './format.js';

const CART_KEY = 'casoaparte_cart';
const ORDER_KEY = 'casoaparte_pending_order';
const CUSTOMER_KEY = 'casoaparte_customer';

export const load = (key, fallback) => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
};

export const save = (key, value) => {
  try {
    if (value === null || value === undefined) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* sin almacenamiento */
  }
};

export const loadCustomer = () => load(CUSTOMER_KEY, {});
export const saveCustomer = customer => save(CUSTOMER_KEY, customer);

/** Mismas reglas que el servidor: ¿se puede comprar este producto ahora? */
export function notSellableReason(product, inCart = 0) {
  if (!Number(product?.price)) return 'Precio a consultar';
  const status = normalize(product.status);
  if (status === 'agotado') return 'Agotado';
  if (status === 'reservado') return 'Reservado';
  const pre = product.preorder;
  if (pre && pre.goal && pre.closeWhenFull) {
    const left = pre.goal - pre.reserved - inCart;
    if (pre.reserved >= pre.goal) return 'Cupos completos';
    if (left <= 0) return 'Sin más cupos';
  }
  if (inCart >= 10) return 'Máximo 10 unidades';
  return null;
}

const CartContext = createContext(null);
export const useCart = () => useContext(CartContext);

export function CartProvider({ products, enabled = true, children }) {
  const [items, setItems] = useState(() => load(CART_KEY, []));
  const [pendingOrder, setPendingOrderState] = useState(() => load(ORDER_KEY, null));
  const [open, setOpen] = useState(false);
  const [bump, setBump] = useState(0);

  useEffect(() => save(CART_KEY, items), [items]);

  const byId = useMemo(() => new Map(products.map(p => [p.id, p])), [products]);

  // Quitar del carrito productos que ya no existen
  const lines = useMemo(
    () =>
      items
        .map(item => ({ ...item, product: byId.get(item.productId) }))
        .filter(line => line.product),
    [items, byId]
  );

  const count = lines.reduce((sum, l) => sum + l.quantity, 0);
  const total = lines.reduce((sum, l) => sum + finalPrice(l.product) * l.quantity, 0);
  const quantityOf = id => items.find(i => i.productId === id)?.quantity || 0;

  const add = useCallback(
    (product, quantity = 1) => {
      setItems(list => {
        const existing = list.find(i => i.productId === product.id);
        if (existing) {
          return list.map(i =>
            i.productId === product.id ? { ...i, quantity: Math.min(10, i.quantity + quantity) } : i
          );
        }
        return [...list, { productId: product.id, quantity }];
      });
      setBump(b => b + 1);
    },
    []
  );

  const setQuantity = useCallback((productId, quantity) => {
    setItems(list =>
      quantity <= 0
        ? list.filter(i => i.productId !== productId)
        : list.map(i => (i.productId === productId ? { ...i, quantity: Math.min(10, quantity) } : i))
    );
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const setPendingOrder = useCallback(order => {
    save(ORDER_KEY, order);
    setPendingOrderState(order);
  }, []);

  const value = {
    enabled,
    lines,
    count,
    total,
    quantityOf,
    add,
    setQuantity,
    clear,
    open,
    setOpen,
    bump,
    pendingOrder,
    setPendingOrder
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
