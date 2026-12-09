-- SampahKu — Skema MySQL (untuk laporan / tugas yang mewajibkan MySQL).
-- Aplikasi yang dijalankan memakai SQLite (node:sqlite) dengan tabel & relasi yang sama
-- (lihat backend/src/db.js). File ini disediakan agar skema dapat diimpor ke MySQL/XAMPP.
CREATE DATABASE IF NOT EXISTS sampahku CHARACTER SET utf8mb4;
USE sampahku;

CREATE TABLE users (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL, phone VARCHAR(30), email VARCHAR(160) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,               -- bcrypt, tidak pernah plaintext
  role ENUM('warga','collector','admin') NOT NULL DEFAULT 'warga',
  wallet_balance BIGINT NOT NULL DEFAULT 0,          -- rupiah, diubah dalam transaksi DB
  pin_hash VARCHAR(255), address_lat DECIMAL(10,6), address_lng DECIMAL(10,6),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE collector_profiles (
  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  depo_name VARCHAR(160) NOT NULL,
  min_pickup_weight_kg DECIMAL(6,2) NOT NULL DEFAULT 5,
  is_pickup_available TINYINT(1) NOT NULL DEFAULT 1,
  operational_hours VARCHAR(60) DEFAULT '08.00-17.00',
  verified_timbangan_iot TINYINT(1) NOT NULL DEFAULT 0,
  is_verified TINYINT(1) NOT NULL DEFAULT 0, rating DECIMAL(2,1) DEFAULT 4.5,
  node_id VARCHAR(30)                                -- simpul Graph depo ini
) ENGINE=InnoDB;

CREATE TABLE commodities (                           -- parent_id membentuk Tree kategori
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  parent_id BIGINT NULL REFERENCES commodities(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL, category VARCHAR(60),
  benchmark_price_per_kg BIGINT NOT NULL DEFAULT 0, icon VARCHAR(10) DEFAULT '♻️'
) ENGINE=InnoDB;

CREATE TABLE collector_prices (
  collector_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  commodity_id BIGINT NOT NULL REFERENCES commodities(id) ON DELETE CASCADE,
  price_per_kg BIGINT NOT NULL, PRIMARY KEY (collector_id, commodity_id)
) ENGINE=InnoDB;

CREATE TABLE regions (                               -- Tree wilayah Provinsi>Kota>Kecamatan>Kelurahan
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  parent_id BIGINT NULL REFERENCES regions(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL, level VARCHAR(30) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE graph_nodes (id VARCHAR(30) PRIMARY KEY, label VARCHAR(120) NOT NULL, x DECIMAL(6,2) NOT NULL, y DECIMAL(6,2) NOT NULL) ENGINE=InnoDB;
CREATE TABLE graph_edges (
  from_id VARCHAR(30) NOT NULL, to_id VARCHAR(30) NOT NULL, weight DECIMAL(6,2) NOT NULL,
  PRIMARY KEY (from_id, to_id),
  FOREIGN KEY (from_id) REFERENCES graph_nodes(id) ON DELETE CASCADE,
  FOREIGN KEY (to_id) REFERENCES graph_nodes(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE transactions (
  id VARCHAR(20) PRIMARY KEY,                        -- format TRX-XXXXX
  seller_id BIGINT NOT NULL REFERENCES users(id),
  collector_id BIGINT NOT NULL REFERENCES users(id),
  pickup_type ENUM('jemput','antar') NOT NULL,
  status ENUM('submitted','accepted','on_the_way','weighing','completed','cancelled') NOT NULL DEFAULT 'submitted',
  estimated_weight DECIMAL(8,2) NOT NULL DEFAULT 0,
  verified_weight DECIMAL(8,2) NULL,
  total_amount_rp BIGINT NULL,                       -- = verified_weight x price (dihitung server)
  payment_method ENUM('cash','sampahpay') NOT NULL DEFAULT 'sampahpay',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE transaction_items (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  trx_id VARCHAR(20) NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  commodity_id BIGINT NOT NULL, commodity_name VARCHAR(120),
  qty_kg_est DECIMAL(8,2) NOT NULL, qty_kg_verified DECIMAL(8,2) NULL, price_per_kg BIGINT NOT NULL
) ENGINE=InnoDB;

CREATE TABLE wallet_mutations (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id), trx_id VARCHAR(20) NULL,
  type ENUM('credit','debit') NOT NULL, nominal BIGINT NOT NULL,
  bank_channel VARCHAR(60) NULL,                     -- penarikan = simulasi, tanpa bank sungguhan
  status ENUM('pending','completed','rejected') NOT NULL DEFAULT 'completed',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE activity_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY, user_id BIGINT NULL,
  action VARCHAR(80) NOT NULL, detail TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE chat_messages (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  trx_id VARCHAR(20) NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  sender_id BIGINT NOT NULL, sender_role VARCHAR(20), message TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
