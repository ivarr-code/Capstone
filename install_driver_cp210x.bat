@echo off
title Install Driver CP210x ESP32 - Capstone Smart Warehouse
echo ======================================================================
echo   INSTALASI DRIVER SILICON LABS CP210x UNTUK PAPAN ESP32
echo ======================================================================
echo.
echo Papan ESP32 Anda telah terdeteksi menggunakan chip Silicon Labs CP2102!
echo Menjalankan wizard installer resmi CP210x...
echo.
echo Catatan: Jika muncul jendela konfirmasi Windows (UAC), klik "YES".
echo.

start "" "%~dp0cp210x_driver\CP210xVCPInstaller_x64.exe"

echo Installer sedang berjalan.
echo Ikuti wizard di layar: Klik "Next" hingga "Finish".
echo.
echo Setelah selesai, port COM (misal COM3/COM4) akan langsung muncul di:
echo Arduino IDE -> Menu "Tools" -> "Port".
echo ======================================================================
pause

