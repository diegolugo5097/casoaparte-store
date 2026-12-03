-- CasoAparte Store — esquema de base de datos (PostgreSQL)
-- Se ejecuta automáticamente al iniciar el servidor (es idempotente).

CREATE TABLE IF NOT EXISTS admins (
  id            SERIAL PRIMARY KEY,
  email         TEXT UNIQUE NOT NULL,
  name          TEXT,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Todas las imágenes (productos, categorías, logo, hero, mascota) se guardan
-- optimizadas en WebP dentro de la base de datos: no se pierden al redesplegar.
CREATE TABLE IF NOT EXISTS images (
  id         SERIAL PRIMARY KEY,
  data       BYTEA NOT NULL,
  mime       TEXT NOT NULL,
  width      INT,
  height     INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS categories (
  id          SERIAL PRIMARY KEY,
  name        TEXT UNIQUE NOT NULL,
  subtitle    TEXT,
  description TEXT,
  image_id    INT REFERENCES images(id) ON DELETE SET NULL,
  sort_order  INT NOT NULL DEFAULT 0,
  active      BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS products (
  id          SERIAL PRIMARY KEY,
  code        TEXT UNIQUE NOT NULL,
  category_id INT REFERENCES categories(id) ON DELETE SET NULL,
  name        TEXT NOT NULL,
  collection  TEXT,
  year        INT,
  description TEXT,
  price       INT,
  status      TEXT NOT NULL DEFAULT 'Disponible',
  featured    BOOLEAN NOT NULL DEFAULT FALSE,
  cta         TEXT,
  active      BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order  INT NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS product_images (
  product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  image_id   INT NOT NULL REFERENCES images(id) ON DELETE CASCADE,
  position   INT NOT NULL DEFAULT 0,
  PRIMARY KEY (product_id, image_id)
);

CREATE INDEX IF NOT EXISTS product_images_product_idx ON product_images (product_id, position);

-- Configuración general del sitio (textos, WhatsApp, redes, bot...).
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value JSONB NOT NULL
);

-- Preguntas frecuentes que usa el bot de ayuda.
CREATE TABLE IF NOT EXISTS faqs (
  id         SERIAL PRIMARY KEY,
  question   TEXT NOT NULL,
  answer     TEXT NOT NULL,
  keywords   TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  active     BOOLEAN NOT NULL DEFAULT TRUE
);

-- Descuentos por tiempo (v1.1)
ALTER TABLE products ADD COLUMN IF NOT EXISTS discount_percent INT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS discount_starts  TIMESTAMPTZ;
ALTER TABLE products ADD COLUMN IF NOT EXISTS discount_ends    TIMESTAMPTZ;

-- Pre-ventas (v1.3)
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_preorder        BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE products ADD COLUMN IF NOT EXISTS preorder_goal      INT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS preorder_initial   INT NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN IF NOT EXISTS preorder_eta       TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS preorder_close_full BOOLEAN NOT NULL DEFAULT TRUE;

-- Pedidos (v1.3)
CREATE TABLE IF NOT EXISTS orders (
  id            SERIAL PRIMARY KEY,
  code          TEXT UNIQUE,
  token         TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'pendiente',
  customer      JSONB NOT NULL,
  total         INT NOT NULL,
  admin_notes   TEXT,
  proof_sent_at TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS order_items (
  id               SERIAL PRIMARY KEY,
  order_id         INT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id       INT REFERENCES products(id) ON DELETE SET NULL,
  code             TEXT,
  name             TEXT NOT NULL,
  unit_price       INT NOT NULL,
  original_price   INT,
  discount_percent INT,
  quantity         INT NOT NULL,
  is_preorder      BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS order_items_product_idx ON order_items (product_id);
CREATE INDEX IF NOT EXISTS orders_status_idx ON orders (status, created_at DESC);

-- Reseñas de clientes (v1.4)
CREATE TABLE IF NOT EXISTS reviews (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL,
  rating     INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment    TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS reviews_status_idx ON reviews (status, created_at DESC);
