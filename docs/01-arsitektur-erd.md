# Fase 1 — Rencana Arsitektur, ERD, dan Pemetaan Fitur → Struktur Data

> Dokumen ini adalah hasil Fase 1 dari prompt. Karena pengerjaan disetujui langsung full,
> fase 2–5 dikerjakan dalam commit yang sama, tetapi pemetaan di bawah tetap menjadi acuan demo/presentasi.

## Arsitektur
```
Frontend (React+Vite, port 5173 / Vercel SPA) --/api--> Backend (Express, port 4000 / Vercel Serverless)
                                                              |
                          Supabase PostgreSQL (pg, saat DATABASE_URL aktif)
                          atau SQLite lokal (node:sqlite, backend/data/sampahku.db)
Modul struktur data: backend/src/dataStructures/ (dipakai backend & diimpor frontend untuk Lab)
```
- **Arsitektur Dual-Mode Database:** saat `DATABASE_URL` diisi (seperti di produksi Vercel), backend otomatis memakai **Supabase PostgreSQL** (`pg`, 14 tabel + RLS); saat `DATABASE_URL` kosong di lokal, backend otomatis fallback ke **SQLite** bawaan Node.js (`node:sqlite`) tanpa perlu instalasi MySQL lokal. Skema `database/supabase-schema.sql` dan `database/schema.sql` + `seed.sql` (MySQL/XAMPP) tetap disertakan lengkap. Transaksi saldo memakai `BEGIN…COMMIT`.
- Frontend memakai CSS design-system Dual-Theme (*Quiet Luxury: Light Ivory & Dark Obsidian-Emerald*) dengan animasi Framer Motion, Canvas 2D abstrak, Lucide Icons, dan peta SVG buatan sendiri atas Graph.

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
