import express from 'express';
import compression from 'compression';
import helmet from 'helmet';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { migrate } from './db.js';
import { seed, ensurePaymentDefaults } from './seed.js';
import { ensureFirstAdmin } from './auth.js';
import publicRoutes from './routes/public.js';
import adminRoutes from './routes/admin.js';
import orderRoutes from './routes/orders.js';
import reviewRoutes from './routes/reviews.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST = path.join(__dirname, '..', 'client', 'dist');
const PORT = Number(process.env.PORT) || 3000;

const app = express();

app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(compression());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api', publicRoutes);
app.use('/api', orderRoutes);
app.use('/api', reviewRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }));

// Frontend compilado (React)
if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST, { index: false, maxAge: '1h' }));
  app.use('/assets', express.static(path.join(CLIENT_DIST, 'assets'), { immutable: true, maxAge: '1y' }));
  app.get('*', (req, res) => res.sendFile(path.join(CLIENT_DIST, 'index.html')));
}

// Manejo de errores
// eslint-disable-next-line no-unused-vars
app.use((error, req, res, next) => {
  const status = error.status || (error.code === 'LIMIT_FILE_SIZE' ? 400 : 500);
  const message =
    error.code === 'LIMIT_FILE_SIZE'
      ? 'Cada imagen puede pesar máximo 15 MB.'
      : status < 500
        ? error.message
        : 'Ocurrió un error en el servidor.';
  if (status >= 500) console.error(error);
  res.status(status).json({ error: message });
});

async function start() {
  await migrate();
  await seed({ log: message => console.log(`[semilla] ${message}`) });
  await ensurePaymentDefaults({ log: message => console.log(`[pagos] ${message}`) });
  await ensureFirstAdmin();
  app.listen(PORT, () => console.log(`CasoAparte Store escuchando en http://localhost:${PORT}`));
}

start().catch(error => {
  console.error('No se pudo iniciar el servidor:', error);
  process.exit(1);
});
