# Capstone Smart Warehouse Dashboard

Website Sistem Informasi Manajemen Inventori & Monitoring Pengeluaran Material Emergency berbasis **Laravel 11 MVC** dengan antarmuka interaktif 4 tab, katalog 25.820 SKU (`SOH > 0`), tanda tangan digital ganda, cetak slip A4, visualisasi data analitik, serta fitur pendukung **Denah Alir SVG (Digital Twin)** dan **Pick-to-Light ESP32** (maket 5 rak aktif: Rak 05–09).

---

## Struktur Folder Proyek

```text
DASHBOARD/
├── laravel_app/         # Aplikasi utama Laravel 11 MVC (Blade Views, Controllers, Models, Migrations, Seeders, REST API, public/)
├── frontend/            # Aset antarmuka web statis & konfigurasi pratinjau cloud (Vercel)
├── backend/             # Layanan jembatan serial USB COM7 & Cloud Relay (server.py)
├── iot_firmware/        # Firmware ESP32 DevKit V1 (esp32_pick_to_light/esp32_pick_to_light.ino) untuk maket 5 rak
├── database/            # Data katalog sampel & penyimpanan lokal (sample_items.json, shared_db.json)
├── data stock/          # Berkas referensi Excel Data Master
├── change record/       # Dokumentasi riwayat implementasi dan pengujian
├── jalankan_laravel_dan_iot.bat  # Skrip peluncur utama (Laravel Port 8000 + Serial Bridge)
├── jalankan_server.bat           # Skrip peluncur alternatif ringan (Port 8090)
└── vercel.json                   # Konfigurasi deployment pratinjau statis Vercel
```

---

## Fitur Utama (4 Tab Dashboard)

1. **Cari & Ambil Barang**: Pencarian instan katalog material (hanya menampilkan stok tersedia `SOH > 0`), filter lokasi rak (`05`–`09` dan `Khusus Rak Maket`), filter bidang & unit gudang, serta alur pengambilan 4 langkah (Form Pengambilan, Tanda Tangan Digital Pemohon, Tanda Tangan Digital Helper, dan Slip Serah Terima A4).
2. **Riwayat Ambil**: Tabel log transaksi pengeluaran material terurut terbaru, pencarian *real-time*, badge pemantauan status *Belum Terbit* / *Sudah Terbit*, tombol **Terbitkan IR**, **Cetak Slip**, **Batalkan Transaksi** (*rollback* SOH otomatis), serta **Ekspor Excel (`.xlsx`)**.
3. **Visualisasi Data**: Empat kartu ringkasan kesehatan stok (*Stok Aman*, *Stok Menipis*, *Stok Habis*, *Total SOH*) dan tiga grafik interaktif (*Chart.js*): Distribusi Stok per Bidang & Unit, Status Ketersediaan Stok, serta Tren Aktivitas Pengambilan Material.
4. **Data User & Upload Master**: Manajemen daftar pemohon/teknisi (*autocomplete* form pengambilan) dan fitur unggah berkas `Data Master.xlsx` untuk memperbarui katalog material secara langsung.
5. **Fitur Pendukung Pemandu Lokasi Rak**: Modal **Denah Penunjuk Arah Rak (SVG Floor Map)** interaktif yang terhubung opsional ke mikrokontroler ESP32 (`COM7`) dengan 5 rak aktif (`Rak 05`–`Rak 09`: LED 5mm + Active Buzzer 5V berkedip & berbunyi sinkron dalam siklus 1.150 ms).

---

## Panduan Instalasi & Menjalankan untuk Rekan Tim

### 1. Prasyarat
- **PHP 8.2+** (dengan ekstensi `pdo_sqlite`, `sqlite3`, `mbstring`, `openssl`, `fileinfo`) & **Composer** (misalnya via XAMPP).
- **Python 3.x** + `pyserial` (`pip install pyserial`) jika ingin mengoperasikan jembatan serial ESP32 (`COM7`).
- **Arduino IDE** (opsional) jika ingin mem-flash ulang firmware di `iot_firmware/esp32_pick_to_light/esp32_pick_to_light.ino`.

### 2. Setup Awal Setelah `git clone`
Folder `laravel_app/vendor/` dan berkas `laravel_app/.env` sengaja dikecualikan di `.gitignore`. Jalankan perintah berikut satu kali setelah melakukan clone:

```bash
git clone https://github.com/ivarr-code/Capstone.git
cd Capstone/laravel_app

# Salin konfigurasi environment & install dependensi PHP
copy .env.example .env
composer install
php artisan key:generate

# Buat basis data SQLite & jalankan migrasi + seeder awal
type nul > database\database.sqlite
php artisan migrate --seed
```

> Pastikan pada `laravel_app/.env` pengaturan basis data mengarah ke SQLite (`DB_CONNECTION=sqlite`).

### 3. Menjalankan Aplikasi Lokal

- **Cara Cepat (Windows — Rekomendasi):**
  Klik ganda `jalankan_laravel_dan_iot.bat` pada folder root proyek. Skrip akan menyalakan layanan jembatan serial (`backend/server.py`) dan peladen utama Laravel 11 MVC, lalu membuka:
  ```text
  http://127.0.0.1:8000
  ```
- **Menjalankan Manual via Terminal:**
  ```bash
  # Terminal 1 — Server Utama Laravel 11 MVC
  cd laravel_app
  php artisan serve --host=127.0.0.1 --port=8000

  # Terminal 2 (Opsional untuk maket ESP32 COM7)
  python backend/server.py
  ```

---

## Catatan Isolasi & Keamanan
- Seluruh penyimpanan basis data (`SQLite 3`, `IndexedDB CapstoneWarehouseDB`, dan kunci `localStorage` berawalan `capstone_*`) terisolasi penuh pada lingkungan pengembangan Capstone dan tidak terhubung ke sistem produksi/ERP eksternal.
- Berkas sensitif dan berat (`laravel_app/.env`, `laravel_app/vendor/`, `laravel_app/storage/logs/*.log`, `laravel_app/storage/framework/cache/*`, `node_modules/`, `__pycache__/`, `scratch/`) dikecualikan dari repositori melalui `.gitignore`.
