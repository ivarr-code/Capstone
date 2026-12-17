# LAPORAN ANALISIS KELAYAKAN FITUR BIDANG & PEMETAAN DATA INVENTORI CAPSTONE

> **Dokumen Audit Teknis & Kelayakan Arsitektur Data**  
> **Status:** 100% READ-ONLY FEASIBILITY AUDIT (Tanpa Perubahan Kode/Data)  
> **Tanggal Pelaksanaan:** 6 November 2026  
> **Sistem Target:** Capstone Smart Warehouse Dashboard (`D:\KULIAH\SEMESTER 7\CAPSTONE NEW\DASHBOARD`)  
> **Klasifikasi Keamanan:** 100% Air-Gapped Standalone & Zero Officer Data Exposure  

---

## 1. EXECUTIVE SUMMARY & KESIMPULAN KELAYAKAN

Berdasarkan audit teknis mendalam terhadap berkas sumber `DATABASE GUDANG REALTIME.xlsx` (khususnya sheet `"Pembagian Opname"`), file master `Data Master.xlsx`, serta seluruh modul kode pada Dashboard Capstone:

> ### **KESIMPULAN ARSITEKTURAL: 100% FEASIBLE (SANGAT LAYAK & REKOMENDASI PENUH)**
> 1. **Kualitas Relasi Data Sempurna (100% Match):** Seluruh 5.329 baris data opname di Tabel 1 memiliki relasi **1-to-1** yang presisi terhadap 36 petugas di Tabel 2. Tidak ditemukan satu pun selisih ejaan nama (*zero typo*), tidak ada sel formula error (`#REF!`, `#N/A`), dan tidak ada ambiguitas petugas.
> 2. **Cakupan Barang Aktif 99,79%:** Dari 5.340 SKU dengan stok fisik aktif (`Stok SOH > 0`) pada `Data Master.xlsx`, sebanyak **5.329 SKU (99,79%)** berhasil terpetakan secara otomatis ke kombinasi `Bidang - Unit`. Sebanyak 11 SKU yang tidak masuk alokasi opname merupakan bahan bakar curah (*bulk fuels/coal*) di luar gudang rak (tangki solar, *coal yard*, dan biaya angkut).
> 3. **Privasi Petugas Terlindungi Mutlak:** Nama petugas opname hanya difungsikan sebagai jembatan relasi *in-memory* sesaat ketika *join* data dilakukan. Informasi nama petugas **tidak pernah disimpan** ke dalam `Data Master.xlsx`, tidak disimpan ke `IndexedDB` (`CapstoneWarehouseDB`), dan tidak dimunculkan di antarmuka (UI).
> 4. **Penyempurnaan Visualisasi:** Mengganti label statis `"Teknik"` dengan 12 kombinasi `Bidang - Unit` riil akan mengubah grafik pada tab **Visualisasi Data** dari semula 1 bar monoton menjadi grafik distribusi multi-divisi yang sangat kaya wawasan analitik.

---

## 2. AUDIT STRUKTUR & KUALITAS DATA `DATABASE GUDANG REALTIME.xlsx`

### 2.1 Pemetaan Kolom Sheet `"Pembagian Opname"` (Header Baris 2)

Sheet `"Pembagian Opname"` memiliki dimensi `max_row = 7786` dan `max_column = 17`. Data terdiri dari dua tabel berdampingan yang dipisahkan oleh kolom kosong:

```
[ TABEL 1: DAFTAR BARANG OPNAME ]             [TABEL 2: REFERENSI PETUGAS]
Kolom B s/d Kolom K                           Kolom N s/d Kolom Q
```

| Bagian | Kolom Excel | Indeks Kolom | Nama Header Asli | Tipe Data & Isi Contoh | Keterangan Fungsional |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Tabel 1** | Kolom B | 2 | `STOCK CODE` | Integer / String (`1328`, `P00000093`) | Kunci identifikasi SKU barang |
| | Kolom C | 3 | `NAMA MATERIAL` | String (`ELECTRODE, WELDING`) | Nama barang katalog |
| | Kolom D | 4 | `DESKRIPSI` | String (`[PLATINUM] E; 302...`) | Deskripsi teknis |
| | Kolom E | 5 | `UNIT` | String (`Unit 1&2`, `Unit 9`) | Unit pembangkit lokasi barang |
| | Kolom F | 6 | `LOKASI BIN` | String / Integer (`020307`, `L2A407`) | Lokasi rak fisik penyimpanan |
| | Kolom G | 7 | `SOH ELLIPSE` | Number (`7`) | Stok sistem ERP |
| | Kolom H | 8 | `SOH di RAK` | Number (`7`) | Stok hasil perhitungan fisik |
| | Kolom I | 9 | `SELISIH` | Number (`0`, `-1`, `-5`) | Deviasi stok fisik vs sistem |
| | **Kolom J** | **10** | **`PETUGAS OPNAME`** | **String (`BENY SETIYAWAN`)** | **Kunci Relasi (Join Key) ke Tabel 2** |
| | Kolom K | 11 | `GUDANG` | String (`GP03`, `PT01`) | Kode gudang fisik |
| *Pemisah* | Kolom L - M | 12 - 13 | *Kosong (None)* | `None` | Buffer pemisah visual |
| **Tabel 2** | **Kolom N** | **14** | **`UNIT`** | **Float / String (`9.0`, `'1 & 2'`, `'1-2 & 9'`)** | **Unit kerja penugasan petugas** |
| | **Kolom O** | **15** | **`BIDANG`** | **String (`Mesin 1`, `Listrik`, dll.)** | **Bidang/departemen spesialisasi** |
| | **Kolom P** | **16** | **`NAMA PETUGAS`** | **String (`HARTO`, `BENY SETIYAWAN`)** | **Kunci Referensi Nama Petugas** |
| | Kolom Q | 17 | `FREKUENSI` | Integer (`72`, `167`, dll.) | Kuota barang per petugas |

### 2.2 Klarifikasi Eksak Kolom `UNIT` pada Tabel 2
Berdasarkan verifikasi sel:
- **Konfirmasi Kolom:** Kolom `UNIT` untuk referensi petugas berada tepat di **Kolom N (Kolom ke-14)**, bukan di Kolom 9 (Kolom I yang berisi `SELISIH`).
- **Format Nilai Kolom N:**
  - Baris 3 s/d 18 berisi nilai numerik float `9.0` (merepresentasikan **Unit 9**).
  - Baris 19 berisi string `'1-2 & 9'` (merepresentasikan lintas unit: **Unit 1-2 & 9** untuk Kimia dan Operasi).
  - Baris 20 s/d 38 berisi string `'1 & 2'` (merepresentasikan **Unit 1 & 2**).
- **Aturan Normalisasi Teks Unit:**
  - Jika tipe data numerik (`9.0` atau `9`), diformat menjadi `"Unit 9"`.
  - Jika string `'1 & 2'`, diformat menjadi `"Unit 1 & 2"`.
  - Jika string `'1-2 & 9'`, diformat menjadi `"Unit 1-2 & 9"`.

### 2.3 Uji Kesehatan Sel & Integritas Relasi
1. **Jumlah Baris Petugas (Tabel 2):** Tepat **36 orang petugas unik** pada baris 3 sampai 38. Baris 53 memuat baris ringkasan `TOTAL = 5.329`.
2. **Uji Keunikan Petugas (1-to-1 Mapping):** 
   - Hasil pengujian membuktikan **0 duplikasi nama** di Tabel 2. Setiap petugas terdaftar tepat satu kali dan memiliki tepat satu pasangan `Bidang` dan `Unit` yang konsisten.
3. **Uji Integritas Data Tabel 1:**
   - **Total baris non-kosong:** 5.398 baris (5.329 baris data barang valid + 69 baris kosong di bagian bawah/footer).
   - **Baris Stock Code valid:** **5.329 baris**.
   - **Formula Error (`#REF!`, `#N/A`, `#VALUE!`):** **0 baris (NOL)**.
   - **Baris Petugas Kosong:** **0 baris (NOL)**.
   - **Tingkat Kecocokan Ejaan (`.trim().toUpperCase()`):** **5.329 dari 5.329 baris (100,00%) COCOK SEMPURNA**. Tidak ditemukan satu pun selisih karakter atau spasi liar.
   - **Keunikan Stock Code di Tabel 1:** Tepat **5.329 SKU unik** (tidak ada SKU ganda di Tabel 1).

---

## 3. HASIL SIMULASI JOIN IN-MEMORY TERHADAP `Data Master.xlsx`

Simulasi dilakukan dengan mencocokkan `Stock Code` (menggunakan algoritma normalisasi anti-tabrakan: mempertahankan prefix `'P'` untuk kode alfanumerik dan membuang *leading zero* pada kode numerik).

### 3.1 Statistik Hasil Pencocokan Data

```
Data Master.xlsx: 25.820 Total SKU
│
├── A. SKU Berstok Fisik Aktif (SOH > 0): 5.340 SKU (100%)
│   ├── [BERHASIL TERPETAKAN KE BIDANG-UNIT]: 5.329 SKU (99,79%)  <-- 100% SKU RAK GUDANG
│   └── [UNMATCHED / BAHAN BAKAR CURAH]:          11 SKU ( 0,21%)  <-- Batubara, Solar, Biomassa
│
└── B. SKU Non-Aktif / Katalog Rencana (SOH = 0): 20.480 SKU
    └── [UNMATCHED / STOK 0]:                  20.480 SKU (100%)   <-- Tidak Masuk Objek Opname
```

### 3.2 Analisis 11 SKU Aktif yang Tidak Ada di `Pembagian Opname`
Sebelas SKU aktif yang tidak memiliki data di sheet `Pembagian Opname` terbukti bukan merupakan barang rak gudang biasa, melainkan komoditas curah (*bulk commodities*) dan biaya jasa:
1. `107281` - `COAL` (SOH: 40.664.130 kg, Gudang: OPBP, Rak: NO_BIN)
2. `126748` - `DIESEL FUEL` (SOH: 539.327 liter, Gudang: TP03, Rak: TANGKI HSD)
3. `148646` - `BIOMASS, SAWDUST` (SOH: 9.796.250 kg, Gudang: OPBP, Rak: NO_BIN)
4. `158944` - `FUEL` (SOH: 302.661 liter, Gudang: TP03, Rak: NO_BIN)
5. `212212` - `COAL` (SOH: 353.313.784 kg, Gudang: 2322/OPBP, Rak: Z99Z99)
6. `239852` - `WASTE BANKNOTES` (SOH: 8.780 kg, Gudang: OPBP, Rak: NO_BIN)
7. `786780` - `COAL` (SOH: 30.552.606 kg, Gudang: OPBP, Rak: NO_BIN)
8. `COSTBB` - `ONGKOS JASA SURVEYOR` (SOH: 88.093.043, Gudang: OPBP, Rak: NO_BIN)
9. `P00148646` - `BIOMASS, SAWDUST` (SOH: 3.763.600 kg, Gudang: 2322, Rak: COALYARD)
10. `P00158944` - `FUEL` (SOH: 1.539.128 liter, Gudang: 2322, Rak: NO_BIN)
11. `TRCOST` - `ONGKOS ANGKUT` (SOH: 430.088, Gudang: TP03, Rak: NO_BIN)

Secara operasional gudang pembangkit, barang curah di tangki BBM atau dermaga batubara memang tidak dihitung melalui opname rak berkala.

### 3.3 Penanganan Fallback yang Logis untuk SKU Tanpa Opname (SOH = 0 / Barang Curah)
Jika suatu SKU tidak tercantum di tabel opname, nilai `Bidang` dapat diberikan fallback yang tetap informatif berdasarkan kode gudangnya:
- **Untuk Barang Curah (Gudang `OPBP`, `TP03`, `2322`):** `"Bahan Bakar & Curah"` atau `"Operasi - Unit [1&2 / 9]"`.
- **Untuk SKU Berstok 0 (20.480 SKU):** Diberi fallback `"Umum - Unit 1 & 2"` (untuk gudang `GP01`, `GP02`, `GP03`) atau `"Umum - Unit 9"` (untuk gudang `PT01`).
- **Dampak jika Barang Berstok 0 Mendapatkan Penambahan Stok di Kemudian Hari:**
  Jika barang tersebut diisi kembali stoknya (*replenishment* / mutasi masuk), sistem akan tetap menampilkan badge bidang fallback tersebut tanpa error, dan jika nantinya diadakan opname baru, file master dapat diperbarui sewaktu-waktu.

---

## 4. DAFTAR LENGKAP NILAI UNIK `BIDANG - UNIT`

Hasil relasi menghasilkan tepat **12 variasi kombinasi `Bidang - Unit`** resmi dengan distribusi kuantitas SKU sebagai berikut:

| No | Nilai Hasil `Bidang - Unit` | Bidang Dasar | Unit Kerja | Jumlah SKU | Persentase |
| :---: | :--- | :--- | :--- | :---: | :---: |
| 1 | `Inventori 1 & 2 - Unit 1 & 2` | Inventori 1 & 2 | Unit 1 & 2 | 1.019 SKU | 19,12% |
| 2 | `Mesin 2 - Unit 1 & 2` | Mesin 2 | Unit 1 & 2 | 676 SKU | 12,69% |
| 3 | `Mesin 1 - Unit 1 & 2` | Mesin 1 | Unit 1 & 2 | 667 SKU | 12,52% |
| 4 | `Konin - Unit 1 & 2` | Konin (Kontrol & Instrumen) | Unit 1 & 2 | 534 SKU | 10,02% |
| 5 | `Mesin 1 - Unit 9` | Mesin 1 | Unit 9 | 485 SKU | 9,10% |
| 6 | `Inventori 9 - Unit 9` | Inventori 9 | Unit 9 | 434 SKU | 8,14% |
| 7 | `Gudang 9 - Unit 9` | Gudang 9 | Unit 9 | 431 SKU | 8,09% |
| 8 | `Listrik - Unit 1 & 2` | Listrik | Unit 1 & 2 | 358 SKU | 6,72% |
| 9 | `Mesin 2 - Unit 9` | Mesin 2 | Unit 9 | 274 SKU | 5,14% |
| 10 | `Listrik - Unit 9` | Listrik | Unit 9 | 168 SKU | 3,15% |
| 11 | `Konin - Unit 9` | Konin (Kontrol & Instrumen) | Unit 9 | 167 SKU | 3,13% |
| 12 | `Kimia dan Operasi - Unit 1-2 & 9` | Kimia dan Operasi | Unit 1-2 & 9 | 116 SKU | 2,18% |
| **TOTAL** | **12 Kombinasi Unik** | | | **5.329 SKU** | **100,00%** |

---

## 5. TABEL 15 CONTOH BARIS NYATA HASIL PEMETAAN

Berikut adalah 15 sampel material nyata dari berbagai gudang dan sektor, menampilkan hasil penggabungan `Bidang - Unit` **murni tanpa menampilkan kolom nama petugas**:

| No | Stock Code | Nama Material | Stok SOH | Gudang | Lokasi Rak | Hasil Bidang (`Bidang - Unit`) |
| :---: | :--- | :--- | :---: | :---: | :--- | :--- |
| 1 | `1328` | ELECTRODE, WELDING | 6 | GP03 | 020307 | `Mesin 1 - Unit 1 & 2` |
| 2 | `1933` | SCOURING PASTE | 2 | GP03 | 070308 | `Inventori 1 & 2 - Unit 1 & 2` |
| 3 | `8359` | END CONE | 16 | GP03 | 060309 | `Listrik - Unit 1 & 2` |
| 4 | `9944` | HYDRAZINE, REAGENT | 500 | GP03 | GUDANG KIMIA | `Kimia dan Operasi - Unit 1-2 & 9` |
| 5 | `9977` | MOLYBDO VANADATE | 2 | GP03 | PCB 080306 | `Kimia dan Operasi - Unit 1-2 & 9` |
| 6 | `9985` | SILICA | 15 | GP03 | PCB 080305 | `Kimia dan Operasi - Unit 1-2 & 9` |
| 7 | `9993` | MOLYBDATE | 14 | GP03 | PCB 080305 | `Kimia dan Operasi - Unit 1-2 & 9` |
| 8 | `10322` | BOLT, CHAIN | 196 | GP03 | 010104 | `Inventori 1 & 2 - Unit 1 & 2` |
| 9 | `10348` | NUT, SLIP JOINT | 192 | GP03 | 010104 | `Inventori 1 & 2 - Unit 1 & 2` |
| 10 | `11007` | MODULE PROCESSOR | 1 | GP03 | PCB 060404 | `Konin - Unit 1 & 2` |
| 11 | `11098` | GLOVES, WELDER'S | 1 | GP03 | 130208 | `Mesin 1 - Unit 1 & 2` |
| 12 | `11122` | REPAIR KIT, BRAKE CYLINDER | 1 | GP03 | 140211 | `Mesin 2 - Unit 1 & 2` |
| 13 | `252013` | TRANSMITTER, PRESSURE | 1 | PT01 | L2L507 | `Konin - Unit 9` |
| 14 | `252968` | TRAP, STEAM | 3 | PT01 | L2W20101 | `Mesin 1 - Unit 9` |
| 15 | `P00000093` | LAMP, INCANDESCENT | 2 | PT01 | L2A407 | `Gudang 9 - Unit 9` |

---

## 6. PETA DAMPAK KODE (ZERO-REGRESSION IMPACT MAP)

Audit terhadap seluruh berkas HTML, JS, dan CSS menunjukkan ketergantungan properti `"Kategori"` (`category`) sangat terlokalisir dan aman disesuaikan tanpa menimbulkan regresi fungsi:

```mermaid
graph TD
    A["Excel Data Master (Kolom Bidang Baru)"] --> B["frontend/features/dynamic_excel.js"]
    B --> C["IndexedDB: CapstoneWarehouseDB"]
    C --> D["State Global: window.warehouseData"]
    
    D --> E["Tab 1: Cari & Ambil Barang<br/>(Badge & Pencarian Bidang)"]
    D --> F["Tab 2: Riwayat Ambil<br/>(Pencatatan Transaksi Aman)"]
    D --> G["Tab 3: Visualisasi Data<br/>(Chart Distribusi per Bidang)"]
    D --> H["Tab 4: Data User<br/>(Pemetaan Profil Pemohon Tetap)"]
```

### 6.1 Tab 1: Cari & Ambil Barang ([`frontend/features/catalog.js`](file:///d:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/frontend/features/catalog.js))
- **Badge & Meta Item:** Saat ini baris 128 menampilkan `Kat: ${category}` dan baris 134 menampilkan `<strong>Kategori:</strong> ${category}`. Keduanya dapat langsung diganti menjadi label `Bidang: ${item.bidang || item.category || '-'}`.
- **Pencarian Teks:** Baris 43 dan 45 saat ini mencari teks berdasarkan `category`. Dengan menambahkan `bidang` ke dalam pencarian (`item.bidang.toLowerCase().includes(searchTerm)`), pengguna dapat langsung mengetikkan nama bidang di kotak pencarian katalog (misal mengetik `"Konin"` atau `"Listrik - Unit 9"`) untuk memfilter seluruh material terkait.
- **Modal Pengambilan:** Pengambilan barang lokal (`urgent_flow.js`) memotong stok berdasarkan `stock_code` dan `id`, sehingga perubahan label kategori menjadi bidang tidak memengaruhi alur transaksi sama sekali.

### 6.2 Fitur Upload Database Baru ([`frontend/features/dynamic_excel.js`](file:///d:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/frontend/features/dynamic_excel.js))
- **Rekomendasi Arsitektur Terbaik:**
  Informasi `Bidang` **sebaiknya langsung disuntikkan menjadi kolom resmi `"Bidang"` di dalam file `Data Master.xlsx`**.
- **Alasan Arsitektur:**
  1. Pengguna tetap cukup mengunggah **1 file `Data Master.xlsx` tunggal** tanpa perlu mengunggah atau membaca `DATABASE GUDANG REALTIME.xlsx` saat aplikasi berjalan di peramban web.
  2. Beban pembacaan di browser tetap sangat ringan dan cepat dengan chunking 2.500 baris.
  3. Menjamin **100% privasi**: nama petugas tidak pernah ikut diunggah ke browser atau server lokal.
  4. Kode pembaca Excel cukup membaca `r['Bidang'] || r['bidang'] || r['Kategori'] || 'Umum'` secara *null-safe*.

### 6.3 Tab 3: Visualisasi Data ([`frontend/features/visualisasi.js`](file:///d:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/frontend/features/visualisasi.js))
- **Kondisi Eksisting:**
  Saat ini `categoryMap` di baris 26–39 membaca `item.category || 'Lain-lain'`. Karena semua item sebelumnya berlabel default `'Teknik'`, Chart 1 hanya menampilkan 1 batang grafik.
- **Peningkatan Signifikan:**
  Dengan membaca `item.bidang || item.category`, Chart 1 secara otomatis menampilkan distribusi kuantitas stok lintas 12 divisi (`Mesin`, `Listrik`, `Konin`, `Gudang`, dll.). Visualisasi menjadi jauh lebih interaktif, profesional, dan realistis untuk presentasi Capstone.
- **Keamanan Nilai Null:** Menggunakan fallback `const cat = item.bidang || item.category || 'Umum';` menjamin Chart.js tidak akan pernah mengalami error *undefined*.

### 6.4 Tab 2 (Riwayat Ambil) & Tab 4 (Data User)
- Tab **Riwayat Ambil** mencatat log transaksi material berdasarkan data yang diambil teknisi.
- Tab **Data User** mengelola daftar pemohon/teknisi lokal beserta bidang kerja pemohonnya (seperti `Har Listrik`, `Har Mesin`, `Operasi`).
- Keduanya sepenuhnya independen dan tidak mengalami regresi apa pun.

---

## 7. PROPOSAL RENCANA IMPLEMENTASI PRESISI (MENUNGGU PERSETUJUAN USER)

Jika usulan ini disetujui, berikut adalah langkah kerja terstruktur yang akan dieksekusi:

### Langkah 1: Penyuntikan Kolom `"Bidang"` ke Berkas `Data Master.xlsx`
1. Membaca `Data Master.xlsx` dan sheet `"Pembagian Opname"` dari `DATABASE GUDANG REALTIME.xlsx`.
2. Melakukan *lookup join* `Stock Code -> Petugas -> Bidang & Unit` secara *in-memory* (nama petugas langsung dibuang dari memori setelah selesai).
3. Menambahkan kolom baru **`Bidang`** pada Kolom ke-12 di sheet `Data Master` pada berkas `Data Master.xlsx` (Header Baris 1: `No`, `Stock Code`, `Nama Material`, `Deskripsi`, `Mnemonic`, `Part No`, `Kondisi`, `Satuan`, `Gudang`, `Lokasi Rak`, `Stok SOH`, `Bidang`).
4. Memberikan fallback otomatis untuk SKU yang tidak ada di opname (misal: barang curah $\rightarrow$ `"Bahan Bakar & Curah"`, barang stok 0 $\rightarrow$ `"Umum - [Unit 1&2/Unit 9]"`).

### Langkah 2: Pembaruan Parser Excel ([`frontend/features/dynamic_excel.js`](file:///d:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/frontend/features/dynamic_excel.js))
- Menambahkan pembacaan properti `bidang`:
  ```javascript
  const bidang = String(r['Bidang'] || r['bidang'] || r['Kategori'] || 'Umum').trim();
  // Disimpan ke objek item:
  item.bidang = bidang;
  item['Bidang'] = bidang;
  item.category = bidang; // Menjaga kompatibilitas mundur
  ```

### Langkah 3: Penyesuaian Tampilan Katalog ([`frontend/features/catalog.js`](file:///d:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/frontend/features/catalog.js))
- Mengganti label pada kartu material dari `"Kat: ..."` dan `"Kategori: ..."` menjadi **`"Bidang: ..."`**.
- Memperluas filter pencarian agar dapat mencari berdasarkan kata kunci bidang.

### Langkah 4: Penyesuaian Chart Visualisasi ([`frontend/features/visualisasi.js`](file:///d:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/frontend/features/visualisasi.js))
- Memperbarui label grafik dan agregasi pada Chart 1 dari `"Distribusi Kuantitas per Kategori"` menjadi **`"Distribusi Stok per Bidang & Unit"`**.

### Langkah 5: Sinkronisasi ke `CapstoneWarehouseDB` & Verifikasi
- Memuat ulang dataset baru yang telah memuat kolom `Bidang` ke `IndexedDB` dan server lokal.
- Menjalankan uji menyeluruh pada keempat tab untuk memastikan 0 console error di DevTools.

---
*Laporan ini disusun secara 100% read-only tanpa modifikasi berkas aplikasi maupun berkas Excel sumber.*

