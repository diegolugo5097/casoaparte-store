import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from './db.js';

const SECRET = process.env.JWT_SECRET || 'cambia-este-secreto-en-produccion';

if (!process.env.JWT_SECRET) {
  console.warn('⚠️  JWT_SECRET no está definido. Defínelo en producción.');
}

export function signToken(admin) {
  return jwt.sign({ sub: admin.id, email: admin.email }, SECRET, { expiresIn: '7d' });
}

export function requireAdmin(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Debes iniciar sesión.' });
  }

  try {
    const payload = jwt.verify(token, SECRET);
    req.admin = { id: payload.sub, email: payload.email };
    next();
  } catch {
    res.status(401).json({ error: 'La sesión expiró. Vuelve a iniciar sesión.' });
  }
}

export const hashPassword = password => bcrypt.hash(password, 10);
export const checkPassword = (password, hash) => bcrypt.compare(password, hash);

/** Crea el primer administrador a partir de ADMIN_EMAIL / ADMIN_PASSWORD si no hay ninguno. */
export async function ensureFirstAdmin() {
  const { rows } = await query('SELECT COUNT(*)::int AS n FROM admins');
  if (rows[0].n > 0) return;

  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';

  if (!email || password.length < 8) {
    console.warn(
      '⚠️  No hay administradores. Define ADMIN_EMAIL y ADMIN_PASSWORD (mínimo 8 caracteres) y reinicia.'
    );
    return;
  }

  await query('INSERT INTO admins (email, name, password_hash) VALUES ($1, $2, $3)', [
    email,
    'Administrador',
    await hashPassword(password)
  ]);
  console.log(`Administrador inicial creado: ${email}`);
}
