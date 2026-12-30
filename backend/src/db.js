// Lapisan database dual-mode:
//  - Jika DATABASE_URL diisi -> PostgreSQL (Supabase) via node-postgres (`pg` Pool)
//  - Jika DATABASE_URL kosong -> SQLite lokal via `node:sqlite` (backend/data/sampahku.db)
// Semua query & transaksi memakai API async yang sama agar kode server identik di lokal maupun Vercel.
import './env.js';
import pg from 'pg';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';

// Pastikan tipe BIGINT, NUMERIC, dan TIMESTAMP dari PostgreSQL kembali sebagai number / ISO string
// supaya perilakunya 100% konsisten dengan SQLite dan frontend React.
pg.types.setTypeParser(20, (val) => Number(val));
pg.types.setTypeParser(1700, (val) => Number(val));
pg.types.setTypeParser(1114, (val) =>
  val.includes('T') ? new Date(val).toISOString() : new Date(val.replace(' ', 'T') + 'Z').toISOString()
);
pg.types.setTypeParser(1184, (val) => new Date(val).toISOString());

const here = dirname(fileURLToPath(import.meta.url));
const getRawDbUrl = () => (process.env.DATABASE_URL || '').trim();
export let isPostgres = Boolean(getRawDbUrl());
export let dbDialect = isPostgres ? 'postgres' : 'sqlite';
export let pgFallbackReason = null;

let pgPool = null;
let sqliteDb = null;
let initPromise = null;
let fallbackPromise = null;

function formatErrorMessage(err) {
  if (!err) return 'Koneksi database gagal';
  if (err.message) return err.message;
  if (Array.isArray(err.errors) && err.errors.length) {
    return err.errors.map((e) => e?.message || e?.code || String(e)).join('; ');
  }
  return String(err);
}

function shouldFallbackToSqlite(err) {
  if (process.env.DB_STRICT_PG === '1') return false;
  const subMsgs = Array.isArray(err?.errors)
    ? err.errors.map((e) => `${e?.code || ''} ${e?.message || ''}`).join(' ')
    : '';
  const msg = `${err?.code || ''} ${err?.message || ''} ${subMsgs} ${err || ''}`;
  return /tenant or user not found|tenant\/user .* not found|ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT|timeout expired|Connection terminated|no pg_hba/i.test(msg);
}

// Konversi placeholder SQL `?` menjadi `$1, $2, ...` untuk PostgreSQL (mengabaikan string literal '...').
export function toPgSql(sql) {
  let idx = 0;
  let inSingle = false;
  let out = '';
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'" && sql[i - 1] !== '\\') {
      inSingle = !inSingle;
      out += ch;
    } else if (ch === '?' && !inSingle) {
      out += `$${++idx}`;
    } else {
      out += ch;
    }
  }
  return out;
}

function normalizePgUrl(raw) {
  try {
    const u = new URL(raw);
    if (u.searchParams.get('sslmode') === 'require') u.searchParams.delete('sslmode');
    return u.toString();
  } catch {
    return raw;
  }
}

async function openPostgresConnection(rawUrl) {
  if (pgPool) return;
  const isLocalPg = /localhost|127\.0\.0\.1/.test(rawUrl) && !/sslmode=require/i.test(rawUrl);
  pgPool = new pg.Pool({
    connectionString: isLocalPg ? rawUrl : normalizePgUrl(rawUrl),
    max: process.env.VERCEL ? 3 : 10,
    idleTimeoutMillis: 15000,
    connectionTimeoutMillis: Number(process.env.PG_CONNECT_TIMEOUT_MS) || 5000,
    ssl: isLocalPg ? false : { rejectUnauthorized: false },
  });
  pgPool.on('error', () => {});
}

async function openSqliteConnection() {
  if (sqliteDb) return;
  const { DatabaseSync } = await import('node:sqlite');
  const defaultPath = process.env.VERCEL
    ? join(tmpdir(), 'sampahku.db')
    : join(here, '..', 'data', 'sampahku.db');
  const dbPath = process.env.DB_PATH || defaultPath;
  try {
    if (!dbPath.includes(':memory:')) mkdirSync(dirname(dbPath), { recursive: true });
    sqliteDb = new DatabaseSync(dbPath);
  } catch {
    sqliteDb = new DatabaseSync(':memory:');
  }
  sqliteDb.exec('PRAGMA foreign_keys = ON;');
}

function makeRunner(pgClient = null) {
  return {
    async all(sql, params = []) {
      if (isPostgres) {
        const res = await (pgClient || pgPool).query(toPgSql(sql), params);
        return res.rows;
      }
      return sqliteDb.prepare(sql).all(...params);
    },
    async get(sql, params = []) {
      if (isPostgres) {
        const res = await (pgClient || pgPool).query(toPgSql(sql), params);
        return res.rows[0];
      }
      return sqliteDb.prepare(sql).get(...params);
    },
    async run(sql, params = []) {
      if (isPostgres) {
        const res = await (pgClient || pgPool).query(toPgSql(sql), params);
        return { changes: res.rowCount ?? 0 };
      }
      const res = sqliteDb.prepare(sql).run(...params);
      return { changes: res.changes ?? 0 };
    },
  };
}

export async function queryAll(sql, params = []) {
  await ensureDbReady();
  try {
    return await makeRunner().all(sql, params);
  } catch (err) {
    if (isPostgres && shouldFallbackToSqlite(err)) {
      await activateSqliteFallback(err);
      return makeRunner().all(sql, params);
    }
    throw err;
  }
}

export async function queryOne(sql, params = []) {
  await ensureDbReady();
  try {
    return await makeRunner().get(sql, params);
  } catch (err) {
    if (isPostgres && shouldFallbackToSqlite(err)) {
      await activateSqliteFallback(err);
      return makeRunner().get(sql, params);
    }
    throw err;
  }
}

export async function execute(sql, params = []) {
  await ensureDbReady();
  try {
    return await makeRunner().run(sql, params);
  } catch (err) {
    if (isPostgres && shouldFallbackToSqlite(err)) {
      await activateSqliteFallback(err);
      return makeRunner().run(sql, params);
    }
    throw err;
  }
}

async function runSqliteTransaction(fn) {
  sqliteDb.exec('BEGIN');
  try {
    const result = await fn(makeRunner());
    sqliteDb.exec('COMMIT');
    return result;
  } catch (err) {
    try { sqliteDb.exec('ROLLBACK'); } catch {}
    throw err;
  }
}

export async function withTransaction(fn) {
  await ensureDbReady();
  if (isPostgres) {
    let client;
    try {
      client = await pgPool.connect();
    } catch (err) {
      if (shouldFallbackToSqlite(err)) {
        await activateSqliteFallback(err);
        return runSqliteTransaction(fn);
      }
      throw err;
    }
    try {
      await client.query('BEGIN');
      const result = await fn(makeRunner(client));
      await client.query('COMMIT');
      return result;
    } catch (err) {
      try { await client.query('ROLLBACK'); } catch {}
      throw err;
    } finally {
      client.release();
    }
  }
  return runSqliteTransaction(fn);
}

export async function logActivity(userId, action, detail = '') {
  try {
    await execute('INSERT INTO activity_logs(user_id,action,detail) VALUES(?,?,?)', [userId, action, detail]);
  } catch {}
}

const PG_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY, name TEXT NOT NULL, phone TEXT, email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('warga','collector','admin')),
    wallet_balance BIGINT NOT NULL DEFAULT 0, pin_hash TEXT, address_lat DOUBLE PRECISION,
    address_lng DOUBLE PRECISION, node_id TEXT, reset_token_hash TEXT, reset_expires TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS collector_profiles (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, depo_name TEXT NOT NULL,
    min_pickup_weight_kg DOUBLE PRECISION NOT NULL DEFAULT 5, is_pickup_available INTEGER NOT NULL DEFAULT 1,
    operational_hours TEXT DEFAULT '08.00–17.00', verified_timbangan_iot INTEGER NOT NULL DEFAULT 0,
    is_verified INTEGER NOT NULL DEFAULT 0, rating DOUBLE PRECISION NOT NULL DEFAULT 4.5, node_id TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS commodities (
    id SERIAL PRIMARY KEY, parent_id INTEGER REFERENCES commodities(id) ON DELETE CASCADE,
    name TEXT NOT NULL, category TEXT, benchmark_price_per_kg BIGINT NOT NULL DEFAULT 0, icon TEXT DEFAULT '♻️'
  )`,
  `CREATE TABLE IF NOT EXISTS collector_prices (
    collector_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    commodity_id INTEGER NOT NULL REFERENCES commodities(id) ON DELETE CASCADE,
    price_per_kg BIGINT NOT NULL, PRIMARY KEY (collector_id, commodity_id)
  )`,
  `CREATE TABLE IF NOT EXISTS regions (
    id SERIAL PRIMARY KEY, parent_id INTEGER REFERENCES regions(id) ON DELETE CASCADE,
    name TEXT NOT NULL, level TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS graph_nodes (
    id TEXT PRIMARY KEY, label TEXT NOT NULL, x DOUBLE PRECISION NOT NULL, y DOUBLE PRECISION NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS graph_edges (
    from_id TEXT NOT NULL REFERENCES graph_nodes(id) ON DELETE CASCADE,
    to_id TEXT NOT NULL REFERENCES graph_nodes(id) ON DELETE CASCADE,
    weight DOUBLE PRECISION NOT NULL, PRIMARY KEY (from_id, to_id)
  )`,
  `CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY, seller_id INTEGER NOT NULL REFERENCES users(id),
    collector_id INTEGER NOT NULL REFERENCES users(id),
    pickup_type TEXT NOT NULL CHECK (pickup_type IN ('jemput','antar')),
    status TEXT NOT NULL DEFAULT 'submitted', estimated_weight DOUBLE PRECISION NOT NULL DEFAULT 0,
    verified_weight DOUBLE PRECISION, total_amount_rp BIGINT,
    payment_method TEXT NOT NULL DEFAULT 'sampahpay',
    pickup_address_id INTEGER, pickup_address_text TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS transaction_items (
    id SERIAL PRIMARY KEY, trx_id TEXT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
    commodity_id INTEGER NOT NULL, commodity_name TEXT, qty_kg_est DOUBLE PRECISION NOT NULL,
    qty_kg_verified DOUBLE PRECISION, price_per_kg BIGINT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS wallet_mutations (
    id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
    trx_id TEXT, type TEXT NOT NULL, nominal BIGINT NOT NULL, bank_channel TEXT,
    status TEXT NOT NULL DEFAULT 'completed',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS activity_logs (
    id SERIAL PRIMARY KEY, user_id INTEGER, action TEXT NOT NULL, detail TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS chat_messages (
    id SERIAL PRIMARY KEY, trx_id TEXT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
    sender_id INTEGER NOT NULL, sender_role TEXT, message TEXT NOT NULL, image_data TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS addresses (
    id SERIAL PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    label TEXT NOT NULL DEFAULT 'Rumah', recipient_name TEXT NOT NULL, phone TEXT,
    full_address TEXT NOT NULL, note TEXT, node_id TEXT NOT NULL DEFAULT 'home',
    is_main INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS price_undo_stack (
    id SERIAL PRIMARY KEY, collector_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    snapshot_json TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
];

const SQLITE_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, phone TEXT, email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('warga','collector','admin')),
  wallet_balance INTEGER NOT NULL DEFAULT 0, pin_hash TEXT, address_lat REAL, address_lng REAL,
  node_id TEXT, reset_token_hash TEXT, reset_expires TEXT,
  created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS collector_profiles(
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, depo_name TEXT NOT NULL,
  min_pickup_weight_kg REAL NOT NULL DEFAULT 5, is_pickup_available INTEGER NOT NULL DEFAULT 1,
  operational_hours TEXT DEFAULT '08.00–17.00', verified_timbangan_iot INTEGER NOT NULL DEFAULT 0,
  is_verified INTEGER NOT NULL DEFAULT 0, rating REAL NOT NULL DEFAULT 4.5, node_id TEXT);
CREATE TABLE IF NOT EXISTS commodities(
  id INTEGER PRIMARY KEY AUTOINCREMENT, parent_id INTEGER REFERENCES commodities(id) ON DELETE CASCADE,
  name TEXT NOT NULL, category TEXT, benchmark_price_per_kg INTEGER NOT NULL DEFAULT 0, icon TEXT DEFAULT '♻️');
CREATE TABLE IF NOT EXISTS collector_prices(
  collector_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  commodity_id INTEGER NOT NULL REFERENCES commodities(id) ON DELETE CASCADE,
  price_per_kg INTEGER NOT NULL, PRIMARY KEY(collector_id, commodity_id));
CREATE TABLE IF NOT EXISTS regions(
  id INTEGER PRIMARY KEY AUTOINCREMENT, parent_id INTEGER REFERENCES regions(id) ON DELETE CASCADE,
  name TEXT NOT NULL, level TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS graph_nodes(id TEXT PRIMARY KEY, label TEXT NOT NULL, x REAL NOT NULL, y REAL NOT NULL);
CREATE TABLE IF NOT EXISTS graph_edges(from_id TEXT NOT NULL, to_id TEXT NOT NULL, weight REAL NOT NULL,
  PRIMARY KEY(from_id,to_id));
CREATE TABLE IF NOT EXISTS transactions(
  id TEXT PRIMARY KEY, seller_id INTEGER NOT NULL REFERENCES users(id),
  collector_id INTEGER NOT NULL REFERENCES users(id), pickup_type TEXT NOT NULL CHECK(pickup_type IN ('jemput','antar')),
  status TEXT NOT NULL DEFAULT 'submitted', estimated_weight REAL NOT NULL DEFAULT 0,
  verified_weight REAL, total_amount_rp INTEGER, payment_method TEXT NOT NULL DEFAULT 'sampahpay',
  pickup_address_id INTEGER, pickup_address_text TEXT,
  created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS transaction_items(
  id INTEGER PRIMARY KEY AUTOINCREMENT, trx_id TEXT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  commodity_id INTEGER NOT NULL, commodity_name TEXT, qty_kg_est REAL NOT NULL,
  qty_kg_verified REAL, price_per_kg INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS wallet_mutations(
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id),
  trx_id TEXT, type TEXT NOT NULL, nominal INTEGER NOT NULL, bank_channel TEXT,
  status TEXT NOT NULL DEFAULT 'completed', created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS activity_logs(
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, action TEXT NOT NULL, detail TEXT,
  created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS chat_messages(
  id INTEGER PRIMARY KEY AUTOINCREMENT, trx_id TEXT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  sender_id INTEGER NOT NULL, sender_role TEXT, message TEXT NOT NULL, image_data TEXT,
  created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS addresses(
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Rumah', recipient_name TEXT NOT NULL, phone TEXT,
  full_address TEXT NOT NULL, note TEXT, node_id TEXT NOT NULL DEFAULT 'home',
  is_main INTEGER NOT NULL DEFAULT 0, created_at TEXT DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS price_undo_stack(
  id INTEGER PRIMARY KEY AUTOINCREMENT, collector_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  snapshot_json TEXT NOT NULL, created_at TEXT DEFAULT (datetime('now')));
`;

const PG_TABLES = [
  'users', 'collector_profiles', 'commodities', 'collector_prices', 'regions',
  'graph_nodes', 'graph_edges', 'transactions', 'transaction_items',
  'wallet_mutations', 'activity_logs', 'chat_messages', 'addresses', 'price_undo_stack',
];

async function applyPgSchemaAndMigrations() {
  // Fast-path: bila tabel terakhir sudah ada di Supabase, lewati 28 round-trip DDL/RLS
  const ready = await pgPool.query("SELECT to_regclass('public.price_undo_stack') AS tbl");
  if (ready.rows[0]?.tbl) return;
  for (const stmt of PG_SCHEMA_STATEMENTS) {
    await pgPool.query(stmt);
  }
  // Aktifkan RLS (idempoten) agar akses anon PostgREST Supabase tertutup
  for (const tbl of PG_TABLES) {
    try { await pgPool.query(`ALTER TABLE ${tbl} ENABLE ROW LEVEL SECURITY`); } catch {}
  }
}

function applySqliteSchemaAndMigrations() {
  sqliteDb.exec(SQLITE_SCHEMA_SQL);
  // Migrasi aman untuk database SQLite lama
  const trxCols = sqliteDb.prepare('PRAGMA table_info(transactions)').all().map((r) => r.name);
  if (!trxCols.includes('pickup_address_id')) sqliteDb.exec('ALTER TABLE transactions ADD COLUMN pickup_address_id INTEGER');
  if (!trxCols.includes('pickup_address_text')) sqliteDb.exec('ALTER TABLE transactions ADD COLUMN pickup_address_text TEXT');
  const userCols = sqliteDb.prepare('PRAGMA table_info(users)').all().map((r) => r.name);
  if (!userCols.includes('reset_token_hash')) sqliteDb.exec('ALTER TABLE users ADD COLUMN reset_token_hash TEXT');
  if (!userCols.includes('reset_expires')) sqliteDb.exec('ALTER TABLE users ADD COLUMN reset_expires TEXT');
  const chatCols = sqliteDb.prepare('PRAGMA table_info(chat_messages)').all().map((r) => r.name);
  if (!chatCols.includes('image_data')) sqliteDb.exec('ALTER TABLE chat_messages ADD COLUMN image_data TEXT');
}

async function seedIfEmpty() {
  const runner = makeRunner();
  const countRow = await runner.get('SELECT COUNT(*) AS c FROM users');
  if (countRow && Number(countRow.c) > 0) {
    await ensureDemoAddresses(runner);
    return;
  }

  const hash = (pw) => bcrypt.hashSync(pw, 10);
  const pwHash = hash('demo1234');
  const pinHash = hash('123456');

  const insUserSql = 'INSERT INTO users(name,phone,email,password_hash,role,wallet_balance,pin_hash,node_id) VALUES(?,?,?,?,?,?,?,?) RETURNING id';
  const warga = (await runner.get(insUserSql, ['Dewi Lestari (Demo)', '0812-0000-0001', 'warga@demo.id', pwHash, 'warga', 75000, pinHash, 'home'])).id;
  const admin = (await runner.get(insUserSql, ['Admin SampahKu (Demo)', '0812-0000-0002', 'admin@demo.id', pwHash, 'admin', 0, null, 'home'])).id;

  const collectors = [
    ['Pengepul Berkah Plastik', 'collector1@demo.id', 5, 'depo1', 4.8, '08.00–17.00', 1, 1],
    ['Pengepul Logam Jaya', 'collector2@demo.id', 3, 'depo2', 4.6, '07.00–16.00', 0, 1],
    ['Depo Kertas Makmur', 'collector3@demo.id', 10, 'depo3', 4.4, '08.00–18.00', 0, 0],
    ['Depo Jelantah Bu Rina', 'collector4@demo.id', 2, 'depo4', 4.9, '09.00–19.00', 1, 1],
  ];
  const colIds = [];
  for (const [name, email, min, node, rating, hours, iot, ver] of collectors) {
    const cid = (await runner.get(insUserSql, [name, '0812-0000-0010', email, pwHash, 'collector', 0, null, node])).id;
    await runner.run(
      'INSERT INTO collector_profiles(user_id,depo_name,min_pickup_weight_kg,node_id,rating,operational_hours,verified_timbangan_iot,is_verified) VALUES(?,?,?,?,?,?,?,?)',
      [cid, name, min, node, rating, hours, iot, ver]
    );
    colIds.push(cid);
  }

  // Tree kategori (parent_id = Tree). Daun = komoditas yang bisa dijual.
  const insComSql = 'INSERT INTO commodities(parent_id,name,category,benchmark_price_per_kg,icon) VALUES(?,?,?,?,?) RETURNING id';
  const C = {};
  C.root = (await runner.get(insComSql, [null, 'Semua Kategori', 'root', 0, '♻️'])).id;
  const grp = async (key, name, icon) => { C[key] = (await runner.get(insComSql, [C.root, name, 'kategori', 0, icon])).id; };
  await grp('plastik', 'Plastik', '🧴');
  await grp('logam', 'Logam', '🔩');
  await grp('kertas', 'Kertas', '📄');
  await grp('elektronik', 'Elektronik', '📺');
  await grp('jelantahGrp', 'Minyak Jelantah', '🫙');

  const sub = async (key, parent, name, icon) => { C[key] = (await runner.get(insComSql, [C[parent], name, 'subkategori', 0, icon])).id; };
  await sub('pet', 'plastik', 'PET', '🥤');
  await sub('hdpe', 'plastik', 'HDPE', '🧴');
  await sub('besiG', 'logam', 'Besi', '⛓️');
  await sub('aluG', 'logam', 'Aluminium', '🥫');
  await sub('kardusG', 'kertas', 'Kardus', '📦');

  const leaf = async (key, parent, name, price, icon) => { C[key] = (await runner.get(insComSql, [C[parent], name, 'komoditas', price, icon])).id; };
  await leaf('botolBening', 'pet', 'Botol PET Bening', 4500, '🍾');
  await leaf('botolWarna', 'pet', 'Botol PET Berwarna', 3000, '🥤');
  await leaf('jerigen', 'hdpe', 'Jerigen HDPE', 3500, '🛢️');
  await leaf('plastikCampur', 'plastik', 'Plastik Campuran', 2000, '♻️');
  await leaf('besi', 'besiG', 'Besi Bekas', 6000, '🔩');
  await leaf('aluminium', 'aluG', 'Aluminium', 12000, '🥫');
  await leaf('tembaga', 'logam', 'Tembaga', 65000, '🟠');
  await leaf('kardus', 'kardusG', 'Kardus', 2500, '📦');
  await leaf('hvs', 'kertas', 'Kertas HVS', 3500, '📄');
  await leaf('hp', 'elektronik', 'HP Bekas', 15000, '📱');
  await leaf('jelantah', 'jelantahGrp', 'Minyak Jelantah', 7000, '🫙');

  const priceRows = [
    [4500, 3000, 3500, 2000, 4000, 10000, 60000, 2000, 3000, 10000, 5000],
    [3000, 2000, 2500, 1500, 6500, 12500, 70000, 1800, 2500, 12000, 4000],
    [3500, 2500, 3000, 1800, 5000, 11000, 62000, 2800, 3200, 11000, 5500],
    [2800, 1800, 2200, 1200, 4500, 9500, 58000, 1600, 2200, 9000, 8000],
  ];
  const leafKeys = ['botolBening', 'botolWarna', 'jerigen', 'plastikCampur', 'besi', 'aluminium', 'tembaga', 'kardus', 'hvs', 'hp', 'jelantah'];
  for (let i = 0; i < colIds.length; i++) {
    for (let j = 0; j < leafKeys.length; j++) {
      await runner.run('INSERT INTO collector_prices(collector_id,commodity_id,price_per_kg) VALUES(?,?,?)', [colIds[i], C[leafKeys[j]], priceRows[i][j]]);
    }
  }

  // Tree wilayah
  const insRegSql = 'INSERT INTO regions(parent_id,name,level) VALUES(?,?,?) RETURNING id';
  const jatim = (await runner.get(insRegSql, [null, 'Jawa Timur', 'provinsi'])).id;
  const sby = (await runner.get(insRegSql, [jatim, 'Surabaya', 'kota'])).id;
  const gub = (await runner.get(insRegSql, [sby, 'Gubeng', 'kecamatan'])).id;
  await runner.run('INSERT INTO regions(parent_id,name,level) VALUES(?,?,?)', [gub, 'Airlangga', 'kelurahan']);
  await runner.run('INSERT INTO regions(parent_id,name,level) VALUES(?,?,?)', [gub, 'Mojo', 'kelurahan']);
  const suk = (await runner.get(insRegSql, [sby, 'Sukolilo', 'kecamatan'])).id;
  await runner.run('INSERT INTO regions(parent_id,name,level) VALUES(?,?,?)', [suk, 'Kejawan Putih Tambak', 'kelurahan']);

  // Graph jalan
  const nodes = [
    ['home', '🏠 Rumah Warga', 12, 72], ['j1', 'Simpang A', 34, 55], ['j2', 'Simpang B', 56, 44], ['j3', 'Simpang C', 30, 24],
    ['depo1', 'Depo Berkah Plastik', 78, 18], ['depo2', 'Depo Logam Jaya', 84, 62], ['depo3', 'Depo Kertas Makmur', 58, 84], ['depo4', 'Depo Jelantah Bu Rina', 16, 14],
  ];
  for (const n of nodes) {
    await runner.run('INSERT INTO graph_nodes(id,label,x,y) VALUES(?,?,?,?) ON CONFLICT (id) DO NOTHING', n);
  }
  const edges = [
    ['home', 'j1', 1.2], ['j1', 'j2', 1.5], ['j2', 'depo1', 1.1], ['j2', 'depo2', 1.8], ['j2', 'depo3', 1.6], ['j1', 'depo3', 2.2],
    ['home', 'j3', 1.4], ['j3', 'depo4', 0.9], ['j3', 'j2', 2.0], ['depo1', 'depo2', 2.4], ['depo4', 'j1', 2.6],
  ];
  for (const [a, b, w] of edges) {
    await runner.run('INSERT INTO graph_edges(from_id,to_id,weight) VALUES(?,?,?) ON CONFLICT (from_id,to_id) DO NOTHING', [a, b, w]);
    await runner.run('INSERT INTO graph_edges(from_id,to_id,weight) VALUES(?,?,?) ON CONFLICT (from_id,to_id) DO NOTHING', [b, a, w]);
  }

  // Transaksi demo
  await runner.run(
    `INSERT INTO transactions(id,seller_id,collector_id,pickup_type,status,estimated_weight,verified_weight,total_amount_rp,payment_method)
     VALUES('TRX-10001',?,?,?,?,?,?,?,?)`,
    [warga, colIds[0], 'jemput', 'completed', 6, 5.5, 4500 * 2 + 3500 * 3.5, 'sampahpay']
  );
  await runner.run(
    'INSERT INTO transaction_items(trx_id,commodity_id,commodity_name,qty_kg_est,qty_kg_verified,price_per_kg) VALUES(?,?,?,?,?,?)',
    ['TRX-10001', C.botolBening, 'Botol PET Bening', 2, 2, 4500]
  );
  await runner.run(
    'INSERT INTO transaction_items(trx_id,commodity_id,commodity_name,qty_kg_est,qty_kg_verified,price_per_kg) VALUES(?,?,?,?,?,?)',
    ['TRX-10001', C.jerigen, 'Jerigen HDPE', 4, 3.5, 3500]
  );
  await runner.run(
    `INSERT INTO transactions(id,seller_id,collector_id,pickup_type,status,estimated_weight,payment_method)
     VALUES('TRX-10002',?,?,?,'submitted',?,'sampahpay')`,
    [warga, colIds[0], 'jemput', 8]
  );
  await runner.run(
    'INSERT INTO transaction_items(trx_id,commodity_id,commodity_name,qty_kg_est,price_per_kg) VALUES(?,?,?,?,?)',
    ['TRX-10002', C.botolBening, 'Botol PET Bening', 8, 4500]
  );
  await runner.run(
    'INSERT INTO chat_messages(trx_id,sender_id,sender_role,message) VALUES(?,?,?,?)',
    ['TRX-10002', warga, 'warga', 'Halo Pak, besok pagi bisa jemput 8 kg botol ya?']
  );
  await runner.run(
    'INSERT INTO wallet_mutations(user_id,trx_id,type,nominal,status) VALUES(?,?,?,?,?)',
    [warga, 'TRX-10001', 'credit', 21250, 'completed']
  );
  await runner.run('INSERT INTO activity_logs(user_id,action,detail) VALUES(?,?,?)', [admin, 'seed', `Data dummy dimuat (${dbDialect})`]);

  await ensureDemoAddresses(runner);
}

async function ensureDemoAddresses(runner) {
  const warga = await runner.get("SELECT id FROM users WHERE email='warga@demo.id'");
  if (!warga) return;
  const ada = await runner.get('SELECT COUNT(*) AS c FROM addresses WHERE user_id=?', [warga.id]);
  if (ada && Number(ada.c) > 0) return;
  const sql = 'INSERT INTO addresses(user_id,label,recipient_name,phone,full_address,note,node_id,is_main) VALUES(?,?,?,?,?,?,?,?)';
  await runner.run(sql, [warga.id, 'Rumah Utama', 'Dewi Lestari (Demo)', '0812-0000-0001', 'Jl. Gandaria 1 No. 24, RT 04/RW 02, Gubeng, Surabaya', 'Di dekat pagar garasi mobil', 'home', 1]);
  await runner.run(sql, [warga.id, 'Kantor', 'Dewi Lestari (Demo)', '0812-0000-0001', 'Jl. Manyar Kertoarjo No. 8, Gubeng, Surabaya', 'Gedung lantai 2, titip satpam', 'j1', 0]);
}

async function activateSqliteFallback(err) {
  if (fallbackPromise) return fallbackPromise;
  fallbackPromise = (async () => {
    const reason = formatErrorMessage(err);
    console.warn(`[SampahKu DB] PostgreSQL tidak dapat diakses (${reason}) — beralih otomatis ke SQLite.`);
    if (pgPool) {
      try { await pgPool.end(); } catch {}
      pgPool = null;
    }
    isPostgres = false;
    dbDialect = 'sqlite';
    pgFallbackReason = reason;
    await openSqliteConnection();
    applySqliteSchemaAndMigrations();
    await seedIfEmpty();
    initPromise = Promise.resolve();
  })().finally(() => {
    fallbackPromise = null;
  });
  return fallbackPromise;
}

export function ensureDbReady() {
  if (!initPromise) {
    initPromise = (async () => {
      const rawUrl = getRawDbUrl();
      if (rawUrl && !pgFallbackReason) {
        isPostgres = true;
        dbDialect = 'postgres';
        try {
          await openPostgresConnection(rawUrl);
          await applyPgSchemaAndMigrations();
          await seedIfEmpty();
          return;
        } catch (err) {
          if (!shouldFallbackToSqlite(err)) throw err;
          await activateSqliteFallback(err);
          return;
        }
      }
      isPostgres = false;
      dbDialect = 'sqlite';
      await openSqliteConnection();
      applySqliteSchemaAndMigrations();
      await seedIfEmpty();
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export async function closeDb() {
  if (pgPool) {
    try { await pgPool.end(); } catch {}
    pgPool = null;
  }
  if (sqliteDb) {
    sqliteDb.close();
    sqliteDb = null;
  }
  initPromise = null;
  fallbackPromise = null;
  pgFallbackReason = null;
  isPostgres = Boolean(getRawDbUrl());
  dbDialect = isPostgres ? 'postgres' : 'sqlite';
}
