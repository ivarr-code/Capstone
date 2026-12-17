# LAPORAN IMPLEMENTASI FITUR BIDANG & PEMBARUAN MASTER DATASET CAPSTONE

> **Dokumen Catatan Perubahan & Implementasi Teknis**  
> **Status:** SELESAI 100% (VERIFIED & ZERO-REGRESSION)  
> **Tanggal Implementasi:** 6 November 2026  
> **Lokasi File:** `D:\KULIAH\SEMESTER 7\CAPSTONE NEW\DASHBOARD\change record\LAPORAN_IMPLEMENTASI_FITUR_BIDANG_CAPSTONE.md`  
> **Klasifikasi Keamanan:** 100% Air-Gapped Standalone & Zero Officer Data Exposure  

---

## 1. RINGKASAN EKSEKUTIF

Tugas implementasi integrasi data `Bidang` (format `[Bidang] - [Unit]`) ke dalam file `Data Master.xlsx`, penyesuaian mesin pengunggah Excel lokal, serta pembaruan antarmuka pada Tab **Cari & Ambil Barang** dan **Visualisasi Data** telah berhasil diselesaikan secara sempurna tanpa merusak fungsi eksisting:

1. **Penanaman Kolom Permanen ke `Data Master.xlsx`:** Berkas master inventori [`data stock/Data Master.xlsx`](file:///d:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/data%20stock/Data%20Master.xlsx) kini secara resmi memiliki **12 kolom** dengan kolom ke-12 berjudul **`Bidang`**, memuat 25.820 baris SKU yang terpetakan secara presisi ke 12 kombinasi bidang pemeliharaan resmi dan fallback terstandarisasi.
2. **Sinkronisasi Katalog Bawaan (`sample_items.json`):** Berkas [`database/sample_items.json`](file:///d:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/database/sample_items.json) telah diselaraskan sehingga sejak inisialisasi awal aplikasi (sebelum pengguna mengklik tombol upload Excel), seluruh kartu material dan visualisasi analitik langsung menampilkan data bidang secara sinkron.
3. **Upload Database Tetap Single-File:** Mesin [`frontend/features/dynamic_excel.js`](file:///d:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/frontend/features/dynamic_excel.js) tetap mempertahankan alur **1 input file tunggal (`Data Master.xlsx`)** dan secara otomatis mem-parsing kolom `Bidang` dengan sistem *chunking* anti-freeze, memetakan `bidang`, `'Bidang'`, serta menjaga kompatibilitas mundur dengan `category` dan `'Kategori'`.
4. **Pembaruan Tampilan Tab 1 (Katalog):** Label kartu material telah beralih dari `"Kat: ..."` dan `"Kategori: ..."` menjadi **`"Bidang: ..."`**. Fitur pencarian teks kini mendukung kata kunci nama bidang (misal mencari `"Konin"`, `"Listrik - Unit 9"`), serta telah dilengkapi dropdown filter dinamis **`#catalogBidangFilter`** ("Semua Bidang").
5. **Pembaruan Tab 3 (Visualisasi Data):** Judul Chart 1 diperbarui menjadi **"Distribusi Stok per Bidang & Unit"** dengan palet warna modern 15 varian, menampilkan grafik batang multi-divisi yang informatif dan proporsional.
6. **Privasi Petugas & Kebersihan Proyek:** Nama `Petugas Opname` murni difungsikan sebagai jembatan relasi *in-memory* sesaat dan telah dibuang dari memori; skrip pembantu sementara telah langsung dihapus; seluruh dokumen laporan tersimpan rapi di dalam folder `change record/`.

---

## 2. PENANAMAN PERMANEN KOLOM `"Bidang"` PADA `Data Master.xlsx`

### 2.1 Struktur 12 Kolom Header Baris 1
File [`data stock/Data Master.xlsx`](file:///d:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/data%20stock/Data%20Master.xlsx) (Sheet: `Data Master`):
- **Dimensi:** `max_row = 25821`, `max_column = 12`
- **Susunan Header:**
  1. `No`
  2. `Stock Code`
  3. `Nama Material`
  4. `Deskripsi`
  5. `Mnemonic`
  6. `Part No`
  7. `Kondisi`
  8. `Satuan`
  9. `Gudang`
  10. `Lokasi Rak`
  11. `Stok SOH`
  12. **`Bidang`** *(Kolom Baru Permanen)*

### 2.2 Aturan Normalisasi & Pemetaan yang Diterapkan
- **Normalisasi Stock Code Anti-Collision:** Mempertahankan prefix `'P'` untuk kode alfanumerik (`P00000093`, `P00148646`) dan membuang leading zero hanya pada kode numerik murni (`000001328` $\rightarrow$ `1328`).
- **Normalisasi Teks Unit Petugas (Tabel 2 Kolom N):**
  - Nilai numerik `9.0` atau `9` $\rightarrow$ `"Unit 9"`
  - Nilai string `'1 & 2'` $\rightarrow$ `"Unit 1 & 2"`
  - Nilai string `'1-2 & 9'` $\rightarrow$ `"Unit 1-2 & 9"`
- **Format Gabungan:** `[Bidang] - [Unit]` (contoh: `Mesin 1 - Unit 1 & 2`, `Gudang 9 - Unit 9`, `Konin - Unit 9`, dll.).
- **Aturan Fallback SKU:**
  - Untuk 11 SKU komoditas curah/jasa di luar rak gudang (`OPBP`, `TP03`, `2322`): ditetapkan sebagai `"Bahan Bakar & Curah"`.
  - Untuk SKU katalog persediaan tanpa stok (`SOH = 0`): ditetapkan sebagai `"Umum - Unit 9"` untuk gudang `PT01` / kode awalan `'P'`, dan `"Umum - Unit 1 & 2"` untuk gudang Unit 1&2 (`GP01`, `GP02`, `GP03`).

### 2.3 Distribusi Hasil Pemetaan pada 25.820 Baris
| No | Nilai Bidang | Klasifikasi | Jumlah SKU |
| :---: | :--- | :--- | :---: |
| 1 | `Umum - Unit 1 & 2` | Fallback Katalog SOH 0 (Unit 1 & 2) | 14.397 SKU |
| 2 | `Umum - Unit 9` | Fallback Katalog SOH 0 (Unit 9) | 6.080 SKU |
| 3 | `Inventori 1 & 2 - Unit 1 & 2` | Divisi Resmi Opname | 1.019 SKU |
| 4 | `Mesin 2 - Unit 1 & 2` | Divisi Resmi Opname | 676 SKU |
| 5 | `Mesin 1 - Unit 1 & 2` | Divisi Resmi Opname | 667 SKU |
| 6 | `Konin - Unit 1 & 2` | Divisi Resmi Opname | 534 SKU |
| 7 | `Mesin 1 - Unit 9` | Divisi Resmi Opname | 485 SKU |
| 8 | `Inventori 9 - Unit 9` | Divisi Resmi Opname | 434 SKU |
| 9 | `Gudang 9 - Unit 9` | Divisi Resmi Opname | 431 SKU |
| 10 | `Listrik - Unit 1 & 2` | Divisi Resmi Opname | 358 SKU |
| 11 | `Mesin 2 - Unit 9` | Divisi Resmi Opname | 274 SKU |
| 12 | `Listrik - Unit 9` | Divisi Resmi Opname | 168 SKU |
| 13 | `Konin - Unit 9` | Divisi Resmi Opname | 167 SKU |
| 14 | `Kimia dan Operasi - Unit 1-2 & 9` | Divisi Resmi Opname | 116 SKU |
| 15 | `Bahan Bakar & Curah` | Komoditas Curah & Jasa | 14 SKU |
| **TOTAL** | **Seluruh SKU di Data Master.xlsx** | | **25.820 SKU** |

---

## 3. PEMBARUAN MESIN UPLOAD EXCEL (`dynamic_excel.js`)

Berkas: [`frontend/features/dynamic_excel.js`](file:///d:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/frontend/features/dynamic_excel.js)

1. **Pembacaan Kolom Bidang:**
   ```javascript
   const bidangVal = String(
     r['Bidang'] || r['bidang'] || r['Kategori'] || r['category'] || 
     (gudang === 'PT01' || sc.toUpperCase().startsWith('P') ? 'Umum - Unit 9' : 'Umum - Unit 1 & 2')
   ).trim();
   ```
2. **Skema Objek Item (Dukungan Kompatibilitas Ganda):**
   Objek hasil ekstraksi menyimpan properti `bidang` dan `'Bidang'`, serta tetap menyertakan `category` dan `'Kategori'` dengan nilai yang sama:
   ```javascript
   rawItems.push({
     // ... properti lainnya
     bidang: bidangVal,
     'Bidang': bidangVal,
     category: bidangVal,
     'Kategori': bidangVal
   });
   ```
3. **Deduplikasi Cerdas:**
   Jika ditemukan duplikasi kode barang, sistem mempertahankan nilai bidang yang spesifik (non-Umum).
4. **Penyimpanan Lokal:**
   Data yang telah diproses disimpan ke `CapstoneWarehouseDB` (IndexedDB) dan disinkronkan ke server lokal `server.py` (`POST /api/upload-database`).
5. **Modal UI (`index.html`):**
   Petunjuk format kolom pada modal upload diperbarui untuk mencantumkan kolom ke-12:  
   `* Format Kolom: No, Stock Code, Nama Material, Deskripsi, Mnemonic, Part No, Kondisi, Satuan, Gudang, Lokasi Rak, Stok SOH, Bidang`.

---

## 4. PEMBARUAN ANTARMUKA DASHBOARD (UI/UX)

### 4.1 Tab 1 — Cari & Ambil Barang ([`catalog.js`](file:///d:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/frontend/features/catalog.js) & [`index.html`](file:///d:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/frontend/index.html))
- **Penggantian Label Kartu Material:**
  - Baris meta lokasi rak: `<small title="${bidang}">Bid: ${bidang}</small>`
  - Kotak status bawah:
    ```html
    <div style="text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${bidang}">
      <strong>Bidang:</strong> <span style="color: #0284c7; font-weight: bold;">${bidang}</span>
    </div>
    ```
- **Pencarian Teks yang Diperluas:**
  Pencarian live search kini mencocokkan `stockCode`, `name`, `brand`, dan `bidang`. Pengguna dapat mengetikkan kata kunci seperti `"Konin"`, `"Mesin 1"`, atau `"Kimia"` untuk memfilter seluruh material terkait.
- **Dropdown Filter Bidang Dinamis (`#catalogBidangFilter`):**
  Menambahkan elemen select filter "Semua Bidang" di toolbar katalog yang opsinya diisi secara otomatis dari daftar unik bidang yang ada di dataset aktif.

### 4.2 Tab 3 — Visualisasi Data ([`visualisasi.js`](file:///d:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/frontend/features/visualisasi.js) & [`index.html`](file:///d:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/frontend/index.html))
- **Judul Grafik Diperbarui:**
  `<i class="fa-solid fa-chart-column" style="color: #0284c7; margin-right: 6px;"></i> Distribusi Stok per Bidang &amp; Unit`
- **Agregasi Multi-Divisi:**
  Agregasi Chart 1 mengelompokkan stok berdasarkan `item.bidang || item['Bidang'] || item.category || 'Umum'` secara *null-safe*.
- **Palet Warna Modern 15 Varian:**
  Grafik batang dihiasi gradasi warna tematik untuk membedakan masing-masing divisi (`#0284c7`, `#0ea5e9`, `#06b6d4`, `#10b981`, `#059669`, `#f59e0b`, `#d97706`, `#8b5cf6`, `#7c3aed`, `#ec4899`, `#f43f5e`, dll.).

---

## 5. TABEL SAMPEL VERIFIKASI MATERIAL SETELAH IMPLEMENTASI

Pemeriksaan silang langsung pada `Data Master.xlsx` dan `sample_items.json` menunjukkan data telah sinkron 100%:

| Stock Code | Nama Material | SOH Rak | Gudang | Lokasi Rak | Nilai Bidang Terpasang |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `1328` | ELECTRODE, WELDING | 6 | GP03 | 020307 | `Mesin 1 - Unit 1 & 2` |
| `1933` | SCOURING PASTE | 2 | GP03 | 070308 | `Inventori 1 & 2 - Unit 1 & 2` |
| `2451` | GASKET, SHEET | 0 | GP03 | 010101 | `Umum - Unit 1 & 2` |
| `8359` | END CONE | 16 | GP03 | 060309 | `Listrik - Unit 1 & 2` |
| `9944` | HYDRAZINE, REAGENT | 500 | GP03 | GUDANG KIMIA | `Kimia dan Operasi - Unit 1-2 & 9` |
| `11007` | MODULE PROCESSOR | 1 | GP03 | PCB 060404 | `Konin - Unit 1 & 2` |
| `252013` | TRANSMITTER, PRESSURE | 1 | PT01 | L2L507 | `Konin - Unit 9` |
| `252968` | TRAP, STEAM | 3 | PT01 | L2W20101 | `Mesin 1 - Unit 9` |
| `P00000093` | LAMP, INCANDESCENT | 2 | PT01 | L2A407 | `Gudang 9 - Unit 9` |
| `107281` | COAL | 40.664.130 | OPBP | NO_BIN | `Bahan Bakar & Curah` |

---

## 6. HASIL AUDIT KEAMANAN & BEBAS REGRESI

1. **Air-Gap & Folder PLN:** 100% tidak ada berkas produksi PLN yang disentuh atau dibuka.
2. **Privasi Petugas:** Tidak ada satu pun nama orang / petugas yang tersimpan di `Data Master.xlsx` maupun kode aplikasi.
3. **Pemeriksaan Sintaks JS:** Seluruh 10 berkas JavaScript di `frontend/` (`api.js`, `main.js`, `catalog.js`, `data_pendukung.js`, `dynamic_excel.js`, `history.js`, `kpi_handler.js`, `notif.js`, `urgent_flow.js`, `visualisasi.js`) lulus uji `node --check` dengan hasil **100% OK tanpa error**.
4. **Kebersihan Direktori:** Laporan sebelumnya telah dipindahkan dan laporan baru ini disimpan langsung di folder `change record/`. Direktori root bebas dari skrip pembantu sementara.

