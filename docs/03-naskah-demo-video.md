# Naskah Demo Video (±5–7 menit)

Tujuan: setiap struktur data tampil minimal sekali di layar nyata.

1. **Masalah (30 dtk)** — tampilkan README bagian masalah & SDG. “Warga tidak tahu harga wajar & pengepul terdekat.”
2. **Beranda warga (1 mnt)** — login `warga@demo.id`. Tunjuk search, chip kategori (**Tree**), kartu depo terdekat dengan jarak (**Graph/Dijkstra**, garis hijau di peta), ganti urutan harga/rating (**mergeSort**).
3. **Detail & keranjang (1 mnt)** — buka Depo Berkah Plastik, tambah Botol PET Bening 6 kg. Di keranjang: hapus satu item lalu **Undo (Stack)**, tunjukkan deteksi Jemput vs Antar dari batas minimal (**LinkedList** tampil sebagai rangkaian node di Lab nanti).
4. **Checkout & chat (1 mnt)** — checkout SampahPay, buka detail transaksi: stepper status, kirim quick-reply chat. Jelaskan alur `submitted → … → completed`.
5. **Pengepul (1,5 mnt)** — logout, login `collector1@demo.id`. Dashboard: **Queue** jemputan — proses hanya item FRONT sampai penimbangan, isi berat terverifikasi berbeda dari estimasi, selesaikan. Tunjukkan total & struk berubah ke chat/struk warga. Ubah satu harga lalu **Undo**.
6. **Dompet & admin (1 mnt)** — login warga: saldo bertambah, tarik saldo dengan PIN. Login admin: antrean kliring (**Queue**) — setujui item FRONT, lihat GMV & tonase. Tolak satu penarikan lain untuk menunjukkan refund (opsional).
7. **Lab Struktur Data (1,5 mnt)** — login sebagai **admin** (menu Lab hanya tampil untuk admin), lalu buka Lab: push/pop, enqueue/dequeue, insert/delete linked list, traversal preorder/BFS Tree + breadcrumb ID botol, Dijkstra home→depo2, mergeSort & binarySearch. Tutup dengan tabel Big-O: “kenapa LinkedList untuk keranjang, Queue untuk antrean, Stack untuk undo.”

Tips rekam: zoom 100%, tampilkan log Lab, sebutkan nama class/file setiap struktur saat menunjukkannya.
