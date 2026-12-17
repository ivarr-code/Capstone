@echo off
title Capstone Smart Warehouse Dashboard Server
color 0b
echo ============================================================
echo   CAPSTONE SMART WAREHOUSE DASHBOARD - LOCALHOST SERVER
echo ============================================================
echo.
echo [1/3] Memeriksa port 8090...
for /f "tokens=5" %%p in ('netstat -aon ^| findstr :8090 ^| findstr LISTENING') do (
    echo Menghentikan proses lama PID %%p yang menggunakan port 8090...
    taskkill /F /PID %%p >nul 2>&1
)
echo.
echo [2/3] Memastikan aturan Windows Firewall Port 8090...
netsh advfirewall firewall add rule name="Capstone_PTL_8090" dir=in action=allow protocol=TCP localport=8090 profile=any >nul 2>&1
echo.
echo [3/3] Menjalankan server backend lokal di port 8090...
echo   -> Local Browser : http://localhost:8090
echo   -> ESP32 Polling : http://192.168.137.1:8090/api/pick-to-light/status
echo   -> Direct USB    : COM7 (Auto Dual-Channel Serial Bridge)
echo   -> Test URL      : http://192.168.137.1:8090/api/pick-to-light/test
echo.
python backend\server.py
pause

