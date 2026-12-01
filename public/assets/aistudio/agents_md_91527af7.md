# AGENTS.md — Panduan Pengembangan & Arsitektur Kode

Dokumen ini berisi aturan arsitektur, konvensi kode, dan batasan teknis wajib bagi setiap AI coding agent atau developer yang memodifikasi repositori aplikasi **POS Kelontong (Offline-First)**.

## 1. Tech Stack & Lingkungan

* **Framework:** React 18+ dengan TypeScript (Strict Mode) & Vite.
* **Styling:** Tailwind CSS + `lucide-react` untuk ikon.
* **Local Database:** `dexie` & `dexie-react-hooks` (IndexedDB wrapper).
* **Camera Scanner (Mobile/Tablet):** `html5-qrcode` (opsional/fallback untuk perangkat tanpa scanner USB).
* **Cloud Backend:** `@supabase/supabase-js` (PostgreSQL + RPC).
* **Deployment:** Cloudflare Pages (Static SPA / PWA).

## 2. Struktur Direktori Wajib

Pertahankan pemisahan tanggung jawab (*separation of concerns*) berikut:

```text
src/
├── db/
│   └── localDb.ts          # Skema Dexie.js, tipe data lokal, dan fungsi auto-seed demo
├── services/
│   ├── supabaseClient.ts   # Inisialisasi client Supabase (aman jika env kosong)
│   └── syncService.ts      # Satu-satunya file yang boleh memanggil API/RPC Supabase
├── hooks/
│   └── useNetworkSync.ts   # Pendeteksi status online/offline & trigger background sync
├── components/
│   ├── CashierView.tsx     # Layar kasir utama (split-screen)
│   ├── CatalogManager.tsx  # CRUD produk multi-satuan & input scan barcode
│   ├── BarcodeScannerModal.tsx # Modal kamera scanner untuk HP/tablet
│   ├── ReceiptModal.tsx    # Tampilan struk cetak thermal 58mm
│   └── TransactionHistory.tsx
└── App.tsx                 # Navigasi tab & header status jaringan
```

## 3. Aturan Bisnis & Arsitektur yang Tidak Boleh Dilanggar

### A. Offline-First Write Path (Dilarang Keras Direct-to-Cloud)

* **JANGAN PERNAH** mengirim transaksi kasir langsung ke Supabase dari komponen UI.
* Semua transaksi checkout **WAJIB** disimpan terlebih dahulu ke tabel Dexie `localDb.transactions` dengan `status: 'UNSYNCED'` dan mengurangi `stock_in_base_unit` di `localDb.catalog` dalam satu transaksi IndexedDB atomik.
* Jika `navigator.onLine === true`, panggil `syncService.pushPendingTransactions()` secara asinkron di latar belakang setelah transaksi lokal selesai.

### B. Aturan Multi-Satuan & Perhitungan Stok

* **JANGAN PERNAH** membuat entri produk terpisah untuk satuan eceran dan grosir (misal: "Indomie Pcs" dan "Indomie Dus" sebagai dua `product_id` berbeda).
* Stok selalu disimpan dalam satuan terkecil (`stock_in_base_unit`).
* Rumus pengurangan stok saat penjualan wajib selalu:  
  `deducted_stock = item.qty * item.conversion_rate`
* Di database lokal (`localDb.catalog`), data `products` dan `product_units` disimpan dalam bentuk *denormalized* per unit jual agar pencarian nama dan pemindaian barcode berjalan instan tanpa proses *join* manual.

### C. Aturan Pemindaian Barcode (Checkout & Input Barang)

* **Mode Checkout (`CashierView.tsx`):** Tangani event `Enter` pada input pencarian utama untuk langsung menambahkan barang ke keranjang jika `barcode` cocok secara eksak dengan salah satu item di `localDb.catalog`, lalu kosongkan kembali kolom pencarian agar siap untuk pemindaian berikutnya.
* **Mode Input/Edit Produk (`CatalogManager.tsx`):**
  * Semua input *barcode* pada form produk **WAJIB** memanggil `e.preventDefault()` saat tombol `Enter` ditekan agar sinyal *auto-Enter* dari *barcode scanner* tidak memicu *submit* form secara prematur.
  * Lakukan pengecekan keunikan *barcode* terhadap `localDb.catalog` sebelum menyimpan; cegah penyimpanan jika *barcode* sudah digunakan oleh unit produk lain dan tampilkan pesan error yang menyebutkan nama produk konflik.
  * Sediakan tombol pemicu kamera scanner di samping kolom *barcode* untuk memudahkan pendataan barang menggunakan HP/tablet.

### D. Idempotency & Sinkronisasi Atomik

* Setiap transaksi baru wajib menghasilkan `idempotency_key: crypto.randomUUID()` di sisi klien.
* Proses *push* transaksi ke server wajib memanggil fungsi PostgreSQL RPC `process_offline_transaction(payload)`. Jangan pernah melakukan query `UPDATE products SET stock = ...` langsung dari sisi klien untuk mencegah *race condition* antar-kasir.

### E. Mode Lokal / Fallback Tanpa Kredensial

* Aplikasi harus tetap berjalan 100% fungsional untuk pengujian UI/UX meskipun `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` belum diatur di `.env`.
* Jika kredensial Supabase tidak ditemukan, `syncService.ts` tidak boleh melempar *unhandled exception*; tampilkan status bahwa aplikasi berjalan dalam **Mode Demo Lokal**.
* Jika `localDb.catalog` kosong saat aplikasi pertama kali dijalankan, jalankan fungsi *auto-seed* berisi minimal 10 contoh produk kelontong Indonesia beserta variasi multi-satuannya.

## 4. Standar UI/UX & Kode

* **Keyboard Accessibility:** Input pencarian/barcode utama di layar kasir harus mudah difokuskan kembali setelah transaksi selesai atau saat tombol `F2` ditekan.
* **Format Mata Uang:** Gunakan helper pemformat Rupiah (`Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })`) dan terapkan kelas Tailwind `tabular-nums` pada semua elemen harga dan jumlah barang.
* **Palet Warna Konsisten:**
  * Primary CTA & Active state: `emerald-600` (`#059669`)
  * Offline / Unsynced badge: `amber-600` (`#D97706`) — jangan gunakan warna merah untuk status offline.
  * App background: `slate-50` (`#F8FAFC`) dengan kartu `bg-white border-slate-200`.