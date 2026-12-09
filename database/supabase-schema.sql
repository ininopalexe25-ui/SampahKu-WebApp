-- ============================================================================
-- SampahKu — Skema PostgreSQL untuk Supabase
-- Cara pakai:
--   1. Buka Supabase Dashboard -> menu SQL Editor -> New query
--   2. Tempel seluruh isi file ini lalu klik Run
--   3. Untuk mengisi akun & data demo, jalankan `npm run db:seed` (atau buka webnya)
-- ============================================================================

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('warga', 'collector', 'admin')),
  wallet_balance BIGINT NOT NULL DEFAULT 0,
  pin_hash TEXT,
  address_lat DOUBLE PRECISION,
  address_lng DOUBLE PRECISION,
  node_id TEXT,
  reset_token_hash TEXT,
  reset_expires TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS collector_profiles (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  depo_name TEXT NOT NULL,
  min_pickup_weight_kg DOUBLE PRECISION NOT NULL DEFAULT 5,
  is_pickup_available INTEGER NOT NULL DEFAULT 1,
  operational_hours TEXT DEFAULT '08.00–17.00',
  verified_timbangan_iot INTEGER NOT NULL DEFAULT 0,
  is_verified INTEGER NOT NULL DEFAULT 0,
  rating DOUBLE PRECISION NOT NULL DEFAULT 4.5,
  node_id TEXT
);

CREATE TABLE IF NOT EXISTS commodities (
  id SERIAL PRIMARY KEY,
  parent_id INTEGER REFERENCES commodities(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT,
  benchmark_price_per_kg BIGINT NOT NULL DEFAULT 0,
  icon TEXT DEFAULT '♻️'
);

CREATE TABLE IF NOT EXISTS collector_prices (
  collector_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  commodity_id INTEGER NOT NULL REFERENCES commodities(id) ON DELETE CASCADE,
  price_per_kg BIGINT NOT NULL,
  PRIMARY KEY (collector_id, commodity_id)
);

CREATE TABLE IF NOT EXISTS regions (
  id SERIAL PRIMARY KEY,
  parent_id INTEGER REFERENCES regions(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  level TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS graph_nodes (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  x DOUBLE PRECISION NOT NULL,
  y DOUBLE PRECISION NOT NULL
);

CREATE TABLE IF NOT EXISTS graph_edges (
  from_id TEXT NOT NULL REFERENCES graph_nodes(id) ON DELETE CASCADE,
  to_id TEXT NOT NULL REFERENCES graph_nodes(id) ON DELETE CASCADE,
  weight DOUBLE PRECISION NOT NULL,
  PRIMARY KEY (from_id, to_id)
);

CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY,
  seller_id INTEGER NOT NULL REFERENCES users(id),
  collector_id INTEGER NOT NULL REFERENCES users(id),
  pickup_type TEXT NOT NULL CHECK (pickup_type IN ('jemput', 'antar')),
  status TEXT NOT NULL DEFAULT 'submitted',
  estimated_weight DOUBLE PRECISION NOT NULL DEFAULT 0,
  verified_weight DOUBLE PRECISION,
  total_amount_rp BIGINT,
  payment_method TEXT NOT NULL DEFAULT 'sampahpay',
  pickup_address_id INTEGER,
  pickup_address_text TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS transaction_items (
  id SERIAL PRIMARY KEY,
  trx_id TEXT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  commodity_id INTEGER NOT NULL,
  commodity_name TEXT,
  qty_kg_est DOUBLE PRECISION NOT NULL,
  qty_kg_verified DOUBLE PRECISION,
  price_per_kg BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS wallet_mutations (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  trx_id TEXT,
  type TEXT NOT NULL,
  nominal BIGINT NOT NULL,
  bank_channel TEXT,
  status TEXT NOT NULL DEFAULT 'completed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER,
  action TEXT NOT NULL,
  detail TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS chat_messages (
  id SERIAL PRIMARY KEY,
  trx_id TEXT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  sender_id INTEGER NOT NULL,
  sender_role TEXT,
  message TEXT NOT NULL,
  image_data TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS addresses (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Rumah',
  recipient_name TEXT NOT NULL,
  phone TEXT,
  full_address TEXT NOT NULL,
  note TEXT,
  node_id TEXT NOT NULL DEFAULT 'home',
  is_main INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Menyimpan riwayat snapshot Stack undo harga pengepul agar tetap aman di Vercel Serverless
CREATE TABLE IF NOT EXISTS price_undo_stack (
  id SERIAL PRIMARY KEY,
  collector_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  snapshot_json TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Aktifkan RLS agar akses anon langsung dari browser lewat PostgREST tertutup.
-- Backend Express memakai koneksi PostgreSQL (DATABASE_URL) yang tetap punya akses penuh.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE collector_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE commodities ENABLE ROW LEVEL SECURITY;
ALTER TABLE collector_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE regions ENABLE ROW LEVEL SECURITY;
ALTER TABLE graph_nodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE graph_edges ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE transaction_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallet_mutations ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_undo_stack ENABLE ROW LEVEL SECURITY;
