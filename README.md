# ♻️ SampahKu — Marketplace Rongsokan ala Aplikasi Pesan-Antar

**Proyek Akhir Struktur Data — S1 Pendidikan Teknologi Informasi, Universitas Negeri Surabaya**

Warga membuka beranda seperti aplikasi food-delivery, melihat pengepul terdekat beserta harga/kg-nya,
memasukkan sampah daur ulang ke *keranjang setoran*, checkout, melacak penjemputan, chat dengan depo,
lalu menerima uang ke dompet **SampahPay**. Bedanya dengan aplikasi makanan: yang “dipesan” adalah
rongsokan, dan “restorannya” adalah depo/pengepul.

## Masalah & Solusi
Sampah daur ulang rumah tangga banyak terbuang karena warga tidak tahu harga wajar, tidak tahu
pengepul terdekat, dan transaksi tidak transparan (berat & harga tidak tercatat).
SampahKu menjawabnya dengan: daftar harga per depo yang terbuka, jarak & rute terpendek ke depo,
estimasi otomatis, chat koordinasi, bukti timbang digital, dan dompet yang tercatat mutasinya.

## Kontribusi SDG
- **SDG 11 — Kota & Permukiman Berkelanjutan:** sampah rumah tangga tersalurkan ke depo terdekat
  (rute terpendek mengurangi perjalanan & sampah tidak menumpuk di permukiman).
- **SDG 12 — Konsumsi & Produksi Bertanggung Jawab:** plastik, logam, kertas, elektronik, dan
  minyak jelantah kembali ke rantai daur ulang; harga per kg yang transparan mendorong pemilahan
  sejak dari rumah. Aturan aplikasi bersifat murni marketplace — tanpa poin/gamifikasi/voucher.

## Fitur
- **Warga:** login/daftar, beranda (search, chips kategori, kartu pengepul terdekat, urut jarak/harga/
  rating), detail depo & harga, keranjang setoran dengan undo, aturan Jemput vs Antar Sendiri ke Depo per
  batas minimal tiap depo, checkout, stepper status, chat quick-reply, struk timbang digital,
  dompet SampahPay + tarik saldo simulasi (PIN 6 digit) + filter mutasi, peta & rute Dijkstra.
- **Pengepul:** dashboard tonase/pendapatan, **antrean jemputan FIFO**, atur harga (dengan undo) &
  batas minimal jemput, input berat terverifikasi, rute multi-titik (Graph).
- **Admin:** GMV & tonase per komoditas, kelola user, verifikasi depo, **antrean kliring penarikan FIFO**,
  log audit, kelola Tree kategori.
- **Lab Struktur Data (khusus Admin):** panel interaktif semua struktur data + log operasi + tabel Big-O & alasan pemilihan. Warga & pengepul tidak melihat menu Lab.

**Aturan bisnis:** `Total = Berat Terverifikasi × Harga/kg` · status
`submitted → accepted → on_the_way → weighing → completed` (atau `cancelled`) ·
pembayaran `cash`/`sampahpay` · penarikan bank hanya simulasi.

## Cara Menjalankan
Prasyarat: **Node.js ≥ 22** (repo ini memakai `node:sqlite` bawaan, tanpa install MySQL/driver native).

```bash
# di root proyek
npm install
npm --prefix frontend install

# setelah install, cukup SATU perintah ini (backend + frontend sekaligus):
npm run dev
# Buka http://localhost:5173  — berhenti dengan Ctrl+C
# Alternatif manual dua terminal: npm run dev:backend  /  npm run dev:frontend
```
Buka **http://localhost:5173**. Database SQLite dibuat & di-seed otomatis pada run pertama
(`backend/data/sampahku.db`). Hapus file itu untuk mengembalikan data demo.

### Akun demo (semua password: `demo1234`)
| Role | Email | Catatan |
|---|---|---|
| Warga | `warga@demo.id` | PIN SampahPay `123456`, saldo awal Rp75.000 |
| Pengepul | `collector1@demo.id` … `collector4@demo.id` | 4 depo berbeda, batas jemput 5/3/10/2 kg |
| Admin | `admin@demo.id` | dashboard, kliring, log audit |

### Tes
```bash
npm test        # unit test struktur data (node --test)
```

## Struktur Data — Penjelasan (inti penilaian)
Semua diimplementasikan **dari nol** di `backend/src/dataStructures/` (bukan alias Array/Map bawaan),
dipakai fitur nyata, dan diimpor juga oleh frontend untuk halaman Lab.

| Struktur | Dipakai di | Operasi utama | Kompleksitas | Alasan & batasan |
|---|---|---|---|---|
| **Stack** (node chain) | Undo hapus keranjang; undo ubah harga | push, pop, peek, isEmpty, size | O(1) | Undo memang LIFO. Batasan: hanya akses puncak. |
| **Queue** (head+tail) | Antrean jemputan; kliring penarikan (hanya FRONT yang diproses) | enqueue, dequeue, front, isEmpty, size | O(1) | FIFO = adil. Array `shift()` O(n) karena menggeser elemen. |
| **Linked List** (doubly) | Item keranjang; pesan chat | insertFirst/Last/At, deleteAt/ByValue, search, update, traverse | sisip/hapus tengah O(1), akses indeks O(n) | Keranjang sering berubah di tengah. Lebih boros memori & tak bisa akses acak. |
| **Tree** (n-ary) + **Rekursif** | Kategori & wilayah, breadcrumb, menu bertingkat, hitung item per cabang | insert/delete/search, preorder/inorder/postorder/BFS/DFS, height, depth, `findPath` | traversal O(n), search O(h) | Hierarki induk-anak alami. Rekursif mudah dibaca; pohon sangat dalam berisiko stack overflow. |
| **Graph** (adjacency list) | Depo terdekat, rute jemput, peta SVG | addNode/Edge, removeEdge, BFS, DFS (rekursif), Dijkstra `shortestPath`/`nearest` | BFS/DFS O(V+E), Dijkstra O(V²) | Graf jalan = *sparse*, adjacency list hemat dari matriks V². Dijkstra O(V²) tanpa heap cukup untuk skala kota tugas ini. |
| **Sorting + BinarySearch** (plus) | Urut depo jarak/harga/rating; cari nama kategori | mergeSort, quickSort, binarySearch | O(n log n) / O(log n) | Ditulis sendiri agar bisa diuji; binary search hanya valid pada data terurut. |

Basis case vs recursive case ditulis eksplisit di `Tree.js`, `Recursive.js`, dan DFS pada `Graph.js`.

## Database & Deploy Online (Supabase + GitHub + Vercel)
- **Lokal (default):** memakai SQLite bawaan (`backend/data/sampahku.db`) jika `DATABASE_URL` belum diisi.
- **Online (Supabase PostgreSQL):** isi `DATABASE_URL` (Transaction Pooler) di `.env` atau Environment Variables Vercel; backend otomatis beralih ke PostgreSQL (`backend/src/db.js`). Skema SQL Supabase tersedia di [`database/supabase-schema.sql`](database/supabase-schema.sql), dan seed/uji koneksi bisa dijalankan dengan `npm run db:seed`.
- **MySQL referensi:** skema lengkap tetap tersedia di [`database/schema.sql`](database/schema.sql) + [`database/seed.sql`](database/seed.sql) untuk laporan/impor XAMPP.
- **Vercel Serverless:** konfigurasi fullstack ada di `vercel.json` dan `api/index.js`.

## Dokumentasi
- [`docs/01-arsitektur-erd.md`](docs/01-arsitektur-erd.md) — arsitektur, ERD, pemetaan fitur→struktur data
- [`docs/02-pengujian-manual.md`](docs/02-pengujian-manual.md) — tabel skenario pengujian
- [`docs/03-naskah-demo-video.md`](docs/03-naskah-demo-video.md) — naskah video demo
- [`docs/04-usability.md`](docs/04-usability.md) — catatan usability per layar & rencana uji 5 skenario
- [`docs/05-panduan-deploy-supabase-github-vercel.md`](docs/05-panduan-deploy-supabase-github-vercel.md) — panduan lengkap Supabase → GitHub → Vercel & ganti nama link

## Desain UI/UX — "Quiet Luxury: Emerald & Champagne" (responsif desktop + mobile)
Design tokens di `frontend/src/styles.css`: emerald gelap `#0B3D2E`/`#062A20` untuk header/hero/
kartu saldo, hijau merek `#15803D` sebagai jangkar aksi, champagne `#C9A961` hemat sebagai garis/
sorotan Lab, kanvas ivory `#FAF8F3`, border `#E7E2D6`. Judul & angka penting memakai serif
**Fraunces**, isi memakai Plus Jakarta Sans, angka rupiah tabular. Radius kartu 16px, tombol 12px,
target sentuh ≥48px, fokus keyboard terlihat, `prefers-reduced-motion` dihormati, loading skeleton.
Layout: **desktop ≥761px** semua view melebar (maks. 1280px; beranda, detail, keranjang, status,
dompet, pengepul, admin, Lab) dengan grid multi-kolom; **mobile ≤760px** satu kolom maks. 600px
dengan bottom-nav + FAB “Jual Sampah”. Tarik saldo 3 langkah berkepad PIN acak; hapus item
memakai toast Undo (Stack). Detail: [`docs/04-usability.md`](docs/04-usability.md).

## Etika & Keamanan
Hanya data dummy; password & PIN di-hash bcrypt; JWT untuk sesi; rahasia lewat `.env`
(lihat `.env.example`); tidak ada kredensial bank sungguhan (penarikan = simulasi).

## Credits
Kode struktur data & aplikasi ditulis asli untuk proyek ini. Pustaka pihak ketiga (MIT):
Express, cors, jsonwebtoken, bcryptjs, React, Vite (`@vitejs/plugin-react`).
Font *Plus Jakarta Sans* & *Fraunces* dari Google Fonts (lisensi terbuka). Tidak ada template UI yang disalin.
