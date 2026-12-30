// SampahKu API — Express + Dual DB (PostgreSQL/Supabase & SQLite) + JWT + bcrypt.
// Struktur data buatan sendiri dipakai langsung di sini:
//  - Tree (kategori/wilayah dari parent_id), Graph+Dijkstra (jarak depo), Queue (antrean),
//  - LinkedList (chat), Stack (undo harga), mergeSort (urut depo), binarySearch di Lab.
import './env.js';
import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { createHash, randomInt } from 'node:crypto';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureDbReady, queryAll, queryOne, execute, withTransaction, logActivity, dbDialect, pgFallbackReason } from './db.js';
import { Tree, Graph, Queue, LinkedList, Stack, mergeSort, binarySearch } from './dataStructures/index.js';

const app = express();
const here = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 4000;
const SECRET = process.env.JWT_SECRET || 'sampahku-dev-secret-ganti-di-production';

app.use(cors());
app.use(express.json({ limit: '2mb' }));

const handle = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Pastikan database & tabel siap sebelum menangani request API (penting untuk cold start Vercel)
app.use('/api', handle(async (_req, _res, next) => {
  await ensureDbReady();
  next();
}));

const safeUser = (u) => u && ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, wallet_balance: u.wallet_balance, node_id: u.node_id });
const tokenFor = (u) => jwt.sign({ id: u.id, role: u.role, email: u.email }, SECRET, { expiresIn: '7d' });
const getUser = (id) => queryOne('SELECT * FROM users WHERE id=?', [id]);

const auth = handle(async (req, res, next) => {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) return res.status(401).json({ error: 'Belum login' });
  try {
    req.user = jwt.verify(h.slice(7), SECRET);
  } catch {
    return res.status(401).json({ error: 'Sesi berakhir, login lagi ya' });
  }
  if (!(await getUser(req.user.id))) return res.status(401).json({ error: 'Sesi berakhir, silakan login kembali' });
  next();
});

function requireRole(...roles) {
  return (req, res, next) => (roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'Akses ditolak untuk role ini' }));
}

// ---------- helper Tree dari parent_id ----------
function buildTree(rows, rootId = null) {
  const byParent = new Map();
  rows.forEach((r) => {
    const p = r.parent_id ?? null;
    if (!byParent.has(p)) byParent.set(p, []);
    byParent.get(p).push(r);
  });
  const build = (id) => {
    const node = rows.find((r) => r.id === id);
    if (!node) return null;
    return {
      id: node.id, name: node.name, parent_id: node.parent_id, category: node.category,
      benchmark_price_per_kg: node.benchmark_price_per_kg, icon: node.icon,
      children: (byParent.get(id) || []).map((c) => build(c.id)),
    };
  };
  const roots = rows.filter((r) => (r.parent_id ?? null) === rootId);
  return roots.length === 1 ? build(roots[0].id) : roots.map((r) => build(r.id));
}

async function categoryTreeObject() {
  const rows = await queryAll('SELECT * FROM commodities ORDER BY id');
  const nested = buildTree(rows);
  return Tree.fromNested(nested);
}

// ---------- helper Graph dari tabel ----------
async function buildGraph() {
  const g = new Graph();
  const nodes = await queryAll('SELECT * FROM graph_nodes');
  nodes.forEach((n) => g.addNode(n.id, n.label, { x: n.x, y: n.y }));
  const seen = new Set();
  const edges = await queryAll('SELECT * FROM graph_edges');
  edges.forEach((e) => {
    const k = [e.from_id, e.to_id].sort().join('|');
    if (seen.has(k)) return;
    seen.add(k);
    g.addEdge(e.from_id, e.to_id, e.weight, true);
  });
  return g;
}

const distributor = async (from = 'home') => (await buildGraph()).dijkstra(from).dist;

// ---------- AUTH ----------
app.post('/api/auth/register', handle(async (req, res) => {
  const { name, email, password, phone, pin } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: 'Nama, email, password wajib diisi' });
  if (await queryOne('SELECT id FROM users WHERE email=?', [email])) return res.status(409).json({ error: 'Email sudah terdaftar' });
  const pinHash = pin && /^\d{6}$/.test(pin) ? bcrypt.hashSync(pin, 10) : bcrypt.hashSync('123456', 10);
  const row = await queryOne(
    "INSERT INTO users(name,phone,email,password_hash,role,pin_hash,node_id) VALUES(?,?,?,?,'warga',?,'home') RETURNING id",
    [name, phone || '', email, bcrypt.hashSync(password, 10), pinHash]
  );
  const u = await getUser(row.id);
  await logActivity(u.id, 'register', email);
  res.status(201).json({ token: tokenFor(u), user: safeUser(u) });
}));

// Lupa sandi: buat kode reset 6 digit (berlaku 15 menit). Mode demo: kode dikembalikan di respons.
app.post('/api/auth/forgot-password', handle(async (req, res) => {
  const email = (req.body?.email || '').trim();
  const u = await queryOne('SELECT * FROM users WHERE email=?', [email]);
  if (!u) return res.status(404).json({ error: 'Email tidak terdaftar — gunakan email akun demo Anda, misalnya warga@demo.id, atau daftar dulu' });
  const code = String(randomInt(100000, 1000000));
  const hash = createHash('sha256').update(code).digest('hex');
  const expires = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  await execute('UPDATE users SET reset_token_hash=?, reset_expires=? WHERE id=?', [hash, expires, u.id]);
  await logActivity(u.id, 'password_reset_request', email);
  res.json({ message: 'Kode reset Anda:', demo_code: code });
}));

app.post('/api/auth/reset-password', handle(async (req, res) => {
  const { email, reset_code, new_password } = req.body || {};
  const u = await queryOne('SELECT * FROM users WHERE email=?', [(email || '').trim()]);
  if (!u || !u.reset_token_hash) return res.status(400).json({ error: 'Kode reset tidak ditemukan — minta kode baru dulu ya' });
  if (new Date(u.reset_expires) < new Date()) return res.status(400).json({ error: 'Kode reset sudah kedaluwarsa — minta kode baru' });
  const hash = createHash('sha256').update(String(reset_code || '').trim()).digest('hex');
  if (hash !== u.reset_token_hash) return res.status(400).json({ error: 'Kode reset salah — periksa lagi kodenya' });
  if (!new_password || new_password.length < 6) return res.status(400).json({ error: 'Sandi baru minimal 6 karakter' });
  await execute('UPDATE users SET password_hash=?, reset_token_hash=NULL, reset_expires=NULL WHERE id=?', [bcrypt.hashSync(new_password, 10), u.id]);
  await logActivity(u.id, 'password_reset_done', u.email);
  res.json({ ok: true, message: 'Sandi berhasil diubah — silakan masuk dengan sandi baru' });
}));

app.post('/api/auth/login', handle(async (req, res) => {
  const { email, password } = req.body || {};
  const u = await queryOne('SELECT * FROM users WHERE email=?', [email]);
  if (!u || !bcrypt.compareSync(password || '', u.password_hash)) return res.status(401).json({ error: 'Email atau password salah' });
  await logActivity(u.id, 'login', email);
  res.json({ token: tokenFor(u), user: safeUser(u) });
}));

app.get('/api/me', auth, handle(async (req, res) => {
  res.json({ user: safeUser(await getUser(req.user.id)) });
}));

// ---------- KATALOG: Tree kategori & wilayah ----------
app.get('/api/categories/tree', handle(async (_req, res) => {
  const t = await categoryTreeObject();
  res.json({
    tree: t.toNested(), height: t.height(), count: t.countNodes(),
    preorder: t.toArrayBy('preorder').map((n) => n.name),
    bfs: t.toArrayBy('bfs').map((n) => n.name),
  });
}));

app.get('/api/categories/:id/breadcrumb', handle(async (req, res) => {
  const t = await categoryTreeObject();
  const path = t.findPath(Number(req.params.id));
  if (!path.length) return res.status(404).json({ error: 'Kategori tidak ditemukan' });
  res.json({ breadcrumb: path.map((n) => n.name), path: path.map((n) => n.id) });
}));

app.post('/api/categories/:id/binary-search', handle(async (req, res) => {
  const rows = await queryAll('SELECT name FROM commodities');
  const names = rows.map((c) => c.name).sort();
  const idx = binarySearch(names, req.body?.name || '');
  res.json({ found: idx !== -1, index: idx, sorted_names: names });
}));

app.get('/api/regions/tree', handle(async (_req, res) => {
  const rows = await queryAll('SELECT id,parent_id,name,level FROM regions ORDER BY id');
  res.json({ tree: buildTree(rows.map((r) => ({ ...r, category: r.level, benchmark_price_per_kg: 0, icon: '📍' }))) });
}));

// ---------- PENGEPUL (Graph Dijkstra + mergeSort) ----------
app.get('/api/collectors', handle(async (req, res) => {
  const q = (req.query.q || '').toLowerCase();
  const sort = req.query.sort || 'distance';
  const from = req.query.from || 'home';
  const dist = await distributor(from);
  const raw = await queryAll(`SELECT u.id,u.name,u.phone,p.depo_name,p.min_pickup_weight_kg,p.operational_hours,p.is_verified,p.verified_timbangan_iot,p.rating,p.node_id
    FROM collector_profiles p JOIN users u ON u.id=p.user_id`);
  const rows = [];
  for (const c of raw) {
    if (q && !c.depo_name.toLowerCase().includes(q)) continue;
    const prices = await queryAll(
      'SELECT cp.commodity_id,cp.price_per_kg,c.name,c.icon FROM collector_prices cp JOIN commodities c ON c.id=cp.commodity_id WHERE cp.collector_id=?',
      [c.id]
    );
    const best = prices.length ? Math.max(...prices.map((p) => p.price_per_kg)) : 0;
    rows.push({ ...c, distance_km: dist.get(c.node_id) ?? null, prices, best_price: best, pickup_available: true });
  }
  const key = sort === 'price' ? (c) => -c.best_price : sort === 'rating' ? (c) => -c.rating : (c) => c.distance_km ?? 999;
  res.json({ collectors: mergeSort(rows, key), sort });
}));

app.get('/api/collectors/:id', handle(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) return res.status(404).json({ error: 'Pengepul tidak ditemukan' });
  const c = await queryOne('SELECT u.id,u.name,p.* FROM collector_profiles p JOIN users u ON u.id=p.user_id WHERE u.id=?', [id]);
  if (!c) return res.status(404).json({ error: 'Pengepul tidak ditemukan' });
  const dist = await distributor('home');
  const prices = await queryAll(
    'SELECT cp.commodity_id,cp.price_per_kg,c.name,c.icon,c.category FROM collector_prices cp JOIN commodities c ON c.id=cp.commodity_id WHERE cp.collector_id=? ORDER BY c.id',
    [c.id]
  );
  res.json({ collector: { ...c, distance_km: dist.get(c.node_id) ?? null }, prices });
}));

app.get('/api/graph', handle(async (req, res) => {
  const g = await buildGraph();
  const { from = 'home', to } = req.query;
  const out = { nodes: [...g.nodes.values()].map((n) => ({ id: n.id, label: n.label, ...n.data })), edges: g.edges() };
  if (to) {
    out.shortest = g.shortestPath(from, to);
    out.bfs = g.bfs(from);
    out.dfs = g.dfs(from);
  }
  res.json(out);
}));

// ---------- ALAMAT & TITIK PENJEMPUTAN ----------
app.get('/api/addresses', auth, handle(async (req, res) => {
  const addresses = await queryAll('SELECT * FROM addresses WHERE user_id=? ORDER BY is_main DESC, id', [req.user.id]);
  res.json({ addresses });
}));

async function validateAddress(body) {
  const { label, recipient_name, phone, full_address, note, node_id, is_main } = body || {};
  if (!recipient_name?.trim() || !full_address?.trim()) {
    throw Object.assign(new Error('Nama penerima dan alamat lengkap wajib diisi'), { status: 400 });
  }
  const nodeOk = node_id && (await queryOne('SELECT id FROM graph_nodes WHERE id=?', [node_id]));
  return {
    label: (label || 'Rumah').trim(),
    recipient_name: recipient_name.trim(),
    phone: (phone || '').trim(),
    full_address: full_address.trim(),
    note: (note || '').trim(),
    node_id: nodeOk ? node_id : 'home',
    is_main: is_main ? 1 : 0,
  };
}

async function setMainAddress(userId, addrId) {
  await withTransaction(async (tx) => {
    await tx.run('UPDATE addresses SET is_main=0 WHERE user_id=?', [userId]);
    await tx.run('UPDATE addresses SET is_main=1 WHERE id=? AND user_id=?', [addrId, userId]);
  });
}

app.post('/api/addresses', auth, handle(async (req, res) => {
  try {
    const a = await validateAddress(req.body);
    const count = (await queryOne('SELECT COUNT(*) AS c FROM addresses WHERE user_id=?', [req.user.id])).c;
    if (count === 0) a.is_main = 1;
    const row = await queryOne(
      'INSERT INTO addresses(user_id,label,recipient_name,phone,full_address,note,node_id,is_main) VALUES(?,?,?,?,?,?,?,?) RETURNING id',
      [req.user.id, a.label, a.recipient_name, a.phone, a.full_address, a.note, a.node_id, a.is_main]
    );
    if (a.is_main) await setMainAddress(req.user.id, row.id);
    await logActivity(req.user.id, 'address_create', `${a.label}: ${a.full_address}`);
    res.status(201).json({ address: await queryOne('SELECT * FROM addresses WHERE id=?', [row.id]) });
  } catch (e) {
    res.status(e.status || 500).json({ error: String(e.message).includes('FOREIGN KEY') ? 'Sesi berakhir, silakan login kembali lalu coba lagi' : e.message });
  }
}));

app.put('/api/addresses/:id', auth, handle(async (req, res) => {
  const id = Number(req.params.id);
  const cur = await queryOne('SELECT * FROM addresses WHERE id=? AND user_id=?', [id, req.user.id]);
  if (!cur) return res.status(404).json({ error: 'Alamat tidak ditemukan' });
  const a = await validateAddress(req.body);
  await execute(
    'UPDATE addresses SET label=?,recipient_name=?,phone=?,full_address=?,note=?,node_id=? WHERE id=?',
    [a.label, a.recipient_name, a.phone, a.full_address, a.note, a.node_id, cur.id]
  );
  if (a.is_main) await setMainAddress(req.user.id, cur.id);
  res.json({ address: await queryOne('SELECT * FROM addresses WHERE id=?', [cur.id]) });
}));

app.delete('/api/addresses/:id', auth, handle(async (req, res) => {
  const id = Number(req.params.id);
  const cur = await queryOne('SELECT * FROM addresses WHERE id=? AND user_id=?', [id, req.user.id]);
  if (!cur) return res.status(404).json({ error: 'Alamat tidak ditemukan' });
  await execute('DELETE FROM addresses WHERE id=?', [cur.id]);
  if (cur.is_main) {
    const nxt = await queryOne('SELECT id FROM addresses WHERE user_id=? ORDER BY id LIMIT 1', [req.user.id]);
    if (nxt) await execute('UPDATE addresses SET is_main=1 WHERE id=?', [nxt.id]);
  }
  res.json({ ok: true });
}));

app.patch('/api/addresses/:id/main', auth, handle(async (req, res) => {
  const id = Number(req.params.id);
  const cur = await queryOne('SELECT * FROM addresses WHERE id=? AND user_id=?', [id, req.user.id]);
  if (!cur) return res.status(404).json({ error: 'Alamat tidak ditemukan' });
  await setMainAddress(req.user.id, cur.id);
  res.json({ ok: true });
}));

// ---------- TRANSAKSI ----------
const STATUS_FLOW = { submitted: ['accepted', 'cancelled'], accepted: ['on_the_way', 'cancelled'], on_the_way: ['weighing', 'cancelled'], weighing: ['completed', 'cancelled'], completed: [], cancelled: [] };
function newTrxId() { return 'TRX-' + Math.floor(10000 + Math.random() * 89999); }

app.post('/api/transactions', auth, requireRole('warga'), handle(async (req, res) => {
  const { collector_id, pickup_type = 'jemput', payment_method = 'sampahpay', items, address_id } = req.body || {};
  if (!collector_id || !Array.isArray(items) || !items.length) return res.status(400).json({ error: 'Pilih pengepul dan minimal 1 item' });
  const prof = await queryOne('SELECT * FROM collector_profiles WHERE user_id=?', [Number(collector_id)]);
  if (!prof) return res.status(404).json({ error: 'Pengepul tidak ditemukan' });

  let est = 0;
  const lines = [];
  for (const it of items) {
    const com = await queryOne('SELECT * FROM commodities WHERE id=?', [Number(it.commodity_id)]);
    const pr = await queryOne('SELECT price_per_kg FROM collector_prices WHERE collector_id=? AND commodity_id=?', [Number(collector_id), Number(it.commodity_id)]);
    if (!com || !pr) return res.status(400).json({ error: 'Item tidak dijual pengepul ini' });
    const w = Number(it.weight_kg) || 0;
    if (w <= 0) return res.status(400).json({ error: 'Berat harus > 0' });
    est += w;
    lines.push({ commodity_id: com.id, name: com.name, weight_kg: w, price_per_kg: pr.price_per_kg });
  }

  // Aturan bisnis: di bawah batas minimal hanya boleh Antar Mandiri
  const effectivePickup = pickup_type === 'jemput' && est < prof.min_pickup_weight_kg ? 'antar' : pickup_type;
  let addrSnapshot = null;
  if (address_id) {
    const a = await queryOne('SELECT * FROM addresses WHERE id=? AND user_id=?', [Number(address_id), req.user.id]);
    if (!a) return res.status(400).json({ error: 'Alamat penjemputan tidak ditemukan' });
    addrSnapshot = `${a.label}: ${a.recipient_name} • ${a.phone || '-'} • ${a.full_address}${a.note ? ` • Catatan: ${a.note}` : ''} • Titik: ${a.node_id}`;
  }

  const trxId = newTrxId();
  await withTransaction(async (tx) => {
    await tx.run(
      'INSERT INTO transactions(id,seller_id,collector_id,pickup_type,status,estimated_weight,payment_method,pickup_address_id,pickup_address_text) VALUES(?,?,?,?,?,?,?,?,?)',
      [trxId, req.user.id, Number(collector_id), effectivePickup, 'submitted', est, payment_method, address_id ? Number(address_id) : null, addrSnapshot]
    );
    for (const l of lines) {
      await tx.run(
        'INSERT INTO transaction_items(trx_id,commodity_id,commodity_name,qty_kg_est,price_per_kg) VALUES(?,?,?,?,?)',
        [trxId, l.commodity_id, l.name, l.weight_kg, l.price_per_kg]
      );
    }
  });

  await logActivity(req.user.id, 'transaction_create', `${trxId} ${effectivePickup} ${est}kg estimasi`);
  res.status(201).json({
    id: trxId, pickup_type: effectivePickup, estimated_weight: est, forced_dropoff: effectivePickup !== pickup_type,
    message: effectivePickup !== pickup_type ? `Di bawah batas jemput (${prof.min_pickup_weight_kg} kg) — otomatis Antar Sendiri ke Depo` : 'Transaksi dibuat',
  });
}));

async function trxDetail(id) {
  const t = await queryOne('SELECT * FROM transactions WHERE id=?', [id]);
  if (!t) return null;
  const items = await queryAll('SELECT * FROM transaction_items WHERE trx_id=?', [id]);
  // Chat dirangkai dengan LinkedList buatan sendiri (urutan masuk = urutan node)
  const chat = new LinkedList();
  const chatRows = await queryAll('SELECT * FROM chat_messages WHERE trx_id=? ORDER BY id', [id]);
  chatRows.forEach((m) => chat.insertLast(m));
  const seller = await getUser(t.seller_id);
  const col = await getUser(t.collector_id);
  return { ...t, items, chat: chat.toArray(), seller_name: seller?.name, collector_name: col?.name };
}

app.get('/api/transactions', auth, handle(async (req, res) => {
  let rows;
  if (req.user.role === 'admin') rows = await queryAll('SELECT * FROM transactions ORDER BY created_at DESC');
  else if (req.user.role === 'collector') rows = await queryAll('SELECT * FROM transactions WHERE collector_id=? ORDER BY created_at DESC', [req.user.id]);
  else rows = await queryAll('SELECT * FROM transactions WHERE seller_id=? ORDER BY created_at DESC', [req.user.id]);
  const transactions = [];
  for (const t of rows) transactions.push({ ...t, detail: await trxDetail(t.id) });
  res.json({ transactions });
}));

app.get('/api/transactions/:id', auth, handle(async (req, res) => {
  const d = await trxDetail(req.params.id);
  if (!d) return res.status(404).json({ error: 'Transaksi tidak ditemukan' });
  if (req.user.role === 'warga' && d.seller_id !== req.user.id) return res.status(403).json({ error: 'Bukan transaksi Anda' });
  if (req.user.role === 'collector' && d.collector_id !== req.user.id) return res.status(403).json({ error: 'Bukan transaksi Anda' });
  res.json({ transaction: d });
}));

app.post('/api/transactions/:id/status', auth, handle(async (req, res) => {
  const { status, verified_weight } = req.body || {};
  const t = await queryOne('SELECT * FROM transactions WHERE id=?', [req.params.id]);
  if (!t) return res.status(404).json({ error: 'Transaksi tidak ditemukan' });
  if (req.user.role === 'warga') {
    if (t.seller_id !== req.user.id) return res.status(403).json({ error: 'Bukan transaksi Anda' });
    if (status !== 'cancelled') return res.status(403).json({ error: 'Warga hanya bisa membatalkan sebelum diterima' });
  }
  if (req.user.role === 'collector' && t.collector_id !== req.user.id) return res.status(403).json({ error: 'Bukan transaksi Anda' });
  if (!(STATUS_FLOW[t.status] || []).includes(status)) return res.status(400).json({ error: `Transisi ${t.status} -> ${status} tidak valid` });

  await withTransaction(async (tx) => {
    if (status === 'completed') {
      const vw = Number(verified_weight);
      if (!vw || vw <= 0) throw Object.assign(new Error('Isi berat terverifikasi hasil timbang'), { status: 400 });
      const items = await tx.all('SELECT * FROM transaction_items WHERE trx_id=?', [t.id]);
      let total = 0;
      for (const it of items) {
        const v = +(vw * (it.qty_kg_est / t.estimated_weight)).toFixed(2);
        total += Math.round(v * it.price_per_kg);
        await tx.run('UPDATE transaction_items SET qty_kg_verified=? WHERE id=?', [v, it.id]);
      }
      await tx.run(
        "UPDATE transactions SET status='completed',verified_weight=?,total_amount_rp=?,updated_at=CURRENT_TIMESTAMP WHERE id=?",
        [vw, total, t.id]
      );
      if (t.payment_method === 'sampahpay') {
        await tx.run('UPDATE users SET wallet_balance=wallet_balance+? WHERE id=?', [total, t.seller_id]);
        await tx.run('INSERT INTO wallet_mutations(user_id,trx_id,type,nominal,status) VALUES(?,?,?,?,?)', [t.seller_id, t.id, 'credit', total, 'completed']);
      }
    } else {
      await tx.run('UPDATE transactions SET status=?,updated_at=CURRENT_TIMESTAMP WHERE id=?', [status, t.id]);
    }
  });

  await logActivity(req.user.id, 'transaction_status', `${t.id} -> ${status}`);
  res.json({ transaction: await trxDetail(t.id) });
}));

app.post('/api/transactions/:id/chat', auth, handle(async (req, res) => {
  const t = await queryOne('SELECT * FROM transactions WHERE id=?', [req.params.id]);
  if (!t) return res.status(404).json({ error: 'Transaksi tidak ditemukan' });
  if (req.user.role !== 'admin' && t.seller_id !== req.user.id && t.collector_id !== req.user.id) {
    return res.status(403).json({ error: 'Bukan transaksi Anda' });
  }
  const msg = (req.body?.message || '').trim();
  const img = req.body?.image_data || null;
  if (!msg && !img) return res.status(400).json({ error: 'Pesan kosong — tulis pesan atau lampirkan foto' });
  if (img && !(String(img).startsWith('data:image/') && String(img).length <= 600000)) {
    return res.status(400).json({ error: 'Foto tidak valid atau terlalu besar (maks. ±450KB) — coba foto lain' });
  }
  await execute(
    'INSERT INTO chat_messages(trx_id,sender_id,sender_role,message,image_data) VALUES(?,?,?,?,?)',
    [t.id, req.user.id, req.user.role, msg || 'Foto patokan rumah', img]
  );
  res.status(201).json({ transaction: await trxDetail(t.id) });
}));

// ---------- PENGEPUL: antrean jemput (Queue), harga + undo (Stack persisten) ----------
app.get('/api/collector/queue', auth, requireRole('collector'), handle(async (req, res) => {
  const q = new Queue(); // FIFO: yang masuk duluan diproses duluan
  const rows = await queryAll("SELECT * FROM transactions WHERE collector_id=? AND status='submitted' ORDER BY created_at,id", [req.user.id]);
  rows.forEach((t) => q.enqueue(t));
  res.json({ queue: q.toArray(), size: q.size() });
}));

async function loadPriceUndoStack(collectorId, runner = { all: queryAll }) {
  const stack = new Stack();
  const rows = await runner.all('SELECT id, snapshot_json FROM price_undo_stack WHERE collector_id=? ORDER BY id ASC', [collectorId]);
  rows.forEach((r) => stack.push({ id: r.id, snapshot: JSON.parse(r.snapshot_json) }));
  return stack;
}

app.put('/api/collector/prices', auth, requireRole('collector'), handle(async (req, res) => {
  const prices = req.body?.prices || [];
  let undoSize = 0;
  await withTransaction(async (tx) => {
    const before = await tx.all('SELECT commodity_id,price_per_kg FROM collector_prices WHERE collector_id=?', [req.user.id]);
    const st = await loadPriceUndoStack(req.user.id, tx);
    st.push({ snapshot: before }); // LIFO: simpan keadaan sebelum diubah
    await tx.run('INSERT INTO price_undo_stack(collector_id,snapshot_json) VALUES(?,?)', [req.user.id, JSON.stringify(before)]);
    undoSize = st.size();
    for (const p of prices) {
      await tx.run(
        'INSERT INTO collector_prices(collector_id,commodity_id,price_per_kg) VALUES(?,?,?) ON CONFLICT(collector_id,commodity_id) DO UPDATE SET price_per_kg=excluded.price_per_kg',
        [req.user.id, Number(p.commodity_id), Number(p.price_per_kg) || 0]
      );
    }
  });
  await logActivity(req.user.id, 'price_update', `${prices.length} harga diubah`);
  res.json({ ok: true, undo_size: undoSize });
}));

app.post('/api/collector/prices/undo', auth, requireRole('collector'), handle(async (req, res) => {
  const result = await withTransaction(async (tx) => {
    const st = await loadPriceUndoStack(req.user.id, tx);
    if (st.isEmpty()) throw Object.assign(new Error('Tidak ada perubahan harga untuk di-undo'), { status: 400 });
    const top = st.pop(); // LIFO: undo perubahan terakhir dulu
    await tx.run('DELETE FROM price_undo_stack WHERE id=?', [top.id]);
    await tx.run('DELETE FROM collector_prices WHERE collector_id=?', [req.user.id]);
    for (const p of top.snapshot) {
      await tx.run('INSERT INTO collector_prices(collector_id,commodity_id,price_per_kg) VALUES(?,?,?)', [req.user.id, p.commodity_id, p.price_per_kg]);
    }
    return { restored: top.snapshot, undo_size: st.size() };
  });
  res.json({ ok: true, ...result });
}));

app.put('/api/collector/profile', auth, requireRole('collector'), handle(async (req, res) => {
  const { min_pickup_weight_kg, operational_hours, depo_name } = req.body || {};
  await execute(
    'UPDATE collector_profiles SET min_pickup_weight_kg=?,operational_hours=?,depo_name=? WHERE user_id=?',
    [min_pickup_weight_kg ?? 5, operational_hours || '08.00–17.00', depo_name || '', req.user.id]
  );
  res.json({ ok: true });
}));

// ---------- DOMPET SampahPay + penarikan (simulasi, PIN 6 digit) ----------
app.get('/api/wallet', auth, handle(async (req, res) => {
  const u = await getUser(req.user.id);
  const mutations = await queryAll('SELECT * FROM wallet_mutations WHERE user_id=? ORDER BY id DESC', [req.user.id]);
  res.json({ balance: u.wallet_balance, mutations });
}));

app.post('/api/wallet/withdraw', auth, requireRole('warga'), handle(async (req, res) => {
  const { amount, bank_channel, pin } = req.body || {};
  const u = await getUser(req.user.id);
  if (!/^\d{6}$/.test(pin || '') || !bcrypt.compareSync(pin, u.pin_hash || '')) return res.status(403).json({ error: 'PIN 6 digit salah' });
  const amt = Number(amount);
  if (!amt || amt < 10000) return res.status(400).json({ error: 'Minimal penarikan Rp10.000' });
  if (amt > u.wallet_balance) return res.status(400).json({ error: 'Saldo tidak cukup' });
  const id = await withTransaction(async (tx) => {
    await tx.run('UPDATE users SET wallet_balance=wallet_balance-? WHERE id=?', [amt, u.id]);
    const row = await tx.get(
      'INSERT INTO wallet_mutations(user_id,type,nominal,bank_channel,status) VALUES(?,?,?,?,?) RETURNING id',
      [u.id, 'debit', amt, bank_channel || 'BCA', 'pending']
    );
    return row.id;
  });
  await logActivity(u.id, 'withdraw_request', `Rp${amt} ke ${bank_channel}`);
  res.status(201).json({ ok: true, mutation_id: id, message: 'Penarikan masuk antrean kliring admin (simulasi)' });
}));

// ---------- ADMIN ----------
app.get('/api/admin/withdrawals', auth, requireRole('admin'), handle(async (_req, res) => {
  const q = new Queue(); // antrean kliring FIFO
  const rows = await queryAll("SELECT * FROM wallet_mutations WHERE type='debit' AND status='pending' ORDER BY id");
  for (const m of rows) {
    const u = await getUser(m.user_id);
    q.enqueue({ ...m, user_name: u?.name });
  }
  res.json({ queue: q.toArray(), size: q.size() });
}));

app.post('/api/admin/withdrawals/:id/process', auth, requireRole('admin'), handle(async (req, res) => {
  const approve = req.body?.approve !== false;
  const front = await queryOne("SELECT * FROM wallet_mutations WHERE type='debit' AND status='pending' ORDER BY id LIMIT 1");
  if (!front) return res.status(400).json({ error: 'Antrean kosong' });
  // FIFO ditegakkan: hanya permintaan di depan antrean yang boleh diproses
  if (Number(req.params.id) !== front.id) return res.status(400).json({ error: `Harus proses antrean terdepan dulu (ID ${front.id})` });
  await withTransaction(async (tx) => {
    await tx.run('UPDATE wallet_mutations SET status=? WHERE id=?', [approve ? 'completed' : 'rejected', front.id]);
    if (!approve) await tx.run('UPDATE users SET wallet_balance=wallet_balance+? WHERE id=?', [front.nominal, front.user_id]);
  });
  await logActivity(req.user.id, 'withdraw_process', `#${front.id} ${approve ? 'disetujui' : 'ditolak'}`);
  res.json({ ok: true, processed: front.id, approved: approve });
}));

app.get('/api/admin/stats', auth, requireRole('admin'), handle(async (_req, res) => {
  const gmv = (await queryOne("SELECT COALESCE(SUM(total_amount_rp),0) AS v FROM transactions WHERE status='completed'")).v;
  const tonase = await queryAll(`SELECT c.name, COALESCE(SUM(i.qty_kg_verified),0) AS kg FROM commodities c
    LEFT JOIN transaction_items i ON i.commodity_id=c.id AND i.trx_id IN (SELECT id FROM transactions WHERE status='completed')
    GROUP BY c.id, c.name ORDER BY kg DESC`);
  const users = await queryAll('SELECT id,name,email,role,wallet_balance FROM users ORDER BY id');
  const logs = await queryAll('SELECT * FROM activity_logs ORDER BY id DESC LIMIT 30');
  const depots = await queryAll('SELECT p.*,u.name FROM collector_profiles p JOIN users u ON u.id=p.user_id');
  const transaction_count = (await queryOne('SELECT COUNT(*) AS c FROM transactions')).c;
  res.json({ gmv, tonase, users, logs, depots, transaction_count });
}));

app.patch('/api/admin/depots/:userId/verify', auth, requireRole('admin'), handle(async (req, res) => {
  await execute('UPDATE collector_profiles SET is_verified=1-is_verified WHERE user_id=?', [Number(req.params.userId)]);
  res.json({ ok: true });
}));

app.post('/api/admin/categories', auth, requireRole('admin'), handle(async (req, res) => {
  const { parent_id, name, benchmark_price_per_kg, icon } = req.body || {};
  if (!name) return res.status(400).json({ error: 'Nama kategori wajib' });
  const row = await queryOne(
    'INSERT INTO commodities(parent_id,name,category,benchmark_price_per_kg,icon) VALUES(?,?,?,?,?) RETURNING id',
    [parent_id ? Number(parent_id) : null, name, 'komoditas', Number(benchmark_price_per_kg) || 0, icon || '♻️']
  );
  await logActivity(req.user.id, 'category_add', name);
  res.status(201).json({ id: row.id });
}));

app.delete('/api/admin/categories/:id', auth, requireRole('admin'), handle(async (req, res) => {
  const id = Number(req.params.id);
  const hasChild = (await queryOne('SELECT COUNT(*) AS c FROM commodities WHERE parent_id=?', [id])).c;
  if (hasChild) return res.status(400).json({ error: 'Hapus dulu kategori anaknya (daun dulu)' });
  await execute('DELETE FROM commodities WHERE id=?', [id]);
  res.json({ ok: true });
}));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    app: 'SampahKu',
    db: dbDialect === 'postgres'
      ? 'postgresql (supabase)'
      : pgFallbackReason
        ? 'sqlite (fallback otomatis)'
        : 'sqlite (node:sqlite)',
    ...(pgFallbackReason ? { fallback: true } : {}),
  });
});

// Sajikan build frontend bila dijalankan lokal (di Vercel static dilayani langsung oleh CDN lewat outputDirectory)
const distDir = join(here, '..', '..', 'frontend', 'dist');
if (!process.env.VERCEL && existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(join(distDir, 'index.html')));
}

// Penangan error global Express
app.use((err, _req, res, _next) => {
  const status = err?.status || 500;
  res.status(status).json({ error: err?.message || 'Terjadi kesalahan server' });
});

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (!process.env.VERCEL && isMain) {
  ensureDbReady()
    .then(() => {
      app.listen(PORT, () => console.log(`SampahKu API jalan di http://localhost:${PORT} (DB: ${dbDialect})`));
    })
    .catch((err) => {
      console.error('Gagal inisialisasi database:', err);
      process.exit(1);
    });
}

export default app;
