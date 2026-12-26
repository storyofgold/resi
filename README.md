# Resi PDF Parser - Hans Logistik

Aplikasi web client-side untuk mengekstrak data resi pengiriman PDF dari berbagai ekspedisi menjadi tabel rekap yang bisa diedit dan diekspor ke file Excel (`.xlsx`) sesuai format laporan operasional **Hans Logistik**.

Seluruh proses pembacaan PDF dan pembuatan Excel berjalan langsung di browser (tanpa upload file ke server).

## Fitur Utama

- **Parsing Multi-Ekspedisi & Multi-Halaman**
  - **Autokirim Standard**: JNE Express, J&T Cargo, Lion Parcel (serta kurir lain dengan template Autokirim)
  - **Autokirim J&T Express**: format waybill `JO...`, termasuk deteksi `COD` vs `NON COD`
  - **J&T Official**: seluruh 4 ukuran label thermal (`10x10`, `10x15`, `7.6x10`, `7.6x15`), menggunakan pengurutan koordinat teks visual agar urutan PDF stream yang teracak tetap terbaca akurat
  - **Lion Parcel Official**: domestik (`REGPACK` / `DFOD`) dan internasional (`INTERPACK` / `DAP` berlabel bahasa Inggris)
  - **Legacy & Cadangan**: dukungan resi `IDE` / `SAP` serta panel **Teks OCR Manual** untuk file hasil scan gambar
  - **Deduplikasi Otomatis**: file PDF gabungan banyak halaman otomatis menyaring nomor waybill duplikat (misalnya lembar pengirim terpisah)
- **Katalog 17 Toko Hans Logistik & Auto-Deteksi**
  - Dropdown 17 toko aktif lengkap dengan ID toko (`mall-*`) dan kota pengirim default
  - Auto-deteksi toko dari teks pengirim (dan fallback ke baris toko Matahari/MDS untuk resi retur)
  - Seluruh nama toko mengandung kata `Mall` agar langsung cocok dengan validator ID toko saat diimpor ke website laporan Hans Logistik
- **Edit Cepat & Responsif**
  - Tabel desktop/tablet dengan edit sel langsung, klik toggle `COD` / `Non-COD`, pencarian, hapus baris, dan ringkasan total otomatis
  - Tampilan kartu mobile (`< 768px`) dengan form edit berlabel agar nyaman dipakai di ponsel tanpa scroll horizontal
- **Export Excel (`.xlsx`) & Copy TSV**
  - Nama file otomatis: `Rekap <Nama Toko> <DD-MM-YYYY>.xlsx` (sheet `Sheet1`)
  - Format 10 kolom sesuai template laporan Hans Logistik:
    `NO | NO WAYBILL | WAKTU INPUT | NAMA PENGIRIM | KOTA PENGIRIM | NAMA PENERIMA | KECAMATAN PENERIMA | TOTAL BIAYA | COD | METODE PEMBAYARAN`
  - Judul baris 1 ter-merge (`BULAN <BULAN> <TAHUN> / <NAMA TOKO>`), tanggal serial Excel `yyyy-mm-dd`, format Rupiah (`Rp`), kolom `COD` kosong + `Non-COD` pada `METODE PEMBAYARAN` untuk resi non-COD, serta baris `TOTAL BIAYA` dengan rumus `=SUM(...)` dan styling warna/border.

## Stack Teknologi

- **React 19 + TypeScript + Vite 7**
- **Tailwind CSS v4** (palet & tipografi selaras dengan Hans Logistik v2: `#102636`, `#3E7DA3`, `Plus Jakarta Sans`)
- **pdfjs-dist** (ekstraksi teks & koordinat PDF lokal dengan worker dibundel Vite)
- **xlsx-js-style** (pembuatan file `.xlsx` dengan rumus dan styling)

## Struktur Folder

```text
resi/
├── index.html                  # Entry HTML, font Plus Jakarta Sans & JetBrains Mono
├── public/favicon.svg          # Ikon resmi Hans Logistik
├── scripts/
│   └── test-parser.mjs         # Uji otomatis parser & output Excel berbasis sampel PDF
└── src/
    ├── App.tsx                 # Shell utama, kontrol toko, upload PDF, OCR, & export
    ├── index.css               # Token warna Hans Logistik v2 & utilitas gaya tombol
    ├── types.ts                # Definisi tipe ResiRow & Toast
    ├── components/
    │   ├── DropZone.tsx        # Input drag-and-drop PDF & daftar file terpilih
    │   ├── Logo.tsx            # Mark SVG resmi Hans Logistik
    │   ├── ResultTable.tsx     # Tabel desktop editable + tampilan kartu mobile
    │   ├── StatsBar.tsx        # Ringkasan Total Resi, Total Biaya, dan Total COD
    │   └── Toast.tsx           # Notifikasi aksi
    └── lib/
        ├── parser.ts           # Mesin deteksi ekspedisi & ekstraksi field resi
        ├── stores.ts           # Daftar 17 toko Hans Logistik, kota default, & alias
        ├── exportXlsx.ts       # Generator workbook .xlsx sesuai template laporan
        └── export.ts           # Utilitas Copy TSV & export CSV
```

## Menjalankan di Lokal

Prasyarat: **Node.js 20+** dan **npm**.

```bash
npm install
npm run dev
```

Buka URL lokal yang ditampilkan Vite (default `http://localhost:5173`).

## Perintah Tersedia

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan server pengembangan lokal dengan HMR |
| `npm run build` | Membuild bundle produksi ke folder `dist/` |
| `npm run preview` | Pratinjau hasil build produksi secara lokal |
| `npm run lint` | Menjalankan ESLint |
| `npm test` | Menjalankan uji assert parser & export Excel (`scripts/test-parser.mjs`) |

> Catatan: `npm test` membaca sampel PDF dari folder lokal `../Contoh resi` (di luar repo git).

## Pemeliharaan

- **Menambah / mengubah toko**: edit array `STORES` di `src/lib/stores.ts` (pastikan `name` mengandung kata `Mall`, `id` sesuai database toko, `kota` sesuai kota default, dan isi `aliases` untuk auto-deteksi).
- **Menambah format resi baru**: tambahkan deteksi ekspedisi dan ekstraktor field di `src/lib/parser.ts`, lalu tambahkan kasus ujinya di `scripts/test-parser.mjs`.

## Deployment

Repository ini terhubung langsung ke **Vercel** melalui integrasi GitHub. Setiap push ke branch `main` akan otomatis di-build dan di-deploy oleh Vercel (Build Command: `npm run build`, Output Directory: `dist`).
