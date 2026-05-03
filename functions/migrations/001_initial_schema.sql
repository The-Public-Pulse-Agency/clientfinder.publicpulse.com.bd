-- =============================================================================
-- ClientFinderBD — Initial Schema (Neon Postgres compatible)
-- =============================================================================

CREATE TABLE IF NOT EXISTS users (
  id            BIGSERIAL PRIMARY KEY,
  name          VARCHAR(120) NOT NULL,
  email         VARCHAR(180) NOT NULL UNIQUE,
  phone         VARCHAR(20)  NOT NULL,
  password_hash TEXT         NOT NULL,
  role          VARCHAR(16)  NOT NULL DEFAULT 'customer'
    CHECK (role IN ('customer','admin')),
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);

CREATE TABLE IF NOT EXISTS packages (
  code          VARCHAR(32) PRIMARY KEY,
  name          VARCHAR(80) NOT NULL,
  name_bn       VARCHAR(80) NOT NULL,
  price_bdt     INT  NOT NULL,
  was_price_bdt INT,
  email_count   INT  NOT NULL,
  folder_count  INT  NOT NULL,
  is_active     BOOL NOT NULL DEFAULT TRUE,
  sort_order    INT  NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS folders (
  code        VARCHAR(16) PRIMARY KEY,
  s3_key      VARCHAR(255),
  status      VARCHAR(16) NOT NULL DEFAULT 'available'
    CHECK (status IN ('available','coming_soon','disabled')),
  stock_cap   INT,
  sold_count  INT NOT NULL DEFAULT 0,
  email_count INT NOT NULL DEFAULT 100000,
  size_bytes  BIGINT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
  id              BIGSERIAL PRIMARY KEY,
  user_id         BIGINT  NOT NULL REFERENCES users(id),
  package_code    VARCHAR(32) NOT NULL REFERENCES packages(code),
  txn_id          VARCHAR(64) NOT NULL UNIQUE,
  eps_session_id  VARCHAR(255),
  amount_bdt      INT     NOT NULL,
  promo_code      VARCHAR(32),
  status          VARCHAR(16) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','success','failed','cancelled','refunded')),
  customer_ip     VARCHAR(45),
  customer_phone  VARCHAR(20),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  paid_at         TIMESTAMPTZ,
  refunded_at     TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);

CREATE TABLE IF NOT EXISTS order_folders (
  order_id    BIGINT      NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  folder_code VARCHAR(16) NOT NULL REFERENCES folders(code),
  PRIMARY KEY (order_id, folder_code)
);
CREATE INDEX IF NOT EXISTS idx_order_folders_folder ON order_folders(folder_code);

CREATE TABLE IF NOT EXISTS downloads (
  id            BIGSERIAL PRIMARY KEY,
  order_id      BIGINT      NOT NULL REFERENCES orders(id),
  folder_code   VARCHAR(16) NOT NULL REFERENCES folders(code),
  ip            VARCHAR(45),
  user_agent    TEXT,
  downloaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_downloads_order ON downloads(order_id);

CREATE TABLE IF NOT EXISTS promo_codes (
  code              VARCHAR(32) PRIMARY KEY,
  discount_percent  INT NOT NULL CHECK (discount_percent BETWEEN 1 AND 100),
  is_active         BOOL NOT NULL DEFAULT TRUE,
  max_uses          INT,
  uses_count        INT NOT NULL DEFAULT 0,
  expires_at        TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
