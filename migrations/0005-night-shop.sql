CREATE TABLE IF NOT EXISTS night_shop_settings (
  singleton INTEGER PRIMARY KEY CHECK(singleton=1),
  collectible_cents INTEGER CHECK(collectible_cents BETWEEN 1 AND 999999),
  premium_cents INTEGER CHECK(premium_cents BETWEEN 1 AND 999999),
  open INTEGER NOT NULL DEFAULT 0 CHECK(open IN (0,1)),
  help TEXT NOT NULL DEFAULT ''
);
INSERT OR IGNORE INTO night_shop_settings(singleton) VALUES(1);

CREATE TABLE IF NOT EXISTS night_shop_orders (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  receipt_hash TEXT NOT NULL UNIQUE,
  merchant_order TEXT NOT NULL UNIQUE,
  alipay_app_id TEXT NOT NULL,
  alipay_seller_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('collectible','premium')),
  city_id TEXT NOT NULL,
  cents INTEGER NOT NULL CHECK(cents BETWEEN 1 AND 999999),
  state TEXT NOT NULL DEFAULT 'awaiting' CHECK(state IN ('awaiting','paid','closed')),
  trade_no TEXT UNIQUE,
  created INTEGER NOT NULL DEFAULT (unixepoch()),
  paid_at INTEGER,
  gift_id TEXT UNIQUE
);
CREATE INDEX IF NOT EXISTS night_shop_order_queue ON night_shop_orders(state,seq DESC);
