import { Router } from 'express';
import crypto from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { query, withTransaction } from '../db.js';
import { activeDiscount, getProducts, getSite, notSellableReason, preorderInfo } from '../data.js';

const router = Router();

const orderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 12,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Has hecho demasiados pedidos seguidos. Espera unos minutos o escríbenos por WhatsApp.' }
});

const clean = (value, max = 200) => String(value ?? '').trim().slice(0, max);

function validateCustomer(body = {}) {
  const customer = {
    name: clean(body.name, 120),
    document: clean(body.document, 30),
    phone: clean(body.phone, 30),
    email: clean(body.email, 120),
    city: clean(body.city, 80),
    address: clean(body.address, 200),
    neighborhood: clean(body.neighborhood, 80),
    notes: clean(body.notes, 500)
  };

  const missing = [];
  if (customer.name.length < 3) missing.push('nombre completo');
  if (customer.document.replace(/\D/g, '').length < 5) missing.push('documento');
  if (customer.phone.replace(/\D/g, '').length < 7) missing.push('celular');
  if (!customer.city) missing.push('ciudad');
  if (customer.address.length < 5) missing.push('dirección');
  if (customer.email && !/^\S+@\S+\.\S+$/.test(customer.email)) missing.push('correo válido');

  if (missing.length) {
    const error = new Error(`Revisa estos datos: ${missing.join(', ')}.`);
    error.status = 400;
    throw error;
  }
  return customer;
}

/** Crea un pedido. Los precios se recalculan en el servidor (nunca se confía en el navegador). */
router.post('/orders', orderLimiter, async (req, res, next) => {
  try {
    const customer = validateCustomer(req.body.customer);
    const requested = Array.isArray(req.body.items) ? req.body.items.slice(0, 30) : [];

    const quantities = new Map();
    for (const item of requested) {
      const id = Number(item.productId);
      const qty = Math.round(Number(item.quantity));
      if (!Number.isInteger(id) || !(qty > 0)) continue;
      quantities.set(id, Math.min(10, (quantities.get(id) || 0) + qty));
    }
    if (!quantities.size) {
      return res.status(400).json({ error: 'El carrito está vacío.' });
    }

    const products = await getProducts();
    const byId = new Map(products.map(p => [p.id, p]));
    const lines = [];

    for (const [id, quantity] of quantities) {
      const product = byId.get(id);
      if (!product) return res.status(400).json({ error: 'Uno de los productos ya no existe. Actualiza la página.' });

      const reason = notSellableReason(product);
      if (reason) return res.status(409).json({ error: `"${product.name}" ${reason}.` });

      const pre = preorderInfo(product);
      if (pre && pre.goal && pre.closeWhenFull && pre.reserved + quantity > pre.goal) {
        const left = Math.max(0, pre.goal - pre.reserved);
        return res.status(409).json({
          error: `De "${product.name}" solo ${left === 1 ? 'queda 1 cupo' : `quedan ${left} cupos`} de pre-venta.`
        });
      }

      const discount = activeDiscount(product);
      lines.push({
        product,
        quantity,
        unitPrice: discount ? discount.finalPrice : product.price,
        discountPercent: discount ? discount.percent : null,
        isPreorder: !!pre
      });
    }

    const total = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
    const token = crypto.randomBytes(12).toString('hex');

    const order = await withTransaction(async db => {
      const { rows } = await db.query(
        'INSERT INTO orders (token, customer, total) VALUES ($1, $2, $3) RETURNING id',
        [token, customer, total]
      );
      const orderId = rows[0].id;
      const code = `CA-${String(orderId).padStart(4, '0')}`;
      await db.query('UPDATE orders SET code = $1 WHERE id = $2', [code, orderId]);

      for (const line of lines) {
        await db.query(
          `INSERT INTO order_items
             (order_id, product_id, code, name, unit_price, original_price, discount_percent, quantity, is_preorder)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [
            orderId, line.product.id, line.product.code, line.product.name, line.unitPrice,
            line.product.price, line.discountPercent, line.quantity, line.isPreorder
          ]
        );
      }
      return { id: orderId, code };
    });

    const site = await getSite();

    res.status(201).json({
      code: order.code,
      token,
      total,
      customer,
      items: lines.map(line => ({
        productId: line.product.id,
        code: line.product.code,
        name: line.product.name,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        originalPrice: line.product.price,
        discountPercent: line.discountPercent,
        isPreorder: line.isPreorder
      })),
      payment: site.payment
    });
  } catch (error) {
    next(error);
  }
});

/** El cliente avisa que envió el comprobante por WhatsApp. */
router.post('/orders/:code/proof', async (req, res, next) => {
  try {
    const { rowCount } = await query(
      `UPDATE orders
          SET status = CASE WHEN status = 'pendiente' THEN 'comprobante' ELSE status END,
              proof_sent_at = COALESCE(proof_sent_at, now()),
              updated_at = now()
        WHERE code = $1 AND token = $2`,
      [clean(req.params.code, 20), clean(req.body.token, 40)]
    );
    if (!rowCount) return res.status(404).json({ error: 'Pedido no encontrado.' });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

/** El cliente cancela un pedido que aún no ha pagado (libera los cupos de pre-venta). */
router.post('/orders/:code/cancel', async (req, res, next) => {
  try {
    const { rowCount } = await query(
      `UPDATE orders SET status = 'cancelado', admin_notes = COALESCE(admin_notes, 'Cancelado por el cliente'),
              updated_at = now()
        WHERE code = $1 AND token = $2 AND status = 'pendiente'`,
      [clean(req.params.code, 20), clean(req.body.token, 40)]
    );
    res.json({ ok: rowCount > 0 });
  } catch (error) {
    next(error);
  }
});

export default router;
