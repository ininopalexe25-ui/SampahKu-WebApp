// Satu perintah: `npm run dev` menjalankan backend (4000) + frontend Vite (5173) sekaligus.
// Ctrl+C sekali untuk menghentikan keduanya.
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const isWin = process.platform === 'win32';
const npm = isWin ? 'npm.cmd' : 'npm';

const backend = spawn(process.execPath, [join(root, 'backend/src/server.js')], { cwd: root, stdio: 'inherit' });
const frontend = spawn(npm, ['--prefix', join(root, 'frontend'), 'run', 'dev'], { cwd: root, stdio: 'inherit', shell: isWin });

let stopping = false;
function stop(code = 0) {
  if (stopping) return; stopping = true;
  try { backend.kill(); } catch {}
  try { frontend.kill(); } catch {}
  process.exit(code);
}
backend.on('exit', (c) => { if (!stopping) { console.error('\n[backend berhenti] kode', c, '— bila "EADDRINUSE", backend lama masih berjalan di port 4000; tutup terminal lamanya lalu coba lagi.'); stop(c || 0); } });
frontend.on('exit', (c) => { if (!stopping) stop(c || 0); });
process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
console.log('\nSampahKu: frontend http://localhost:5173  •  backend http://localhost:4000\nTekan Ctrl+C untuk berhenti.\n');
