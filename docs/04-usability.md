# Desain & Usability — SampahKu (Quiet Luxury Emerald & Champagne, responsif desktop + mobile)

> Catatan: struktur layar mengikuti referensi ZIP (`sampahku_marketplace_ui_ux_design.zip`),
> dengan skin visual **Quiet Luxury** (emerald gelap + champagne + serif Fraunces) sesuai
> penetapan desain terakhir. Elemen poin/voucher/tukar-hadiah pada referensi **tidak**
> diimplementasikan karena bertentangan dengan aturan bisnis SampahKu (marketplace murni).

## Design tokens
Tersedia sebagai CSS variables di `frontend/src/styles.css`. Ringkasan: emerald gelap
`#0B3D2E`/`#062A20` (header, hero, kartu saldo), hijau merek `#15803D` (aksi utama), champagne
`#C9A961`/`#E9DDB8` hemat (garis tipis, chip saldo, sorotan Dijkstra Lab, angka saldo),
kanvas ivory `#FAF8F3`, kartu putih border `#E7E2D6`, teks `#0F172A`/`#64748B`.
Serif **Fraunces** untuk judul besar & saldo, Plus Jakarta Sans untuk isi; rupiah tabular.
Responsif: desktop ≥761px semua view maks. 1280px multi-kolom; mobile ≤760px satu kolom
600px dengan bottom-nav. Lab Graph: kanvas emerald gelap, jalur terpendek champagne.

## Catatan usability per layar
| Layar | Tujuan pengguna | Keputusan desain & alasan |
|---|---|---|
| Beranda | Temukan depo cepat, satu tangan di luar ruangan | Satu search menonjol, chips kategori horizontal yang bisa digeser, kartu hanya 4 info penting (nama, jarak Dijkstra, harga/kg, rating) + badge Jemput; jumlah hasil & chip “Hapus filter” selalu terlihat; skeleton saat memuat |
| Detail Pengepul | Nilai harga & isi berat | Stepper berat −/+ 0,5 kg (target sentuh 48px), estimasi berubah langsung, tombol +Keranjang di zona jempol |
| Keranjang | Periksa & ubah setoran | Berat bisa diubah via stepper; hapus item memakai **toast + Urungkan (Stack)**, bukan dialog; pesan eksplisit bila di bawah batas minimal |
| Checkout & Status | Percaya pada harga | Ringkasan berat×harga tanpa biaya tersembunyi; status dibuat **stepper vertikal** dengan perkiraan waktu tiap tahap |
| Chat | Koordinasi cepat | Quick reply (“Sudah siap di depan”, “Timbangan ready?”), tombol Telepon Depo selalu terlihat, bubble bertanda waktu & role |
| Struk | Transparan | Baris **estimasi** dan **terverifikasi** dipisahkan jelas; yang dibayar = hasil timbang |
| Dompet & Tarik Saldo | Aman & cepat | Kartu saldo premium emerald-champagne; alur 3 langkah (Nominal→Tujuan→PIN); keypad PIN **teracak** + indikator 6 titik; biaya admin ditulis eksplisit **Rp0**; tujuan ter-sensor; bukti berupa nomor mutasi |
| Dashboard Pengepul | Kerjakan yang mendesak dulu | Kartu antrean FRONT disorot champagne; hanya item terdepan yang bisa diproses (FIFO); batas jemput = slider + input angka; harga inline dengan Undo |
| Admin (desktop) | Awasi & setujui massal-mudah | Tabel header sticky, badge risiko penarikan (≥Rp50.000 = Risiko tinggi), GMV/tonase dengan label langsung pada bar |
| Lab Struktur Data | Pahami & uji struktur data | Stack = tumpukan vertikal, Queue = baris masuk→keluar, LinkedList = node⇄panah, Tree = pohon bertingkat, Graph = kanvas gelap dengan jalur Dijkstra champagne; tombol berlabel operasi persis + log + tabel Big-O |

Prinsip umum: target sentuh ≥48px, kontras AA (emas tidak untuk teks kecil di atas putih),
ikon+teks untuk status (bukan warna saja), fokus keyboard terlihat (outline emas),
loading= skeleton, kosong= ajakan aksi, error= pesan perbaikan.

## Copywriting (contoh yang dipakai)
| Konteks | Teks |
|---|---|
| Hero | “Sampah Anda, Bernilai.” |
| Bawah batas jemput | “Berat … kurang dari batas … kg — pilih Antar Sendiri ke Depo, atau tambah sampahnya agar bisa dijemput.” |
| Undo | “‘Botol PET Bening’ dibatalkan dari keranjang. [Urungkan]” |
| Penarikan | “Biaya admin: Rp0” · “Minimal penarikan Rp10.000 ya.” |
| Kosong | “Keranjang masih kosong. … [Cari depo terdekat]” |

## Rencana uji usability sederhana
5 skenario tugas, masing-masing dicatat: **waktu, jumlah klik, berhasil/gagal, kesalahan, skor SUS akhir (0–100)**.
1. “Jual 12 kg kardus ke depo terdekat yang bisa menjemput.”
2. “Tambah Botol PET Bening 6 kg, hapus, lalu urungkan.”
3. “Tarik saldo Rp50.000 dari SampahPay.”
4. “Sebagai pengepul, proses jemputan teratas sampai selesai ditimbang.”
5. “Di Lab, jalankan Dijkstra dari rumah ke Depo Logam Jaya.”

Form catatan (salin per peserta):

| Peserta | Skenario | Waktu (dtk) | Klik | Berhasil? | Catatan/kesalahan |
|---|---|---|---|---|---|
|  | 1–5 |  |  |  |  |
| Skor SUS keseluruhan (kuisioner 10 pernyataan skala 1–5, dihitung per aturan SUS) | | | | /100 | |

Interpretasi ringkas: SUS >68 = di atas rata-rata; <50 = perlu perbaikan serius pada langkah yang paling sering gagal.
