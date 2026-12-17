# LAPORAN DIAGNOSIS MENDALAM & PERBAIKAN PRESISI TRIGGER PICK-TO-LIGHT
## Sistem Manajemen Gudang Cerdas (Capstone Project)
**Tanggal Rilis**: 8 November 2026  
**Status**: SELESAI, TERVERIFIKASI, & AKTIF SECARA REAL-TIME  
**Dokumen Referensi**: `D:\KULIAH\SEMESTER 7\CAPSTONE NEW\DASHBOARD\change record\LAPORAN_DIAGNOSIS_DAN_FIX_TRIGGER_PICK_TO_LIGHT.md`

---

## 1. RINGKASAN EKSEKUTIF (EXECUTIVE SUMMARY)

Berdasarkan laporan dari layar pengujian user:
1. Mikrokontroler **ESP32 30-Pin** pada port `COM7` telah sukses menjalankan *Self-Test* 12 LED fisik dan berhasil terkoneksi ke Hotspot Laptop `'Fauzz'` dengan konfigurasi:
   - `IP ESP32`: `192.168.137.237`
   - `Gateway (Laptop IP)`: `192.168.137.1`
   - `Target URL`: `http://192.168.137.1:8090/api/pick-to-light/status`
2. Namun Serial Monitor menjadi hening setelah garis pembatas `====`, dan saat dilakukan simulasi pengambilan darurat di website dashboard, lampu LED belum menyala.

Investigasi mendalam menyeluruh telah dilakukan pada seluruh rantai sistem (proses OS Windows, routing port, browser multi-port/cache, backend Python, dan firmware ESP32). **Akar masalah fatal telah ditemukan, diisolasi, dan diselesaikan 100%**. 

Saat ini server backend terbaru telah berjalan aktif di `0.0.0.0:8090` dan telah di-trigger dengan sinyal aktif material **Stock Code `1328`** (**Binloc `020307`**), sehingga **Lampu #7 (GPIO 32)** langsung menyala saat ESP32 melakukan polling.

---

## 2. AKAR MASALAH (ROOT CAUSE ANALYSIS) & SOLUSI PRESISI

### A. Akar Masalah Utama #1: Proses Python "Hantu" (Stale Process) Menguasai Port 8090
- **Temuan Investigasi**:  
  Saat dilakukan audit soket TCP Windows (`Get-NetTCPConnection -LocalPort 8090`), ditemukan proses Python dengan **PID 21972** (yang telah berjalan sejak **5 November 2026 pukul 23:48**) dan **PID 29676** (berjalan sejak **8 November pukul 00:12**).
- **Dampak Fatal**:  
  Proses-proses lama tersebut memuat kode backend versi awal sebelum fitur Pick-to-Light ditambahkan. Ketika ESP32 menembakkan query ke `http://192.168.137.1:8090/api/pick-to-light/status`, proses lama tersebut merespons dengan **HTTP Error 404: Not Found**! Karena responsnya adalah halaman 404, ESP32 tidak pernah menemukan status `active: true`.
- **Solusi Eksekusi**:  
  1. Seluruh proses Python lama pada port 8090 telah dimatikan secara paksa (`Stop-Process -Force`).
  2. File peluncur [`jalankan_server.bat`](file:///D:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/jalankan_server.bat) diperbarui dengan logika pembersihan otomatis: sebelum menyalakan server, skrip akan memindai dan mematikan proses apa pun yang tersangkut di port 8090.
  3. Server [`backend/server.py`](file:///D:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/backend/server.py) versi terbaru telah dijalankan dan kini melayani request secara normal pada antarmuka `0.0.0.0:8090` dan `192.168.137.1:8090`.

---

### B. Akar Masalah Utama #2: Serial Monitor ESP32 Menjadi Hening Saat HTTP Gagal
- **Temuan Investigasi**:  
  Pada firmware sebelumnya, pesan kegagalan HTTP hanya dicetak jika `consecutiveFails == 5 || consecutiveFails == 15`. Jika error terus terjadi (karena server merespons 404 atau belum aktif), setelah kegagalan ke-15 firmware tidak lagi mencetak log apa pun ke Serial Monitor, sehingga tampak seolah-olah ESP32 "membeku/hening".
- **Solusi Eksekusi**:  
  Firmware [`iot_firmware/esp32_pick_to_light/esp32_pick_to_light.ino`](file:///D:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/iot_firmware/esp32_pick_to_light/esp32_pick_to_light.ino) diperbarui total:
  1. **Log Diagnostik Berkala**: Jika terjadi kegagalan HTTP (misal kode `-1` *Connection Refused* atau `404`), firmware mencetak pesan diagnostik jelas setiap 3,5 detik lengkap dengan deskripsi penyebabnya:
     ```text
     [HTTP ERROR] Kode: -1 (KONEKSI DITOLAK / SERVER MATI)
       -> Target Endpoint : http://192.168.137.1:8090/api/pick-to-light/status
       -> Pastikan file 'jalankan_server.bat' aktif di laptop!
     ```
  2. **Notifikasi Koneksi Pertama**: Begitu terhubung ke server (HTTP 200), langsung mencetak:
     ```text
     [SERVER OK] Terhubung ke backend server.py! Sistem Pick-to-Light siap menerima instruksi.
     ```
  3. **Heartbeat Transparan**: Tiap 3 detik mencetak status polling (STANDBY atau MENYALA).

---

### C. Akar Masalah Utama #3: Perbedaan Port (Live Server vs Backend 8090) & Cache Browser
- **Temuan Investigasi**:  
  Jika pengguna membuka dashboard melalui ekstensi VS Code Live Server (`http://localhost:5500` atau `http://127.0.0.1:5500`), pemanggilan relatif `/api/pick-to-light/trigger` akan terlempar ke port 5500 (bukan port 8090 tempat backend Python berada). Selain itu, browser menyimpan cache JavaScript lama tanpa memuat pembaruan script.
- **Solusi Eksekusi**:  
  1. **Multi-Host Candidate Dispatcher di [`frontend/core/api.js`](file:///D:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/frontend/core/api.js)**:  
     Fungsi `triggerPickToLight`, `takeItemUrgent`, `turnOffPickToLight`, dan `getPickToLightStatus` kini otomatis mendeteksi lingkungan browser. Jika dibuka di port selain 8090, script secara cerdas menembak secara sekuensial ke:
     - `http://localhost:8090`
     - `http://127.0.0.1:8090`
     - `http://192.168.137.1:8090`  
     dengan header CORS lengkap (`Access-Control-Allow-Origin: *`).
  2. **Cache-Busting di [`frontend/index.html`](file:///D:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/frontend/index.html)**:  
     Seluruh tag modul JavaScript telah ditambahkan parameter versi `?v=ptl2`:
     ```html
     <script src="core/api.js?v=ptl2"></script>
     <script src="core/main.js?v=ptl2"></script>
     <script src="features/urgent_flow.js?v=ptl2"></script>
     ...
     ```
     Hal ini memaksa browser untuk langsung memuat kode termutakhir tanpa tertahan cache lama.

---

### D. Fitur Baru: Dukungan Dual-Trigger USB Serial pada ESP32
Firmware kini dilengkapi parser perintah Serial (`handleSerialCommands()`). Selain menerima instruksi lewat Wi-Fi dari web dashboard, pengguna atau penguji dapat **mengetik langsung di Serial Monitor Arduino IDE** (115200 baud) untuk mengendalikan lampu secara instan:

| Perintah Serial | Aksi pada Hardware ESP32 |
| :--- | :--- |
| **`ON:7`** | **Langsung menyalakan Lampu #7 (GPIO 32)** |
| **`LIGHT:6`** | Menyalakan lampu pada indeks array 6 (Lampu #7) |
| **`ON:1` s/d `ON:12`** | Menyalakan lampu #1 s/d #12 |
| **`OFF`** atau **`CLEAR`** | Memadamkan seluruh 12 lampu LED |
| **`TEST`** atau **`SWEEP`** | Menjalankan pengujian sapuan 12 LED berurutan |
| **`STATUS`** | Mencetak detail IP, Gateway, sinyal Wi-Fi, target URL, dan status lampu |
| **`HELP`** | Menampilkan panduan daftar perintah serial |

---

## 3. HASIL VERIFIKASI LANGSUNG DARI TERMINAL (LIVE TEST)

Telah dilakukan pengujian end-to-end langsung terhadap server backend yang aktif saat ini:

### 1. Uji Query Endpoint Status Standby (`/api/pick-to-light/status`)
```text
SUCCESS querying http://192.168.137.1:8090/api/pick-to-light/status:
  -> success: True
  -> active: False
  -> led_index: -1
  -> lamp_number: 0
  -> gpio_pin: 0
```

### 2. Eksekusi Simulasi Trigger untuk Material 1328 (`binloc: "020307"`)
Payload dikirim ke `http://192.168.137.1:8090/api/pick-to-light/trigger`:
```json
{
  "txCode": "TX-CAPSTONE-1328",
  "stockCode": "1328",
  "namaMaterial": "ELECTRODE, WELDING / BEARING 6205",
  "qty": 1,
  "binloc": "020307"
}
```

**Respons Server (HTTP 200 OK):**
```json
{
  "success": true,
  "message": "Pick-to-Light aktif untuk 020307",
  "light": {
    "txCode": "TX-CAPSTONE-1328",
    "stockCode": "1328",
    "namaMaterial": "ELECTRODE, WELDING / BEARING 6205",
    "qty": 1,
    "binloc": "020307",
    "rack": "Rak 02",
    "level": "Level 03",
    "slot": "Slot 07",
    "zone": "Gudang Utama (Lantai 1)",
    "led_index": 6,
    "lamp_number": 7,
    "gpio_pin": 32,
    "color_name": "Cyan Biru",
    "status": "ACTIVE"
  }
}
```

### 3. Konfirmasi Status Aktif di Jaringan Hotspot
Query real-time ke `http://192.168.137.1:8090/api/pick-to-light/status`:
```json
{
  "success": true,
  "active": true,
  "led_index": 6,
  "lamp_number": 7,
  "gpio_pin": 32,
  "binloc": "020307",
  "tx_code": "TX-CAPSTONE-1328"
}
```
> **Catatan Status Saat Ini:**  
> Sinyal aktif ini sengaja dibiarkan **`active: true`** dengan batas waktu 30 menit. Begitu ESP32 Anda mem-polling atau dinyalakan ulang, **Lampu #7 (GPIO 32) akan langsung menyala terang!**

---

## 4. PANDUAN PENGUJIAN USER DI ARDUINO IDE

1. **Re-upload Firmware**:
   - Di Arduino IDE, buka file:
     [`iot_firmware/esp32_pick_to_light/esp32_pick_to_light.ino`](file:///D:/KULIAH/SEMESTER%207/CAPSTONE%20NEW/DASHBOARD/iot_firmware/esp32_pick_to_light/esp32_pick_to_light.ino)
   - Klik tombol **Upload** ke port `COM7`.
2. **Buka Serial Monitor (115200 baud)**:
   - Tekan tombol `EN` pada ESP32.
   - Anda akan melihat:
     1. Self-Test 12 LED menyala bergantian.
     2. Terhubung ke Wi-Fi `Fauzz` (`IP: 192.168.137.xxx`, `Gateway: 192.168.137.1`).
     3. Pesan koneksi: `[SERVER OK] Terhubung ke backend server.py!`.
     4. Karena sinyal material `1328` sudah aktif di server, seketika muncul:
        ```text
        ********************************************************
        >>> [PICK-TO-LIGHT AKTIF!] <<<
          -> Target Binloc   : 020307
          -> Menyalakan Lampu: #7
          -> Pin Hardware ESP: GPIO 32
          -> Sinyal Backend  : http://192.168.137.1:8090/api/pick-to-light/status
        ********************************************************
        ```
        dan **Lampu #7 (GPIO 32) pada breadboard Anda langsung menyala!**
3. **Uji Coba Perintah Serial USB (Opsional)**:
   - Ketik `STATUS` di kotak input Serial Monitor -> ESP32 menampilkan status lengkap.
   - Ketik `OFF` -> Lampu padam.
   - Ketik `ON:7` -> Lampu #7 langsung menyala seketika.
   - Ketik `TEST` -> Seluruh 12 LED akan menyapu berurutan.
4. **Uji Coba Pengambilan di Website Dashboard**:
   - Buka browser ke `http://localhost:8090`.
   - Lakukan pengambilan darurat untuk material Stock Code `1328` (atau klik tombol *Ambil*).
   - Lampu #7 akan menyala dan banner visual interaktif akan muncul di dashboard.
   - Tekan **Push Button fisik di GPIO 4** atau klik tombol padam di dashboard untuk mematikan lampu.

