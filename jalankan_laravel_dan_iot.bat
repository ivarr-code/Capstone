@echo off
title Capstone Smart Warehouse - Laravel MVC + IoT Hardware Microservice
color 0b
echo ==============================================================================
echo   CAPSTONE SMART WAREHOUSE - HYBRID LARAVEL MVC & INDUSTRIAL IOT BRIDGE
echo ==============================================================================
echo.

:: 1. Setup PATH PHP & Composer
set "PATH=D:\xampp\php;%PATH%"

:: 2. Periksa dependensi PHP
where php >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] PHP executable tidak ditemukan! Pastikan D:\xampp\php\php.exe terpasang.
    pause
    exit /b 1
)

:: 3. Bersihkan port 8090 & port 8000 dari proses lama jika ada
echo [1/4] Memeriksa dan membebaskan Port 8090 & Port 8000...
for /f "tokens=5" %%p in ('netstat -aon ^| findstr :8090 ^| findstr LISTENING') do (
    echo   -> Menghentikan proses IoT lama PID %%p...
    taskkill /F /PID %%p >nul 2>&1
)
for /f "tokens=5" %%p in ('netstat -aon ^| findstr :8000 ^| findstr LISTENING') do (
    echo   -> Menghentikan proses Laravel lama PID %%p...
    taskkill /F /PID %%p >nul 2>&1
)

:: 4. Jalankan Python IoT Hardware Microservice (COM7 & Cloud Relay) di jendela terpisah
echo.
echo [2/4] Menjalankan Python IoT Microservice (COM7 + Cloud Relay) di Port 8090...
start "Capstone IoT Microservice (COM7 - Port 8090)" cmd /k "title Capstone IoT Microservice (Port 8090) && python -u backend\server.py"

:: 5. Buka Browser otomatis ke Laravel 8000
echo.
echo [3/4] Menyiapkan peluncuran browser ke dashboard Laravel MVC...
start "" cmd /c "timeout /t 3 /nobreak >nul && start http://127.0.0.1:8000"

:: 6. Jalankan Server Utama Laravel MVC di jendela ini
echo.
echo [4/4] Menjalankan Server Utama Laravel 11 MVC di Port 8000...
echo ==============================================================================
echo   DASHBOARD LARAVEL MVC  : http://127.0.0.1:8000
echo   IOT MICROSERVICE (COM7): http://127.0.0.1:8090
echo   CLOUD RELAY (VERCEL)   : https://ntfy.sh/capstone_ptl_pzan_8090_v1
echo ==============================================================================
echo Tekan [Ctrl + C] untuk menghentikan server Laravel.
echo.

cd /d "%~dp0laravel_app"
php artisan serve --host=0.0.0.0 --port=8000
pause

