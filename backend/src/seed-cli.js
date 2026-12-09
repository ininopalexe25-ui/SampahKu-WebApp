// Jalankan: npm run db:seed
// Menguji koneksi database (Supabase PostgreSQL jika DATABASE_URL diisi, atau SQLite lokal)
// sekaligus memastikan seluruh tabel & data demo sudah terisi.
import { ensureDbReady, queryOne, dbDialect, closeDb } from './db.js';

try {
  await ensureDbReady();
  const users = (await queryOne('SELECT COUNT(*) AS c FROM users')).c;
  const depots = (await queryOne('SELECT COUNT(*) AS c FROM collector_profiles')).c;
  const commodities = (await queryOne('SELECT COUNT(*) AS c FROM commodities')).c;
  const nodes = (await queryOne('SELECT COUNT(*) AS c FROM graph_nodes')).c;
  const trx = (await queryOne('SELECT COUNT(*) AS c FROM transactions')).c;
  console.log(`Database siap (${dbDialect})!`);
  console.log(`- users: ${users}, depots: ${depots}, commodities: ${commodities}, graph_nodes: ${nodes}, transactions: ${trx}`);
} catch (err) {
  console.error('Gagal terhubung / seed database:', err.message);
  process.exitCode = 1;
} finally {
  await closeDb();
}
