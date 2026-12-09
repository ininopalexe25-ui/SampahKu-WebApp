# Pengujian Manual — SampahKu

Jalankan: backend (`npm run dev:backend`) + frontend (`npm run dev:frontend`), buka http://localhost:5173.
Unit test otomatis: `npm test`.

| # | Skenario | Input | Output yang diharapkan | Hasil (isi saat demo) |
|---|---|---|---|---|
| 1 | Login warga demo | warga@demo.id / demo1234 | Masuk beranda, saldo Rp75.000 | ☐ |
| 2 | Login salah password | password sembarang | Error “Email atau password salah”, tetap di login | ☐ |
| 3 | Daftar warga baru | nama/email/password/PIN 123456 | Akun dibuat, langsung masuk sebagai warga | ☐ |
| 4 | Filter kategori Plastik | chip 🧴 Plastik | Hanya depo yang menjual komoditas sub-tree Plastik | ☐ |
| 5 | Urutkan harga tertinggi | sort = Harga tertinggi | Kartu depo terurut harga/kg tertinggi (mergeSort) | ☐ |
| 6 | Lihat rute terdekat | buka Beranda | Garis hijau = Dijkstra Rumah → depo terdekat | ☐ |
| 7 | Tambah keranjang | di detail depo: isi 2 kg Botol PET Bening → +Keranjang | Sticky bar muncul, estimasi = 2×4500 | ☐ |
| 8 | Hapus + Undo keranjang | Hapus item, lalu Undo | Item kembali di posisi semula (Stack pop) | ☐ |
| 9 | Di bawah batas jemput | total < min_pickup depo | Checkout tertulis Antar Sendiri ke Depo otomatis | ☐ |
| 10 | Checkout ≥ batas | total ≥ min_pickup | Metode Jemput, transaksi TRX-xxxxx `submitted` | ☐ |
| 11 | Chat warga→depo | quick reply “Halo, besok bisa jemput ya?” | Bubble muncul berurutan (Linked List) | ☐ |
| 12 | Pengepul memproses antrean | login collector1, proses item FRONT | Status maju accepted → on_the_way → weighing | ☐ |
| 13 | Item non-front diproses | coba proses item ke-2 di antrean | Tombol tidak tersedia, hanya FRONT aktif | ☐ |
| 14 | Timbang & selesai | weighing: isi 5,5 kg untuk TRX-10001 sejenis | Total = terverifikasi×harga, struk digital tampil | ☐ |
| 15 | Saldo masuk SampahPay | cek Dompet setelah completed (metode sampahpay) | Saldo bertambah sebesar total, mutasi credit tercatat | ☐ |
| 16 | Tarik saldo PIN salah | PIN bukan 123456 | Ditolak “PIN 6 digit salah” | ☐ |
| 17 | Tarik saldo benar | Rp20.000 ke BCA, PIN 123456 | Saldo berkurang, mutasi debit `pending` | ☐ |
| 18 | Admin kliring FIFO | login admin, Setujui item FRONT | Mutasi `completed`; item berikutnya jadi FRONT | ☐ |
| 19 | Admin tolak penarikan | Tolak item FRONT | Saldo warga kembali, mutasi `rejected` | ☐ |
| 20 | Ubah harga + Undo | pengepul ubah harga, simpan, Undo | Harga kembali (Stack pop) | ☐ |
| 21 | Lab: Dijkstra | home → depo2 di Lab | Jalur & jarak terpendek ditampilkan (bukan jalur langsung termahal) | ☐ |
| 22 | Lab: Stack/Queue/List | push/enqueue/insert lalu pop/dequeue/delete | Visual node & log operasi berubah sesuai operasi | ☐ |
| 23 | Batalkan transaksi | warga batalkan saat submitted | Status cancelled, saldo tidak berubah | ☐ |
