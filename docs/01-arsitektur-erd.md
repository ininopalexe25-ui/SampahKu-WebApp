# Fase 1 — Rencana Arsitektur, ERD, dan Pemetaan Fitur → Struktur Data

> Dokumen ini adalah hasil Fase 1 dari prompt. Karena pengerjaan disetujui langsung full,
> fase 2–5 dikerjakan dalam commit yang sama, tetapi pemetaan di bawah tetap menjadi acuan demo/presentasi.

## Arsitektur
```
Frontend (React+Vite, port 5173)  --/api proxy-->  Backend (Express, port 4000)
                                                        |
                                              SQLite (node:sqlite, backend/data/sampahku.db)
Modul struktur data: backend/src/dataStructures/ (diimpor juga oleh frontend untuk Lab)
```
- **Keputusan stack yang disederhanakan:** prompt meminta MySQL, tetapi MySQL tidak terpasang di
  lingkungan demo. Dipakai SQLite dengan skema identik; `database/schema.sql` (MySQL) + `seed.sql`
  tetap disertakan untuk laporan/impor XAMPP. Transaksi saldo memakai `BEGIN…COMMIT`.
- Frontend memakai CSS design-system (bukan Tailwind) agar proyek ringan & langsung jalan,
  dengan token warna/radius persis prompt. Peta memakai SVG buatan sendiri atas Graph.

## Struktur folder
```
backend/src/dataStructures/  Stack, Queue, LinkedList, Tree, Graph, Sorting, Recursive
backend/src/db.js            skema SQLite + seed demo
backend/src/server.js        REST API (auth JWT+bcrypt, transaksi, wallet, admin, antrean)
frontend/src/App.jsx         SPA: warga, pengepul, admin, Lab Struktur Data
database/schema.sql, seed.sql
tests/dataStructures/        unit test node:test
docs/                        dokumen ini, pengujian manual, naskah demo
```

## ERD (ringkas)
```
users ──< collector_profiles (user_id PK; node_id → graph)
users ──< collector_prices >── commodities (parent_id = Tree)
users ──< regions tree (parent_id)
graph_nodes ──< graph_edges (from,to,weight)
users ──< transactions (seller, collector; status alur) ──< transaction_items
                                                          ──< chat_messages
users ──< wallet_mutations (trx_id opsional; pending untuk penarikan)
users ──< activity_logs
```

## Pemetaan fitur → struktur data
| Fitur | Struktur | Bukti di aplikasi |
|---|---|---|
| Undo hapus keranjang, undo harga depo | **Stack** | tombol Undo (pop) di Keranjang & Dashboard Pengepul |
| Antrean jemputan, antrean kliring penarikan | **Queue** | hanya item FRONT yang bisa diproses/dequeue |
| Keranjang setoran, chat koordinasi | **Linked List** | item keranjang & bubble chat dirangkai node, bisa sisip/hapus di tengah |
| Menu kategori bertingkat, breadcrumb, hitung per cabang, tinggi pohon | **Tree + Rekursif** | TreeView rekursif, `findPath`, `countItemsPerBranch` |
| Depo terdekat, rute jemput, peta | **Graph + Dijkstra** | kartu jarak & SVG rute terpendek dari Rumah Warga |
| Urut depo (jarak/harga/rating), cari nama kategori | **MergeSort + BinarySearch** | beranda terurut; endpoint `/api/categories/:id/binary-search` |

## Alur status transaksi (di-enforce server)
`submitted → accepted → on_the_way → weighing → completed` (atau `cancelled` dari awal).
Total = Σ berat terverifikasi per item × harga/kg. Di bawah `min_pickup_weight_kg` pengepul,
checkout otomatis menjadi Antar Sendiri ke Depo.
