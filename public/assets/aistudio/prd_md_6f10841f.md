# Product Requirements Document (PRD)
**Nama Produk:** POS Kelontong Multi-Device (Offline-First)  
**Versi:** 1.1 (MVP Uji Coba Lapangan)  
**Status:** Siap Pengembangan  

---

## 1. Ringkasan Eksekutif & Latar Belakang
Toko kelontong modern memiliki ribuan jenis barang (*SKU*) dengan variasi satuan jual (eceran/pcs, renceng, pak, dus) dan frekuensi transaksi tinggi. Aplikasi kasir berbasis web konvensional sering gagal di lapangan karena ketergantungan penuh pada koneksi internet dan lambatnya pencarian ribuan item ke server.

Aplikasi ini dirancang sebagai **Progressive Web App (PWA) lintas perangkat** dengan arsitektur **Selective Offline-First**: operasional kasir dan pencarian ribuan barang berjalan 100% lokal di perangkat (<50ms) tanpa internet, sementara sinkronisasi stok pusat, laporan analitik, dan pembayaran digital dilakukan saat koneksi tersedia.

---

## 2. Target Pengguna & Perangkat
* **Kasir (Operasional Harian):** Menggunakan PC Windows spek standar, Tablet Android, atau HP. Membutuhkan antarmuka cepat, minim klik mouse, dan mendukung *barcode scanner* USB/Bluetooth maupun kamera perangkat.
* **Pemilik Toko / Admin:** Menggunakan laptop atau smartphone untuk mendata barang baru di rak, memperbarui harga/stok barang, memantau riwayat transaksi, dan mengunduh cadangan data (*backup*).

---

## 3. Arsitektur & Tech Stack
* **Frontend & PWA:** React + TypeScript + Vite + Tailwind CSS + Lucide Icons
* **Database Lokal (Client):** IndexedDB melalui **Dexie.js** (menyimpan katalog aktif & antrean transaksi offline)
* **Barcode Scanner Support:** USB/Bluetooth HID (*Keyboard Emulation*) + Kamera Perangkat (`html5-qrcode`) untuk mode mobile/tablet
* **Backend & Database Cloud:** **Supabase** (PostgreSQL + Auto REST API + PostgreSQL RPC Functions)
* **Hosting / Deployment:** **Cloudflare Pages** (Tier Gratis, *unlimited static bandwidth*)

---

## 4. Kebutuhan Fungsional (Fitur Utama)

### F1. Layar Kasir Cepat (*Keyboard-First & Barcode-Ready*)
* **Pencarian & Scan Checkout Instan (<50ms):** Pencarian lokal ke IndexedDB berdasarkan nama barang atau pemindaian *barcode* (mode HID *auto-Enter* maupun tombol scan kamera HP/tablet) yang langsung memasukkan satuan barang yang sesuai ke keranjang belanja.
* **Pintasan Keyboard Wajib:**
  * `F2`: Memfokuskan kursor langsung ke kolom scan barcode / cari barang.
  * `F8`: Membuka / memfokuskan panel pembayaran tunai.
  * `Esc`: Menutup modal struk atau dialog aktif.
* **Multi-Satuan Dinamis di Keranjang:** Kasir dapat memilih satuan berbeda (misal: mengubah `Pcs` ke `Dus`) langsung di baris keranjang, dan harga otomatis menyesuaikan.
* **Kalkulator Kembalian Cepat:** Tombol nominal cepat (*Uang Pas*, Rp 10.000, Rp 20.000, Rp 50.000, Rp 100.000) dengan perhitungan kembalian otomatis.
* **Cetak Struk Thermal:** Tampilan struk siap cetak (`@media print`) untuk kertas ukuran 58mm/80mm.

### F2. Manajemen Produk, Input Data via Scan, & Stok Multi-Satuan
* **Stok Satuan Dasar (*Base Unit*):** Setiap produk menyimpan jumlah stok dalam satuan terkecil (contoh: `pcs`, `gram`, `bungkus`).
* **Konversi Multi-Satuan (`product_units`):** Satu produk dapat memiliki banyak satuan dan *barcode* berbeda dengan nilai `conversion_rate` masing-masing (contoh: `Pcs = 1`, `Renceng = 10`, `Dus = 40`).
* **Scan Barcode Langsung saat Input/Edit Barang:**
  * Setiap baris satuan di form Tambah/Edit Produk memiliki kolom input *barcode* yang mendukung tembakan langsung dari *barcode scanner* USB/Bluetooth maupun tombol pindai via kamera HP/tablet.
  * **Pencegahan Auto-Submit Form:** Karakter `Enter` yang dikirim otomatis oleh *barcode scanner* pada kolom input *barcode* tidak boleh langsung men-*submit* form penyimpanan barang, melainkan hanya mengisi nilai *barcode* dan memindahkan fokus ke kolom berikutnya.
  * **Validasi Duplikat Barcode Instan:** Sistem memeriksa ke database lokal saat *barcode* diisi; jika sudah dipakai produk lain, sistem menampilkan peringatan jelas beserta nama produk pemilik *barcode* tersebut.
* **Pemotongan Stok Otomatis:** Penjualan `2 Dus` (`conversion_rate = 40`) otomatis mengurangi stok dasar produk sebesar `80 pcs`.

### F3. Selective Offline & Sinkronisasi Latar Belakang
* **Zona Offline (Lokal):** Pemindaian barang, input/edit barang baru, penambahan keranjang, transaksi tunai (*Cash*), dan pemotongan tampilan stok sementara tetap berjalan normal saat internet mati.
* **Zona Online-Only:** Pembayaran **QRIS Dinamis** otomatis dinonaktifkan (*disabled*) saat perangkat dalam status offline.
* **Antrean Transaksi & Idempotency:** Setiap transaksi offline disimpan ke tabel lokal dengan status `UNSYNCED` dan `idempotency_key` (UUID v4) untuk mencegah pencatatan ganda saat sinkronisasi ulang.
* **Update Stok Atomik:** Saat online kembali, antrean dikirim ke fungsi server `process_offline_transaction` untuk memotong stok PostgreSQL berdasarkan selisih transaksi, bukan menimpa angka stok absolut.
* **Delta Sync Katalog:** Aplikasi hanya menarik data barang yang berubah setelah waktu sinkronisasi terakhir (`updated_at > last_sync`).

### F4. Riwayat Transaksi & Cadangan Data
* Menampilkan daftar transaksi lokal beserta indikator status (`SYNCED` hijau atau `UNSYNCED` kuning).
* Tombol manual **"Sync Sekarang"** dan tombol **"Export CSV/JSON"** untuk cadangan data harian.

---

## 5. Panduan Desain Antarmuka (UI/UX)
* **Tema Warna (High-Contrast Light Mode):**
  * Background Utama: `#F8FAFC` (*Slate 50*)
  * Surface / Kartu: `#FFFFFF` dengan border `#E2E8F0`
  * Aksi Utama / Tombol Bayar: `#059669` (*Emerald 600*)
  * Teks Nominal & Judul: `#0F172A` (*Slate 900*) dengan perataan angka *tabular-nums*
  * Indikator Offline / Antrean Sync: `#D97706` (*Amber 600*) — hindari merah agar kasir tidak panik saat sinyal terputus.
* **Tata Letak Responsif:**
  * **Desktop / Tablet Landscape:** *Split-screen* 65% panel pencarian & katalog kiri, 35% panel keranjang & pembayaran kanan.
  * **Mobile / Tablet Portrait:** Daftar produk penuh dengan *sticky bottom bar* untuk membuka laci keranjang.

---

## 6. Kriteria Keberhasilan Uji Coba (MVP)
1. Aplikasi tetap dapat menyelesaikan transaksi tunai, input barang baru via scan barcode, dan mencetak struk saat Wi-Fi dimatikan sepenuhnya.
2. Pencarian di antara 5.000+ item katalog berjalan instan tanpa *lag* ketikan.
3. Transaksi yang dilakukan secara offline otomatis terkirim ke Supabase dalam waktu <10 detik setelah internet tersambung kembali tanpa duplikasi data.