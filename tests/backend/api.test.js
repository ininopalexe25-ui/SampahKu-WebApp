import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_URL = '';
process.env.DB_PATH = ':memory:';
process.env.JWT_SECRET = 'test-secret-sampahku';

let server;
let baseUrl;
let closeDb;
let toPgSql;

async function req(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(baseUrl + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

before(async () => {
  const dbMod = await import('../../backend/src/db.js');
  closeDb = dbMod.closeDb;
  toPgSql = dbMod.toPgSql;
  // Impor melalui api/index.js agar sekaligus menguji entry point Vercel Serverless
  const { default: app } = await import('../../api/index.js');
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

after(async () => {
  if (server) await new Promise((r) => server.close(r));
  if (closeDb) await closeDb();
});

test('toPgSql mengonversi placeholder ? ke $1..$n tanpa menyentuh string literal', () => {
  assert.equal(
    toPgSql("SELECT * FROM users WHERE email=? AND note='apa?' AND id=?"),
    "SELECT * FROM users WHERE email=$1 AND note='apa?' AND id=$2"
  );
});

test('Health, kategori Tree, dan daftar pengepul (Dijkstra + mergeSort)', async () => {
  const health = await req('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.ok, true);

  const tree = await req('/api/categories/tree');
  assert.equal(tree.status, 200);
  assert.ok(tree.data.count > 10);

  const cols = await req('/api/collectors?sort=distance');
  assert.equal(cols.status, 200);
  assert.equal(cols.data.collectors.length, 4);
  assert.ok(cols.data.collectors[0].distance_km <= cols.data.collectors[1].distance_km);
});

test('Alur lengkap: login, transaksi, timbang -> saldo masuk, chat foto >100KB, undo harga Stack, withdraw & kliring FIFO', async () => {
  const wLogin = await req('/api/auth/login', { method: 'POST', body: { email: 'warga@demo.id', password: 'demo1234' } });
  assert.equal(wLogin.status, 200);
  const wToken = wLogin.data.token;

  const cLogin = await req('/api/auth/login', { method: 'POST', body: { email: 'collector1@demo.id', password: 'demo1234' } });
  assert.equal(cLogin.status, 200);
  const cToken = cLogin.data.token;
  const cId = cLogin.data.user.id;

  const aLogin = await req('/api/auth/login', { method: 'POST', body: { email: 'admin@demo.id', password: 'demo1234' } });
  assert.equal(aLogin.status, 200);
  const aToken = aLogin.data.token;

  // Cek harga depo 1 & uji Undo harga persisten (Stack)
  const colDetail = await req(`/api/collectors/${cId}`, { token: cToken });
  const firstPrice = colDetail.data.prices[0];
  const origPrice = firstPrice.price_per_kg;
  const putP = await req('/api/collector/prices', {
    method: 'PUT',
    token: cToken,
    body: { prices: [{ commodity_id: firstPrice.commodity_id, price_per_kg: origPrice + 500 }] },
  });
  assert.equal(putP.status, 200);
  assert.equal(putP.data.undo_size, 1);

  const undoP = await req('/api/collector/prices/undo', { method: 'POST', token: cToken, body: {} });
  assert.equal(undoP.status, 200);
  assert.equal(undoP.data.undo_size, 0);
  const colAfter = await req(`/api/collectors/${cId}`, { token: cToken });
  assert.equal(colAfter.data.prices[0].price_per_kg, origPrice);

  // Buat transaksi di bawah min_pickup (5 kg) -> otomatis antar
  const createTrx = await req('/api/transactions', {
    method: 'POST',
    token: wToken,
    body: {
      collector_id: cId,
      pickup_type: 'jemput',
      payment_method: 'sampahpay',
      items: [{ commodity_id: firstPrice.commodity_id, weight_kg: 2 }],
    },
  });
  assert.equal(createTrx.status, 201);
  assert.equal(createTrx.data.pickup_type, 'antar');
  assert.equal(createTrx.data.forced_dropoff, true);
  const trxId = createTrx.data.id;

  // Chat dengan foto base64 >120KB (memastikan limit 2mb berfungsi)
  const bigImg = 'data:image/jpeg;base64,' + 'A'.repeat(130000);
  const chatRes = await req(`/api/transactions/${trxId}/chat`, {
    method: 'POST',
    token: wToken,
    body: { message: 'Foto patokan', image_data: bigImg },
  });
  assert.equal(chatRes.status, 201);
  assert.equal(chatRes.data.transaction.chat.length, 1);

  // Pengepul lain tidak boleh chat di transaksi orang lain
  const c2Login = await req('/api/auth/login', { method: 'POST', body: { email: 'collector2@demo.id', password: 'demo1234' } });
  const unauthChat = await req(`/api/transactions/${trxId}/chat`, {
    method: 'POST',
    token: c2Login.data.token,
    body: { message: 'Menyusup' },
  });
  assert.equal(unauthChat.status, 403);

  // Majukan status sampai completed -> saldo warga bertambah
  for (const st of ['accepted', 'on_the_way', 'weighing']) {
    const r = await req(`/api/transactions/${trxId}/status`, { method: 'POST', token: cToken, body: { status: st } });
    assert.equal(r.status, 200);
  }
  const doneRes = await req(`/api/transactions/${trxId}/status`, {
    method: 'POST',
    token: cToken,
    body: { status: 'completed', verified_weight: 2.5 },
  });
  assert.equal(doneRes.status, 200);
  const expectedEarned = Math.round(2.5 * origPrice);
  assert.equal(doneRes.data.transaction.total_amount_rp, expectedEarned);

  const walletAfterEarn = await req('/api/wallet', { token: wToken });
  assert.equal(walletAfterEarn.data.balance, 75000 + expectedEarned);

  // Ajukan 2 penarikan & uji kliring FIFO admin
  const wd1 = await req('/api/wallet/withdraw', { method: 'POST', token: wToken, body: { amount: 15000, bank_channel: 'BCA', pin: '123456' } });
  const wd2 = await req('/api/wallet/withdraw', { method: 'POST', token: wToken, body: { amount: 10000, bank_channel: 'GoPay', pin: '123456' } });
  assert.equal(wd1.status, 201);
  assert.equal(wd2.status, 201);

  // Proses wd2 dulu harus ditolak (FIFO!)
  const wrongOrder = await req(`/api/admin/withdrawals/${wd2.data.mutation_id}/process`, { method: 'POST', token: aToken, body: { approve: true } });
  assert.equal(wrongOrder.status, 400);

  // Setujui wd1, tolak wd2 -> dana wd2 kembali ke saldo
  const okWd1 = await req(`/api/admin/withdrawals/${wd1.data.mutation_id}/process`, { method: 'POST', token: aToken, body: { approve: true } });
  assert.equal(okWd1.status, 200);
  const rejWd2 = await req(`/api/admin/withdrawals/${wd2.data.mutation_id}/process`, { method: 'POST', token: aToken, body: { approve: false } });
  assert.equal(rejWd2.status, 200);

  const walletFinal = await req('/api/wallet', { token: wToken });
  assert.equal(walletFinal.data.balance, 75000 + expectedEarned - 15000);

  // Admin stats
  const stats = await req('/api/admin/stats', { token: aToken });
  assert.equal(stats.status, 200);
  assert.ok(stats.data.gmv >= expectedEarned);
});

test('Fallback otomatis ke SQLite saat DATABASE_URL Supabase paused / gagal terhubung', async () => {
  const prevDbUrl = process.env.DATABASE_URL;
  try {
    await closeDb();
    process.env.DATABASE_URL = 'postgresql://postgres.tqlpymbuaemvndcaakxn:pw@127.0.0.1:1/postgres';

    const health = await req('/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.ok, true);
    assert.equal(health.data.fallback, true);

    const login = await req('/api/auth/login', {
      method: 'POST',
      body: { email: 'warga@demo.id', password: 'demo1234' },
    });
    assert.equal(login.status, 200);
    assert.ok(login.data.token);
  } finally {
    process.env.DATABASE_URL = prevDbUrl ?? '';
    await closeDb();
  }
});
