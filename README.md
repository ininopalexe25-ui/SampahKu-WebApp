# SampahKu — Marketplace Daur Ulang & Rongsokan Transparan

**Proyek Akhir Mata Kuliah Struktur Data**  
Program Studi S1 Pendidikan Teknologi Informasi — Universitas Negeri Surabaya (UNESA)

- **Aplikasi Web Online (Live):** https://sampahku-three.vercel.app/
- **Repository Source Code (GitHub):** https://github.com/ininopalexe25-ui/SampahKu-WebApp
- **Database Online:** Supabase PostgreSQL (Transaction Pooler) + fallback lokal `node:sqlite`

---

## 1. Masalah & Pihak Terdampak

### Permasalahan Nyata
Pengelolaan sampah anorganik dan daur ulang di tingkat rumah tangga perkotaan masih menghadapi empat hambatan utama:
1. **Ketidaktransparanan harga:** warga tidak mengetahui harga beli wajar per kilogram antar pengepul/depo sehingga enggan memilah sampah bernilai ekonomis.
2. **Kesulitan menemukan pengepul terdekat:** tidak adanya peta jarak dan rute yang jelas membuat distribusi sampah tidak efisien dan memicu penumpukan di permukiman.
3. **Pencatatan dan timbangan tidak terverifikasi:** transaksi konvensional kerap tidak memiliki nota berat terverifikasi maupun riwayat pembayaran yang terdokumentasi.
4. **Ketidakadilan antrean layanan:** permintaan penjemputan sampah dan kliring pencairan dana mudah tumpang tindih bila dikelola manual tanpa urutan antrean yang adil.

### Pihak yang Terdampak
- **Warga / Rumah Tangga:** kehilangan potensi nilai ekonomi dari plastik, logam, kertas, elektronik bekas, dan minyak jelantah yang terbuang ke TPA.
- **Mitra Pengepul / Depo Daur Ulang:** kesulitan menjangkau pasokan terpilah secara terjadwal dan mengoptimalkan rute penjemputan.
- **Lingkungan & Masyarakat Kota:** meningkatnya timbulan sampah non-organik dan emisi karbon akibat rendahnya tingkat daur ulang.

---

## 2. Tujuan Proyek

1. Membangun aplikasi web marketplace daur ulang berbasis **multi-user** (Warga, Pengepul, dan Admin) yang mempertemukan rumah tangga dengan depo pengepul terdekat secara transparan.
2. Menerapkan seluruh **struktur data wajib secara nyata dan dapat diuji** dari nol (*from scratch*) pada fitur inti aplikasi: **Stack, Queue, Doubly Linked List, Rekursif, Tree, Graph (Dijkstra/BFS/DFS)**, ditambah **Sorting manual (`mergeSort`/`quickSort`) & Binary Search**, serta koneksi **database multi-user**.
3. Memberikan kontribusi nyata terhadap **SDG 11** dan **SDG 12** melalui pemilahan sampah dari rumah, penentuan rute terpendek menuju depo, dan verifikasi timbangan digital tanpa potongan admin.
4. Menyediakan panel **Lab Struktur Data** khusus Admin beserta pengujian otomatis (`npm test`) untuk mengevaluasi operasi, kompleksitas waktu/ruang (Big-O), serta kelebihan dan keterbatasan tiap struktur data.

---

## 3. Solusi Aplikasi Web & Kontribusi SDGs

**SampahKu** mengadopsi alur intuitif ala aplikasi pesan-antar: warga membandingkan harga beli kiloan secara terbuka antar depo terdekat, memasukkan sampah terpilah ke *keranjang setoran*, memilih metode **Jemput Gratis** atau **Antar Sendiri ke Depo** (otomatis mengikuti batas berat minimal tiap depo), melacak progres penjemputan dan berkoordinasi via chat (termasuk kirim foto patokan), menerima **nota timbang digital**, lalu menerima pencairan saldo ke dompet **SampahPay** (`Rp0` biaya admin) atau tunai.

### Kaitan dengan Tujuan Pembangunan Berkelanjutan (SDGs)
| SDG | Kontribusi Nyata SampahKu |
|---|---|
| **SDG 11 — Kota dan Permukiman Berkelanjutan** | Menyambungkan rumah tangga dengan depo terdekat menggunakan algoritma **Dijkstra** pada **Graph** jalan kota sehingga jarak tempuh penjemputan lebih singkat, hemat bahan bakar, dan mengurangi penumpukan sampah permukiman. |
| **SDG 12 — Konsumsi dan Produksi yang Bertanggung Jawab** | Mengembalikan 5 kelompok komoditas utama (Plastik, Logam, Kertas, Elektronik, Minyak Jelantah) ke rantai daur ulang dengan harga transparan (`Total = Berat Terverifikasi × Harga/kg`), tanpa sistem poin/voucher/gamifikasi semu, serta menampilkan indikator dampak ekologis (`kg` terdaur ulang, estimasi `CO₂e` dicegah, setara pohon, dan penghematan air). |

### Fitur Utama per Peran (Multi-User)
- **Warga (`warga`):**
  - Autentikasi aman (daftar/masuk/lupa sandi 6 digit), ganti tema **Terang** & **Gelap Obsidian-Emerald**.
  - Beranda editorial dengan **Papan Harga Beli Tertinggi Live**, pencarian depo, filter kategori **Tree**, pengurutan **mergeSort** (jarak terdekat, harga tertinggi, rating), dan peta rute terpendek **Dijkstra**.
  - Katalog harga depo, **Keranjang Setoran (Doubly Linked List)** dengan fitur **Urungkan Hapus (Stack)**, manajemen banyak alamat penjemputan, aturan otomatis *Jemput vs Antar Sendiri*, stepper 5 status transaksi (`submitted → accepted → on_the_way → weighing → completed` / `cancelled`), chat koordinasi + kirim foto patokan, struk timbang digital.
  - Dompet **SampahPay**: saldo aktif, filter mutasi tanggal, indikator dampak ekologis, dan simulasi tarik saldo 3 langkah dengan keypad PIN 6 digit teracak.
- **Pengepul / Depo (`collector`):**
  - Dashboard tonase terverifikasi & kas transaksi depo.
  - **Antrean Jemputan FIFO (Queue):** hanya permintaan di posisi `FRONT` yang dapat diproses lebih dulu demi keadilan layanan.
  - Pembaruan status penjemputan, input berat terverifikasi aktual di lokasi, peta rute multi-titik (Graph), serta pengaturan katalog harga dengan **Undo Harga (Stack)**.
- **Admin (`admin`):**
  - Dashboard monitoring GMV kliring, tonase per komoditas, manajemen pengguna, verifikasi mitra depo, ekspor **Log Audit CSV**.
  - **Pusat Kliring Penarikan FIFO (Queue):** persetujuan/penolakan penarikan saldo berurutan dari `FRONT` (penolakan mengembalikan saldo secara atomik).
  - Pengelolaan **Tree Kategori Komoditas** (tambah node & hapus daun secara rekursif).
  - **Lab Struktur Data (khusus Admin):** pengujian visual langsung semua class struktur data, log operasi real-time, simulasi `removeEdge` + Dijkstra, dan tabel evaluasi Big-O.

### Tangkapan Layar Aplikasi

| Halaman Masuk & Daftar (Winter Split) | Beranda Warga — Mode Terang |
|---|---|
| ![Halaman Login SampahKu](docs/screenshots/01-login.png) | ![Beranda Warga Mode Terang](docs/screenshots/02-beranda-terang.png) |

| Beranda Warga — Mode Gelap Obsidian-Emerald | Dashboard Pengepul (Antrean FIFO) |
|---|---|
| ![Beranda Warga Mode Gelap](docs/screenshots/03-beranda-gelap.png) | ![Dashboard Pengepul FIFO](docs/screenshots/04-pengepul-fifo.png) |

| Dashboard Admin (Monitoring & Kliring FIFO) | Lab Struktur Data — Graph Dijkstra |
|---|---|
| ![Dashboard Admin](docs/screenshots/05-admin-kliring.png) | ![Lab Struktur Data Graph Dijkstra](docs/screenshots/07-lab-graph-dijkstra.png) |

---

## 4. Kaitan dengan CPL & CPMK Prodi

| Capaian | Penerapan Konkret di SampahKu |
|---|---|
| **CPL-12** | Menerapkan konsep ilmu komputer dan struktur data ke dalam aplikasi web fungsional yang menyelesaikan masalah pengelolaan sampah kota (SDG 11 & 12). |
| **CPL-9 & CPL-10** | Menggunakan data dummy secara etis tanpa informasi pribadi asli, mengenkripsi kata sandi & PIN dengan `bcrypt`, menyimpan rahasia di `.env`, serta mencantumkan seluruh sumber pustaka pihak ketiga. |
| **CPMK-1** | Evaluasi kompleksitas waktu & ruang (Big-O) setiap struktur data didokumentasikan dan diverifikasi melalui pengujian otomatis (`npm test`). |
| **CPMK-2 & CPMK-3** | Seluruh struktur data wajib diintegrasikan saling bekerja sama (mis. `Tree.bfs` dan `Graph.bfs` memakai `Queue` buatan sendiri; `App` & `server.js` memakai modul yang sama di `backend/src/dataStructures/`). |
| **CPMK-4 & CPMK-10** | Alasan pemilihan, alternatif yang ditolak, serta kelebihan dan keterbatasan setiap struktur data dianalisis pada Bagian 5. |
| **CPMK-9** | Seluruh struktur data diimplementasikan manual dalam JavaScript (ES Modules) dan berjalan langsung pada aplikasi web online. |

---

## 5. Penjelasan Struktur Data & Koneksi Database Multiple User

Seluruh struktur data inti ditulis **dari nol (tanpa alias langsung `Array.prototype.sort`/`shift` atau pustaka struktur data eksternal)** pada direktori [`backend/src/dataStructures/`](backend/src/dataStructures/) (total 7 modul, 287 baris kode bersih) dan digunakan bersama oleh backend REST API serta frontend React.

### 5.1 Ringkasan Implementasi, Operasi, Big-O, dan Alasan Pemilihan

| Struktur Data | File Implementasi | Fitur Nyata di Aplikasi | Operasi Utama yang Dibuat | Kompleksitas Waktu & Ruang | Alasan Pemilihan vs Alternatif & Keterbatasan |
|---|---|---|---|---|---|
| **Stack** *(Node-chain LIFO)* | [`Stack.js`](backend/src/dataStructures/Stack.js) | Undo hapus item keranjang warga; Undo ubah harga katalog pengepul (`price_undo_stack`) | `push`, `pop`, `peek`, `isEmpty`, `size`, `clear`, `toArray`, `tampilkan` | Waktu: **O(1)** semua operasi inti<br>Ruang: **O(n)** | **Alasan:** Riwayat *undo* bersifat *Last-In First-Out* (perubahan terakhir dikembalikan pertama). Rantai node cukup memindah pointer `top` tanpa menggeser indeks.<br>**Keterbatasan:** Hanya dapat mengakses elemen puncak (`top`), tidak cocok untuk pencarian acak. |
| **Queue** *(Head+Tail FIFO)* | [`Queue.js`](backend/src/dataStructures/Queue.js) | Antrean penjemputan pengepul (`GET /api/collector/queue`); Antrean kliring penarikan saldo admin (`GET /api/admin/withdrawals`); Traversal BFS pada Tree & Graph | `enqueue`, `dequeue`, `front`, `back`, `isEmpty`, `size`, `clear`, `toArray`, `tampilkan` | Waktu: **O(1)** `enqueue`/`dequeue`/`front`<br>Ruang: **O(n)** | **Alasan:** Menjamin keadilan layanan (*First-In First-Out*) — hanya elemen `FRONT` yang bisa diproses. Menggunakan `Array.shift()` membutuhkan **O(n)** karena menggeser seluruh elemen.<br>**Keterbatasan:** Tidak mendukung akses langsung ke elemen tengah tanpa menelusuri dari `head`. |
| **Doubly Linked List** *(Node `prev` + `next`)* | [`LinkedList.js`](backend/src/dataStructures/LinkedList.js) | Keranjang setoran warga (tambah, ubah berat, sisip kembali hasil undo di indeks asal, hapus item); Rangkaian pesan chat koordinasi per transaksi | `insertFirst`, `insertLast`, `insertAt`, `deleteFirst`, `deleteLast`, `deleteAt`, `deleteByValue`, `search`, `find`, `update`, `updateByValue`, `getAt`, `traverse`, `reverseArray` | Sisip/hapus di ujung atau relink node: **O(1)**<br>Akses/cari indeks: **O(n)** *(dioptimalkan dari ujung terdekat `head`/`tail`)*<br>Ruang: **O(n)** | **Alasan:** Item keranjang & daftar pesan bersifat dinamis (sering ditambah/dihapus di posisi mana pun). Relink pointer `prev`/`next` tidak perlu menyalin blok memori seperti Array.<br>**Keterbatasan:** Memakai memori lebih besar karena menyimpan 2 pointer per node dan tidak mendukung *random access* O(1). |
| **Tree (n-ary)** | [`Tree.js`](backend/src/dataStructures/Tree.js) | Hierarki 22 komoditas sampah (induk → sub-kategori → daun komoditas); Hierarki wilayah Surabaya; Filter kategori sub-tree; Tambah/hapus kategori Admin | `fromNested`, `insertNode`, `deleteNode`, `searchById`, `searchByName`, `preorder`, `inorder`, `postorder`, `bfs` *(memakai `Queue`)*, `dfs`, `height`, `depthOf`, `findPath`, `countNodes`, `countLeaves`, `countItemsPerBranch`, `toNested` | Traversal & hitung cabang: **O(n)**<br>Pencarian: **O(n)** umum / **O(h)** jalur kedalaman<br>Ruang: **O(n)** + stack rekursi **O(h)** | **Alasan:** Kategori sampah (`Semua Kategori → Plastik → PET → Botol PET Bening`) dan struktur wilayah secara alami berbentuk hierarki induk-anak bertingkat.<br>**Keterbatasan:** Pohon yang sangat tidak seimbang/sangat dalam dapat meningkatkan kedalaman *call stack* saat rekursi. |
| **Rekursif** | [`Recursive.js`](backend/src/dataStructures/Recursive.js), [`Tree.js`](backend/src/dataStructures/Tree.js), [`Graph.js`](backend/src/dataStructures/Graph.js) | Hitung total berat keranjang (`sumWeights`), pencarian kategori (`findRecursive`), breadcrumb hierarki (`breadcrumbRecursive` / `findPath`), agregasi jumlah item per cabang (`countPerBranchRecursive`), flatten menu bertingkat (`flattenRecursive`), tinggi pohon (`height`), dan DFS Graph | **Base case** eksplisit (`items.length === 0`, `!node`, `node.isLeaf()`, `visited.has(id)`) dan **Recursive case** memanggil fungsi yang sama pada sub-masalah/anak node | Waktu: **O(n)** per kunjungan node<br>Ruang: **O(h)** atau **O(V)** untuk *call stack* | **Alasan:** Penelusuran struktur bertingkat (Tree & DFS Graph) jauh lebih ringkas, jelas, dan alami ditulis secara rekursif daripada mengelola stack manual.<br>**Keterbatasan:** Berisiko *stack overflow* bila kedalaman rekursi ribuan tingkat; aman untuk hierarki kategori/graf kota. |
| **Graph Berbobot** *(Adjacency List + Dijkstra)* | [`Graph.js`](backend/src/dataStructures/Graph.js) | Peta lokasi rumah warga, simpang jalan, dan 4 depo Surabaya; Perhitungan jarak depo terdekat (`nearest`); Visualisasi rute terpendek SVG (`shortestPath` Dijkstra); Simulasi `removeEdge`, BFS, DFS di Lab | `addNode`, `addEdge`, `removeEdge`, `removeNode`, `neighbors`, `edges`, `bfs` *(memakai `Queue`)*, `dfs` *(rekursif)*, `dijkstra`, `shortestPath`, `nearest` | BFS/DFS: **O(V + E)**<br>Dijkstra: **O(V²)** *(tanpa binary heap)*<br>Ruang: **O(V + E)** | **Alasan:** Jaringan jalan kota bersifat *sparse* (jarang), sehingga *Adjacency List* jauh lebih hemat memori dibandingkan *Adjacency Matrix* O(V²). Algoritma Dijkstra menjamin jalur jarak total terpendek.<br>**Keterbatasan:** Dijkstra tidak mendukung bobot negatif; versi O(V²) optimal untuk skala kota/tugas akhir (untuk jutaan simpul perlu Min-Heap O((V+E) log V)). |
| **Sorting Manual + Binary Search** *(Nilai Plus)* | [`Sorting.js`](backend/src/dataStructures/Sorting.js) | Pengurutan daftar depo di Beranda menurut jarak, harga tertinggi, atau rating (`mergeSort` di `GET /api/collectors`); Uji `quickSort` & pencarian cepat nama komoditas terurut (`binarySearch` di `/api/categories/:id/binary-search`) | `mergeSort`, `quickSort`, `binarySearch` | `mergeSort`: **O(n log n)** stabil, ruang **O(n)**<br>`quickSort`: rata-rata **O(n log n)**, terburuk **O(n²)**<br>`binarySearch`: **O(log n)** | **Alasan:** `mergeSort` stabil dan konsisten O(n log n) untuk daftar depo; `binarySearch` memangkas pencarian dari O(n) menjadi O(log n).<br>**Keterbatasan:** `binarySearch` mensyaratkan data sudah terurut terlebih dahulu. |

### 5.2 Koneksi Database Multiple User (`backend/src/db.js`)
Aplikasi menggunakan arsitektur **dual-mode database** dengan 14 tabel relasional (`users`, `collector_profiles`, `commodities`, `collector_prices`, `regions`, `graph_nodes`, `graph_edges`, `transactions`, `transaction_items`, `chat_messages`, `wallet_mutations`, `price_undo_stack`, `activity_logs`, `addresses`):
- **Mode Online / Produksi (Supabase PostgreSQL):** aktif otomatis saat variabel lingkungan `DATABASE_URL` diisi (terhubung via driver `pg` ke Supabase Transaction Pooler port `6543` + SSL + proteksi RLS pada seluruh tabel).
- **Mode Lokal (SQLite bawaan Node.js `node:sqlite`):** aktif otomatis saat `DATABASE_URL` kosong, membuat dan mengisi data demo otomatis di `backend/data/sampahku.db` tanpa perlu instalasi server database tambahan.
- **Keamanan Multi-User:** mendukung banyak pengguna simultan lintas peran (`warga`, `collector`, `admin`), autentikasi stateless **JWT** (`jsonwebtoken`), hashing kata sandi & PIN memakai **bcrypt** (`bcryptjs`), isolasi hak akses berbasis peran (*Role-Based Access Control* di middleware `auth` & `requireRole`), serta transaksi atomik (`BEGIN … COMMIT` / `ROLLBACK`) untuk setiap mutasi saldo dompet SampahPay.

---

## 6. Cara Menjalankan Aplikasi

### Opsi A — Akses Langsung Online (Direkomendasikan untuk Pengujian Cepat)
Buka langsung di browser tanpa instalasi:
> **https://sampahku-three.vercel.app/**

### Opsi B — Menjalankan di Komputer Lokal (SQLite Otomatis)
**Prasyarat:** Node.js **v22 atau v24+** (`node -v`).

```bash
# 1. Clone repository dari GitHub
git clone https://github.com/ininopalexe25-ui/SampahKu-WebApp.git
cd SampahKu-WebApp

# 2. Install dependensi backend & frontend
npm install
npm --prefix frontend install

# 3. Jalankan backend (port 4000) + frontend Vite (port 5173) sekaligus
npm run dev
```
Buka **http://localhost:5173** di browser. Database lokal SQLite (`backend/data/sampahku.db`) dibuat dan di-seed otomatis pada saat pertama kali dijalankan.

### Opsi C — Menjalankan dengan Database Supabase PostgreSQL
1. Salin `.env.example` menjadi `.env`, lalu isi `DATABASE_URL` (PostgreSQL Transaction Pooler Supabase) dan `JWT_SECRET`.
2. Jalankan migrasi & seed awal:
   ```bash
   npm run db:seed
   ```
3. Jalankan aplikasi dengan `npm run dev` atau build produksi `npm run build && npm start`.
4. Skema SQL referensi tersedia di [`database/supabase-schema.sql`](database/supabase-schema.sql) (PostgreSQL) dan [`database/schema.sql`](database/schema.sql) + [`database/seed.sql`](database/seed.sql) (MySQL/XAMPP).

### Daftar Akun Demo (Semua Kata Sandi: `demo1234`)

| Role | Email | Kata Sandi | Keterangan |
|---|---|---|---|
| **Warga** | `warga@demo.id` | `demo1234` | Saldo awal Rp75.000, PIN SampahPay: `123456` |
| **Pengepul 1** | `collector1@demo.id` | `demo1234` | Pengepul Berkah Plastik (min. jemput 5 kg) |
| **Pengepul 2** | `collector2@demo.id` | `demo1234` | Pengepul Logam Jaya (min. jemput 3 kg) |
| **Pengepul 3** | `collector3@demo.id` | `demo1234` | Depo Kertas Makmur (min. jemput 10 kg) |
| **Pengepul 4** | `collector4@demo.id` | `demo1234` | Depo Jelantah Bu Rina (min. jemput 2 kg) |
| **Admin** | `admin@demo.id` | `demo1234` | Monitoring GMV, Kliring FIFO, Tree Kategori, & Lab Struktur Data |

---

## 7. Bukti Pengujian Program

### 7.1 Pengujian Otomatis (`npm test`)
Pengujian mencakup **unit test seluruh struktur data** (`tests/dataStructures/structures.test.js`) dan **integration test API end-to-end** (`tests/backend/api.test.js`, termasuk autentikasi multi-user, transaksi, penimbangan → saldo SampahPay, unggah foto chat >100 KB, undo harga Stack, dan kliring penarikan FIFO).

```bash
npm test
```

Hasil eksekusi aktual:
```text
✔ toPgSql mengonversi placeholder ? ke $1..$n tanpa menyentuh string literal
✔ Health, kategori Tree, dan daftar pengepul (Dijkstra + mergeSort)
✔ Alur lengkap: login, transaksi, timbang -> saldo masuk, chat foto >100KB, undo harga Stack, withdraw & kliring FIFO
✔ Stack: LIFO push/pop/peek/isEmpty/size
✔ Queue: FIFO enqueue/dequeue/front
✔ LinkedList: insertFirst/Last/At, deleteAt/ByValue, search, update, traverse
✔ Tree: preorder/inorder/BFS, height, count, findPath, countItemsPerBranch, delete
✔ Graph: Dijkstra jalur terpendek mengalahkan edge langsung mahal
✔ Graph: BFS & DFS rekursif mengunjungi semua node
✔ Sorting: mergeSort & quickSort urut, binarySearch menemukan & menolak
✔ RecursiveUtils: sumWeights, breadcrumb, countPerBranch (rekursif)
✔ Skenario bisnis: total = berat terverifikasi x harga (bukan estimasi)
ℹ tests 12 | pass 12 | fail 0
```

### 7.2 Verifikasi Build Produksi & Antarmuka
- `npm run build` selesai sukses menghasilkan bundel produksi Vite tanpa galat.
- Verifikasi langsung pada browser Chromium (mode Terang & Gelap, peran Warga, Pengepul, Admin, dan Lab Struktur Data): **0 error console**, **0 horizontal overflow**, seluruh rute & interaksi berjalan normal.
- Verifikasi endpoint produksi `GET https://sampahku-three.vercel.app/api/health` → `{"ok":true,"app":"SampahKu","db":"postgresql (supabase)"}`.
- Daftar lengkap 23 skenario uji fungsional manual tersedia di [`docs/02-pengujian-manual.md`](docs/02-pengujian-manual.md).

---

## 8. Struktur Folder Repository

```text
SampahKu-WebApp/
├── api/                         # Entrypoint Vercel Serverless (Express -> /api/*)
├── backend/src/
│   ├── dataStructures/          # Implementasi manual: Stack, Queue, LinkedList, Tree, Graph, Sorting, Recursive
│   ├── db.js                    # Dual-mode DB adapter (Supabase PostgreSQL & lokal SQLite) + seed
│   ├── seed-cli.js              # CLI migrasi & seed database Supabase
│   └── server.js                # REST API Express (JWT, bcrypt, multi-user, FIFO, Stack undo, Dijkstra)
├── database/                    # Skema SQL (supabase-schema.sql & MySQL schema.sql + seed.sql)
├── docs/                        # Dokumentasi teknis, pengujian manual, naskah demo, usability, deploy, screenshots
├── frontend/
│   ├── public/                  # Logo vektor custom SampahKu (logo.svg, favicon, app icon)
│   └── src/
│       ├── components/          # AuthScreen.jsx (Winter Split) & AmbientBackground.jsx (60fps Canvas 2D)
│       ├── App.jsx              # SPA React: Warga, Pengepul, Admin, dan Lab Struktur Data
│       └── styles.css           # Design system Dual-Theme (Light Ivory & Dark Obsidian-Emerald)
├── tests/                       # Automated tests (dataStructures & backend API)
├── vercel.json                  # Konfigurasi deployment fullstack Vercel
└── README.md                    # Dokumentasi utama proyek (GitHub)
```

### Dokumen Pendukung di Folder `docs/`
- [`docs/01-arsitektur-erd.md`](docs/01-arsitektur-erd.md) — Arsitektur sistem, ERD 14 tabel, dan pemetaan fitur ke struktur data
- [`docs/02-pengujian-manual.md`](docs/02-pengujian-manual.md) — Tabel 23 skenario pengujian fungsional manual
- [`docs/03-naskah-demo-video.md`](docs/03-naskah-demo-video.md) — Naskah presentasi / demo video
- [`docs/04-usability.md`](docs/04-usability.md) — Catatan usability antarmuka dan evaluasi UX
- [`docs/05-panduan-deploy-supabase-github-vercel.md`](docs/05-panduan-deploy-supabase-github-vercel.md) — Panduan deployment Supabase, GitHub, dan Vercel

---

## 9. Etika, Privasi Data, & Credits

### Etika & Privasi
- Seluruh akun, alamat, harga, dan mutasi transaksi merupakan **data dummy/simulasi** yang aman dan tidak mengandung data pribadi maupun rekening perbankan nyata.
- Kata sandi dan PIN pengguna di-hash satu arah dengan `bcryptjs`, sesi menggunakan token `JWT`, dan kredensial database dipisahkan melalui `.env` (dikecualikan oleh `.gitignore`).

### Credits & Pustaka Pihak Ketiga
Seluruh logika aplikasi, implementasi modul struktur data (`backend/src/dataStructures/`), logo vektor, dan sistem desain antarmuka ditulis asli untuk proyek ini. Pustaka sumber terbuka yang digunakan:
- **Backend:** `express` (MIT), `pg` (MIT), `bcryptjs` (MIT), `jsonwebtoken` (MIT), `cors` (MIT), `node:sqlite` (bawaan Node.js).
- **Frontend:** `react` & `react-dom` (MIT), `vite` & `@vitejs/plugin-react` (MIT), `lucide-react` (ISC), `framer-motion` (MIT), `react-snowfall` (MIT).
- **Tipografi:** *Fraunces* & *Plus Jakarta Sans* melalui Google Fonts (SIL Open Font License).
- **Infrastruktur Deployment:** Supabase (PostgreSQL), GitHub (Version Control), dan Vercel (Web Hosting & Serverless Functions).
