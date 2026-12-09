# Panduan Online: Supabase → GitHub → Vercel (+ Ubah Nama Link)

Semua kode backend (dual-mode PostgreSQL Supabase + SQLite lokal), skema SQL Supabase, dan konfigurasi Vercel sudah disiapkan di proyek ini. Ikuti 3 tahap di bawah untuk mempublikasikan aplikasi ke internet.

---

## Tahap 1 — Membuat Database di Supabase

1. Buka **https://supabase.com** lalu login (paling praktis pakai akun **GitHub**).
2. Klik **New project**:
   - **Project name:** `sampahku-db` *(bebas)*
   - **Database Password:** buat password kuat (pakai huruf + angka saja, **catat baik-baik**)
   - **Region:** pilih **Southeast Asia (Singapore)**
   - Klik **Create new project** dan tunggu ±1–2 menit.
3. Buat tabel di **SQL Editor**:
   - Di sidebar kiri Supabase, klik **SQL Editor** → **New query**.
   - Salin seluruh isi file `database/supabase-schema.sql`, tempel ke SQL Editor, lalu klik **Run**.
   - Cek di menu **Table Editor** → 14 tabel SampahKu akan langsung muncul.
4. Ambil **Connection String**:
   - Klik tombol **Connect** di bagian atas dashboard Supabase.
   - Pilih tab **Connection String** → pilih **Method: Transaction pooler** (port `6543`, mendukung IPv4 & Vercel).
   - Salin URI-nya (contoh: `postgresql://postgres.xxxx:[YOUR-PASSWORD]@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres`) dan ganti `[YOUR-PASSWORD]` dengan password database yang kamu buat tadi.
5. *(Opsional tapi disarankan)* Uji dari laptop sebelum deploy:
   - Salin `.env.example` menjadi `.env`, isi `DATABASE_URL=...` dan `JWT_SECRET=...`.
   - Jalankan di terminal:
     ```bash
     npm run db:seed
     ```
   - Jika berhasil, terminal akan menampilkan `Database siap (postgres)!` dan data demo (warga, 4 depo, admin, kategori, graf) langsung terisi ke Supabase.

---

## Tahap 2 — Upload Proyek ke GitHub

1. Buka **https://github.com/new**, buat repository baru (misal nama: `SampahKu-WebApp`), pilih **Public** atau **Private**, **JANGAN** centang *Add a README / .gitignore* (karena sudah ada di proyek ini), lalu klik **Create repository**.
2. Jalankan perintah berikut di terminal (dari folder proyek):
   ```bash
   # Isi nama & email akun GitHub kamu (sekali saja)
   git config user.name "Nama Kamu"
   git config user.email "email-github-kamu@example.com"

   # Simpan commit pertama (.env & node_modules otomatis diabaikan .gitignore)
   git add .
   git commit -m "Initial commit: SampahKu fullstack + Supabase & Vercel ready"

   # Sambungkan ke repository GitHub kamu (ganti USERNAME & NAMA-REPO)
   git remote add origin https://github.com/USERNAME/SampahKu-WebApp.git
   git push -u origin main
   ```

---

## Tahap 3 — Deploy ke Vercel & Mengubah Nama Link

1. Buka **https://vercel.com** → login dengan akun **GitHub**.
2. Klik **Add New... → Project**, lalu klik **Import** pada repository `SampahKu-WebApp`.
3. Di halaman konfigurasi:
   - **Project Name:** kamu bisa langsung tulis nama link yang diinginkan di sini (misal `sampahku` → link jadi `https://sampahku.vercel.app`, selama belum dipakai orang lain).
   - **Framework Preset:** biarkan **Other** (aturan build sudah otomatis dibaca dari `vercel.json`).
   - Buka bagian **Environment Variables**, tambahkan 2 variabel ini:
     - `DATABASE_URL` = *(connection string Transaction Pooler Supabase dari Tahap 1)*
     - `JWT_SECRET` = *(teks rahasia acak panjang, minimal 32 karakter)*
4. Klik **Deploy** dan tunggu ±1–2 menit.
   - Saat web pertama kali dibuka, backend otomatis memastikan data demo sudah terisi di Supabase (jika belum dijalankan `npm run db:seed`).
5. **Cara Mengubah Nama Link di Vercel (kapan saja setelah deploy):**
   - Buka project kamu di Dashboard Vercel → masuk tab **Settings** → pilih menu **Domains**.
   - **Untuk ganti nama link gratis (`*.vercel.app`):** klik **Edit** di sebelah domain `xxx.vercel.app` → ketik nama baru yang kamu mau (contoh: `sampahku-unesa.vercel.app`) → klik **Save**.
   - **Untuk pakai domain sendiri (`.com` / `.id` / `.my.id`):** klik **Add Domain**, ketik domain milikmu, lalu ikuti petunjuk pengaturan DNS (A record / CNAME) dari Vercel.
