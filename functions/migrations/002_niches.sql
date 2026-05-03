-- Niches: the customer-facing freelance categories shown on the landing /
-- pricing page (Logo Design, Video Editing, …). Selection is positioning —
-- it brands the customer's downloads and dashboard. The 40 CFBD folders
-- remain a shared pool; folders are auto-assigned at order fulfillment.

CREATE TABLE IF NOT EXISTS niches (
  slug        VARCHAR(48) PRIMARY KEY,
  name_en     VARCHAR(64) NOT NULL,
  name_bn     VARCHAR(64),
  icon        VARCHAR(8),
  group_label VARCHAR(32),
  sort_order  INT NOT NULL DEFAULT 100,
  active      BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_niches_active_sort ON niches(active, sort_order) WHERE active = true;

-- Tag every order with the niche the customer picked. NULL means
-- pre-niche-launch order; treat as "general" for backfill purposes.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS niche_slug VARCHAR(48) REFERENCES niches(slug);
CREATE INDEX IF NOT EXISTS idx_orders_niche ON orders(niche_slug) WHERE niche_slug IS NOT NULL;
