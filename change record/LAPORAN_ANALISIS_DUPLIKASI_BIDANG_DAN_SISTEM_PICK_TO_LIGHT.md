# LAPORAN ANALISIS TEKNIS: ELIMINASI DUPLIKASI BIDANG & RANCANG BANGUN SISTEM SMART PICK-TO-LIGHT (IoT)

> **Dokumen Audit Teknis, Arsitektur Sistem, & Desain Perangkat Keras IoT**  
> **Status:** 100% READ-ONLY INVESTIGATION & ARCHITECTURE PROPOSAL (Tanpa Perubahan Kode)  
> **Tanggal:** 6 November 2026  
> **Lokasi Berkas:** `D:\KULIAH\SEMESTER 7\CAPSTONE NEW\DASHBOARD\change record\LAPORAN_ANALISIS_DUPLIKASI_BIDANG_DAN_SISTEM_PICK_TO_LIGHT.md`  
> **Sistem:** Capstone Smart Warehouse Dashboard (`localhost:8090`)  
> **Klasifikasi:** 100% Air-Gapped Standalone, Zero Cloud Dependency, Non-Blocking Architecture  

---

## 1. EXECUTIVE SUMMARY

Investigasi teknis dan perencanaan arsitektur telah diselesaikan secara komprehensif untuk dua sasaran utama:

1. **Investigasi Duplikasi Visual Label Bidang:**
   Ditemukan titik rendering persis pada template kartu material di [`frontend/features/catalog.js`](file:///d:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/frontend/features/catalog.js#L177-L189) di mana badge `<small>Bid: ${bidang}</small>` muncul redundan di bawah nama `binloc`, menduplikasi informasi `<div class="status-bar"><strong>Bidang:</strong> ${bidang}</div>` yang sudah ada di baris bawahnya. Pembersihan elemen ini terbukti **100% aman dan bebas efek samping** terhadap fitur pencarian teks maupun CSS grid.
2. **Arsitektur Sistem Smart Pick-to-Light (Pemandu Lokasi Rak Otomatis):**
   Dirancang arsitektur terintegrasi perangkat lunak dan perangkat keras (*Cyber-Physical Warehouse System*) yang menyalakan lampu indikator LED pada slot rak fisik secara instan tepat pada detik **submit tanda tangan terakhir (Helper/Petugas Gudang)** selesai dilakukan pada alur pengambilan darurat.
3. **Karakteristik Utama Sistem Pick-to-Light yang Dirancang:**
   - **100% Non-Blocking & Fault-Tolerant:** Jika kontroler IoT (ESP32) belum dicolokkan, Wi-Fi terputus, atau modul LED belum aktif, proses transaksi di web dashboard tetap sukses dalam hitungan milidetik tanpa *freeze* atau pesan error yang mengganggu user.
   - **Dual-Layer (Digital Twin + Physical IoT):** Dilengkapi panel visual simulasi 2D koordinat rak di layar web dashboard sehingga seluruh **5.340 SKU aktif** dapat didemonstrasikan posisi raknya di layar presentasi, sementara modul perangkat keras fisik dapat difungsikan pada slot percontohan (*prototype rack module*).
   - **Mekanisme 3-Way Turn-Off:** Lampu padam melalui: (a) Tombol fisik *Push Button* konfirmasi di rak, (b) Tombol virtual "Barang Selesai Diambil / Matikan Lampu" di web dashboard, atau (c) *Auto-timeout* otomatis (300 detik) untuk menghemat daya.

---

## 2. BAGIAN A: AUDIT & IDENTIFIKASI KODE DUPLIKASI LABEL BIDANG

### 2.1 Lokasi Kode Persis pada Kartu Material
Pemeriksaan pada berkas [`frontend/features/catalog.js`](file:///d:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/frontend/features/catalog.js) pada fungsi `window.renderCatalog()` menunjukkan blok template kartu material baris 171 s/d 190:

```html
<!-- KUTIPAN KODE catalog.js (Baris 171 - 190) -->
<div class="item-meta-grid">
  <div class="meta-item">
    <label>SOH PADA RAK</label>
    <span class="soh-qty" style="color: ${sohColor} !important;">${soh} ${unit}</span>
    <small style="font-size: 10px; color: ${sohColor}; font-weight: 700;">${sohStatusText}</small>
  </div>
  <div class="meta-item">
    <label>LOKASI BINLOC</label>
    <span><i class="fa-solid fa-location-dot" style="color: #0284c7; font-size: 0.9rem;"></i> ${binloc}</span>
    <!-- [TITIK DUPLIKASI 1]: Baris 180 -->
    <small style="font-size: 10px; color: #64748b;" title="${bidang}">Bid: ${bidang}</small>
  </div>
</div>

<div style="margin-top: 8px; padding: 6px 10px; background-color: #f8fafc; border-left: 3px solid #0284c7; border-radius: 4px; font-size: 11px; color: #334155; display: flex; justify-content: space-between; gap: 8px;">
  <div><strong>Kondisi:</strong> <span style="color: #10b981; font-weight: bold;">${kondisi}</span></div>
  <!-- [TITIK RESMI 2]: Baris 186-188 -->
  <div style="text-align: right; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${bidang}">
    <strong>Bidang:</strong> <span style="color: #0284c7; font-weight: bold;">${bidang}</span>
  </div>
</div>
```

### 2.2 Analisis Ketergantungan (Dependency Audit)
- **Asal Usul:** Baris 180 sebelumnya merupakan sisa penempatan teks lawas `<small>Kat: ${category}</small>`. Ketika `category` dialihkan menjadi `bidang`, teks tersebut berubah menjadi `Bid: ${bidang}`, sehingga terjadi tumpang-tindih visual dengan baris 187 yang merupakan wadah utama informasi bidang.
- **Pemeriksaan Fungsi Pencarian:** Logika live search di baris 80–84 memeriksa `item.bidang` langsung dari memori JavaScript (*data model*), bukan membaca dari elemen DOM `<small>`.
- **Pemeriksaan CSS Layout:** Kelas `.meta-item` menggunakan `display: flex; flex-direction: column`. Menghapus elemen `<small>` di baris 180 tidak merusak tinggi kartu, bahkan membuat tampilan kolom `LOKASI BINLOC` menjadi lebih lapang, proporsional, dan fokus pada nomor rak.
- **Rekomendasi Pembersihan:** Baris 180 dapat dihapus sepenuhnya, atau diganti dengan penanda status rak yang lebih berguna, misalnya: `<small style="font-size: 10px; color: #0284c7;"><i class="fa-solid fa-layer-group"></i> ${unitKerja}</small>` atau dibiarkan kosong agar badge ikon lokasi terlihat elegan dan rapi.

---

## 3. BAGIAN B: AUDIT TITIK HOOK SUBMIT TANDA TANGAN & POLA KOORDINAT BINLOC

### 3.1 Alur 4 Tahap Pengambilan Darurat pada `urgent_flow.js`
Alur modal pengambilan darurat terdiri dari **4 tahap berurutan**:
1. **Tahap 1 (Form Kebutuhan):** Mengisi nama pemohon, memilih helper gudang, jumlah barang yang diambil, dan bidang/keperluan (`window.handleUrgentFormSubmit()`).
2. **Tahap 2 (Tanda Tangan Pemohon):** Pemohon membubuhkan tanda tangan digital di canvas modal `#sigUserModal` (`window.submitUserSignature()`).
3. **Tahap 3 (Tanda Tangan Helper - Final Submit):** Helper gudang membubuhkan tanda tangan digital di canvas modal `#sigHelperModal` (`window.submitHelperSignature()`).
4. **Tahap 4 (Slip Pengambilan / Receipt):** Modal bukti pengambilan barang siap cetak ditampilkan ke layar (`window.renderSlipModal()`).

### 3.2 Titik Hook Submit Terakhir (*The Exact Trigger Point*)
Titik eksekusi akhir berada pada berkas [`frontend/features/urgent_flow.js`](file:///d:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/frontend/features/urgent_flow.js) di fungsi **`window.submitHelperSignature`** (Baris 279 s/d 380).

Secara spesifik, tepat di antara **Baris 347 dan 354**:
```javascript
// urgent_flow.js (Baris 344 - 367)
if (!window.transactionLogs) window.transactionLogs = [];
window.transactionLogs.unshift(newLog);

// -------------------------------------------------------------
// >>> TITIK HOOK IDEAL SMART PICK-TO-LIGHT <<<
// Pada titik ini, newLog sudah memuat:
// - newLog.tx_code      : "TX-849201"
// - newLog.stock_code   : "1328"
// - newLog.item_name    : "ELECTRODE, WELDING"
// - newLog.binloc       : "020307" (Lokasi Rak Target)
// - newLog.qty          : 2
// - newLog.user_name    : "Rahmat Santoso"
// - newLog.bidang       : "Mesin 1"
// -------------------------------------------------------------

// Background Sync ke server.py
if (window.API && typeof window.API.takeItemUrgent === 'function') {
  window.API.takeItemUrgent({ ... });
}
```

### 3.3 Bedah Pola Kode `Lokasi Rak` (`binloc`) pada `Data Master.xlsx`
Analisis terhadap seluruh **5.340 SKU dengan stok aktif (`SOH > 0`)** menghasilkan klasifikasi pola koordinat sebagai berikut:

| Pola Kode Rak | Jumlah SKU | Proporsi | Contoh Nilai | Cara Penerjemahan Koordinat Fisik & Visual |
| :--- | :---: | :---: | :--- | :--- |
| **Numerik 6 Digit (`RRLLSS`)** | **2.342 SKU** | **43,86%** | `020307`, `070308`, `060309`, `010104` | Format paling terstruktur: <br/>• `02` = Rak Nomor 02 <br/>• `03` = Tingkat/Level 03 <br/>• `07` = Slot/Kompartemen 07 <br/>*Sangat ideal untuk pemetaan langsung ke indeks LED strip!* |
| **Kode Lantai 2 / Bay (`L2...`)** | **1.365 SKU** | **25,56%** | `L2A407`, `L2L507`, `L2X20201`, `L2.M30703` | Lokasi Lantai 2 Mezzanine: <br/>• `L2` = Area Lantai 2 <br/>• Huruf (`A`, `L`, `M`, `X`) = Baris Rak <br/>• Digit (`407`) = Bay 4, Slot 07 |
| **Panel Cabinet Box (`PCB...`)** | **608 SKU** | **11,39%** | `PCB 080306`, `PCB 080305`, `PCB 070405` | Rak Komponen Presisi / Elektronik: <br/>• `PCB` = Lemari Instrumen <br/>• `08` = Kolom, `03` = Baris, `06` = Laci |
| **Lemari / Cabinet (`CABINET...`)** | **143 SKU** | **2,68%** | `CABINET A13`, `LEMARI A3`, `CABINET B1` | Lemari Tertutup / B3: <br/>• Blok Huruf + Nomor Rak |
| **Area Curah / Terbuka** | **42 SKU** | **0,79%** | `GUDANG KIMIA`, `GUDANG OLI`, `TANGKI HSD` | Area Khusus / Gudang Kimia Pembangkit |
| **Pola Lainnya (Alfanumerik)** | **840 SKU** | **15,72%** | `AL 0502`, `2 LANTAI`, `II.06.01` | Format gudang Unit 9 & penamaan alternatif |
| **TOTAL** | **5.340 SKU** | **100%** | | |

---

## 4. BAGIAN C: RANCANG BANGUN ARSITEKTUR SMART PICK-TO-LIGHT

Sistem dirancang dengan arsitektur **Hybrid Cyber-Physical System (Digital Twin + Physical IoT Controller)** yang menghubungkan dasbor web lokal dengan lampu rak cerdas melalui jaringan intranet lokal tanpa internet luar (100% air-gapped).

### 4.1 Diagram Alir Sistem (End-to-End Sequence Diagram)

```mermaid
sequenceDiagram
    autonumber
    actor User as Pemohon / Helper
    participant UI as Web Dashboard (Browser)
    participant Srv as Local Server (server.py :8090)
    participant DT as Digital Twin (UI Overlay)
    participant ESP as IoT Controller (ESP32)
    participant LED as Lampu Rak (WS2812B)
    actor Ack as Helper di Rak Fisik

    User->>UI: Submit Tanda Tangan Terakhir (Helper)
    UI->>UI: Potong Stok Lokal & Simpan Transaksi (IndexedDB)
    
    par Non-blocking Background Trigger
        UI->>Srv: POST /api/pick-to-light/trigger {txCode, stockCode, binloc, itemName}
        Srv->>Srv: Parse Koordinat & Set State Active Light
        Srv-->>UI: 200 OK {status: "ACTIVE", rack: "Rak 02", led_index: 7}
        UI->>DT: Tampilkan Panel Melayang "Lampu Rak 02 Menyala!" (Animasi Glow)
    and Cetak Bukti Slip
        UI->>User: Munculkan Modal Struk Pengambilan (Receipt Slip)
    end

    loop Polling Status ESP32 (Tiap 500ms)
        ESP->>Srv: GET /api/pick-to-light/status
        Srv-->>ESP: {active: true, led_index: 7, color: [0, 132, 199]}
        ESP->>LED: Nyalakan LED #7 Warna Cyan & Beep Buzzer 100ms
    end

    alt Opsi A: Pemadaman via Tombol Fisik di Rak
        Ack->>ESP: Tekan Tombol Push Button di Rak
        ESP->>LED: Matikan Seluruh LED
        ESP->>Srv: POST /api/pick-to-light/turn-off {txCode, source: "HARDWARE_BUTTON"}
        Srv-->>ESP: 200 OK
        Srv->>DT: State Status Berubah -> Idle (Panel UI Menutup Otomatis)
    else Opsi B: Pemadaman via Tombol Dashboard UI
        User->>UI: Klik Tombol "Barang Selesai Diambil / Matikan Lampu"
        UI->>Srv: POST /api/pick-to-light/turn-off {source: "UI_DASHBOARD"}
        Srv->>DT: Tutup Panel Digital Twin
        ESP->>Srv: GET /api/pick-to-light/status -> {active: false}
        ESP->>LED: Matikan LED
    else Opsi C: Auto-Timeout Pengaman (300 Detik)
        Srv->>Srv: Waktu Aktif > 300 detik -> Set status IDLE otomatis
        Srv->>DT: Tutup Panel Digital Twin
        ESP->>LED: Matikan LED
    end
```

---

### 4.2 Spesifikasi API Backend (`server.py` Localhost)

Untuk mendukung sistem ini, pada backend lokal `server.py` dirancang 3 endpoint RESTful yang sangat ringan tanpa modul pihak ketiga (*pure Python standard library*):

#### 1. `POST /api/pick-to-light/trigger`
- **Fungsi:** Menerima sinyal aktivasi saat tanda tangan terakhir di-submit.
- **Request Body:**
  ```json
  {
    "txCode": "TX-849201",
    "stockCode": "1328",
    "itemName": "ELECTRODE, WELDING",
    "binloc": "020307",
    "qty": 2,
    "userName": "Rahmat Santoso"
  }
  ```
- **Response Body:**
  ```json
  {
    "success": true,
    "active": true,
    "txCode": "TX-849201",
    "coordinate": {
      "rack": "Rak 02",
      "level": "Level 03",
      "slot": "Slot 07",
      "zone": "Gudang Utama",
      "led_index": 7
    },
    "color": [0, 132, 199],
    "message": "Pick-to-light activated for Rak 02 / Level 03 / Slot 07"
  }
  ```

#### 2. `GET /api/pick-to-light/status`
- **Fungsi:** Endpoint ringan yang di-poll oleh kontroler ESP32 setiap 500–1000 milidetik dan dasbor web saat mode aktif.
- **Response Body:**
  ```json
  {
    "active": true,
    "txCode": "TX-849201",
    "stockCode": "1328",
    "itemName": "ELECTRODE, WELDING",
    "binloc": "020307",
    "rack": "Rak 02",
    "level": "Level 03",
    "slot": "Slot 07",
    "led_index": 7,
    "color": [0, 132, 199],
    "duration_seconds": 12,
    "expires_in": 288
  }
  ```

#### 3. `POST /api/pick-to-light/turn-off`
- **Fungsi:** Memadamkan lampu dan mengembalikan state ke `IDLE`.
- **Request Body:**
  ```json
  {
    "txCode": "TX-849201",
    "source": "HARDWARE_BUTTON" // atau "UI_DASHBOARD" / "TIMEOUT"
  }
  ```
- **Response Body:**
  ```json
  {
    "success": true,
    "active": false,
    "message": "Pick-to-light deactivated"
  }
  ```

---

### 4.3 Desain Lapisan Digital Twin (Visualizer di Web Dashboard)

Agar penguji/dosen pada sidang Capstone dapat melihat fungsi lampu rak untuk **seluruh 5.340 SKU** secara langsung di layar monitor (meskipun alat fisik hanya mewakili 1 rak percontohan):

1. **Floating Real-time Toast/Badge di Header Dasbor:**
   - Saat lampu menyala, di pojok kanan atas muncul kartu animasi *Pulsing Glow*:
     ```
     ┌──────────────────────────────────────────────────────────────┐
     │ 💡 SISTEM PICK-TO-LIGHT AKTIF: RAK 02 - LEVEL 03 - SLOT 07   │
     │ Barang: ELECTRODE, WELDING (2 PCS) | Binloc: 020307          │
     │ [ Tombol: Selesai Ambil / Matikan Lampu ] [ Tampilkan Denah ]│
     └──────────────────────────────────────────────────────────────┘
     ```
2. **Modal 2D Interactive Rack Grid (Digital Twin):**
   - Menampilkan visualisasi rak gudang berpetak (misal Rak 01 s/d Rak 10, tiap rak memiliki 4 tingkat dan 8 slot).
   - Kotak slot yang ditargetkan (misal Rak 02, Tingkat 3, Slot 7) akan menyala terang berkedip warna Cyan (`#0284c7`) dengan ikon panah pemandu yang dinamis.
   - Slot lain yang kosong tampil abu-abu tenang, menciptakan efek visual industri modern (Industry 4.0).

---

### 4.4 Blueprint Perangkat Keras IoT (Hardware Architecture)

#### A. Komponen yang Direkomendasikan (Efektif, Handal & Ekonomis)
| Komponen | Spesifikasi Teknis | Estimasi Biaya | Fungsi dalam Sistem |
| :--- | :--- | :---: | :--- |
| **ESP32 DevKit V1** | 30/38 Pin, Wi-Fi 2.4 GHz, 240MHz, 520KB SRAM | ~Rp 55.000 | Otak kontroler IoT, menangani komunikasi Wi-Fi HTTP client & kontrol sinyal LED |
| **WS2812B Addressable LED Strip** | 5V DC, 30/60 LEDs per meter, Individual Addressable RGB | ~Rp 45.000 / meter | Menyalakan lampu tepat di slot rak barang (1 LED per slot kompartemen) |
| **Tactile Push Button** | Push button 12x12mm + cap | ~Rp 3.000 | Tombol konfirmasi fisik di sisi rak untuk mematikan lampu saat barang selesai diambil |
| **Resistor & Kabel Jumper** | Resistor 330Ω & 10kΩ + breadboard/PCB mini | ~Rp 10.000 | Proteksi jalur data LED strip dan pull-up tombol |
| **Buzzer Piezo 5V (Opsional)** | Active Buzzer 5V | ~Rp 5.000 | Memberikan bunyi *beep* 100ms penanda bahwa lampu pemandu telah menyala |
| **Power Supply 5V 2A** | Adaptor 5V DC atau Charger HP USB | ~Rp 25.000 | Sumber daya independen untuk ESP32 dan LED strip |
| **TOTAL BIAYA PROTOKOL IoT** | | **± Rp 140.000** | *Sangat terjangkau untuk skala proyek Capstone mahasiswa* |

#### B. Skema Rangkaian (Pinout Diagram)
```
          ┌──────────────────────────────────┐
          │         ESP32 DEVKIT V1          │
          │                                  │
          │  [GPIO 18] ───[330Ω]──────────── Data In WS2812B LED Strip
          │  [GPIO 4]  ───[Push Button]───── GND (Internal Pull-Up)
          │  [GPIO 19] ───[Active Buzzer]─── GND
          │                                  │
          │  [VIN 5V]  ───────────────────── +5V Power Supply External
          │  [GND]     ───────────────────── GND Power Supply External
          └──────────────────────────────────┘
```

#### C. Logika Pemetaan `Binloc` ke Nomor LED (`led_index`)
Pada kontroler prototipe fisik (misal rak 3 tingkat x 4 slot = 12 slot fisik):
```cpp
// Contoh algoritma di ESP32 / Backend:
int calculateLedIndex(String binloc) {
  // Jika format numerik 6 digit '020307':
  // Rak = binloc.substring(0, 2);
  // Level = binloc.substring(2, 4).toInt();
  // Slot = binloc.substring(4, 6).toInt();
  // Untuk prototipe 12 LED:
  int slot = binloc.substring(4, 6).toInt();
  return (slot - 1) % 12; // Menghasilkan indeks 0 s/d 11
}
```

#### D. Penanganan Kondisi Khusus (2 Pengambilan Darurat Beruntun)
Jika terjadi 2 pengambilan darurat dalam selang waktu berdekatan:
1. **Diferensiasi Warna LED:**
   - Pengambilan 1 (User A): Warna **Cyan Blue** (`#0284c7` / RGB `[0, 132, 199]`)
   - Pengambilan 2 (User B): Warna **Emerald Green** (`#10b981` / RGB `[16, 185, 129]`)
2. **Antrean Multi-Slot:**
   ESP32 menyalakan kedua LED slot secara bersamaan sesuai warna masing-masing.
3. **Selektivitas Pemadaman:**
   Ketika tombol pada Rak A ditekan, hanya slot A yang padam, sedangkan slot B tetap menyala hingga diambil oleh User B.

---

## 5. RENCANA IMPLEMENTASI BERTAHAP (PROPOSAL ZERO-REGRESSION)

> **PENTING:** Seluruh tahapan di bawah ini murni merupakan usulan teknis terstruktur dan **belum akan dieksekusi** sebelum mendapatkan konfirmasi/persetujuan dari pengguna.

### Fase 1: Pembersihan Tampilan Duplikasi Bidang di Tab Katalog
- **Berkas yang Dimodifikasi:** [`frontend/features/catalog.js`](file:///d:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/frontend/features/catalog.js) (Baris 180).
- **Aksi:** Menghapus badge `<small>Bid: ${bidang}</small>` di bawah `binloc` sehingga informasi bidang hanya tertera satu kali secara jelas dan rapi di baris bawah kartu.

### Fase 2: Implementasi Endpoint Backend Pick-to-Light di `server.py`
- **Berkas yang Dimodifikasi:** [`backend/server.py`](file:///d:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/backend/server.py).
- **Aksi:** Menambahkan handler untuk `POST /api/pick-to-light/trigger`, `GET /api/pick-to-light/status`, dan `POST /api/pick-to-light/turn-off`.
- **Karakteristik:** 100% aman, data disimpan di variabel memori `active_light_state` sehingga server lokal tetap super cepat dan ringan.

### Fase 3: Integrasi Hook pada `urgent_flow.js` & Komponen Digital Twin UI
- **Berkas yang Dimodifikasi:** [`frontend/features/urgent_flow.js`](file:///d:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/frontend/features/urgent_flow.js) dan [`frontend/index.html`](file:///d:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/frontend/index.html).
- **Aksi:**
  1. Pada fungsi `window.submitHelperSignature`, tambahkan panggilan non-blocking `window.API.triggerPickToLight(txData)`.
  2. Tambahkan komponen visual floating badge di sudut atas dasbor yang menampilkan status lampu rak yang menyala dan tombol matikan lampu.

### Fase 4: Penyediaan Firmware Contoh ESP32 (Arduino C++)
- **Berkas Baru:** Menyediakan berkas skrip siap-flash `iot_firmware/esp32_pick_to_light.ino` di dalam proyek yang siap di-upload ke mikrokontroler ESP32 menggunakan Arduino IDE.

---
*Laporan investigasi dan perancangan arsitektur ini disusun secara 100% read-only tanpa memodifikasi satu pun berkas kode aplikasi.*

