@echo off
title Buka Port 8090 Windows Firewall - Capstone Pick-to-Light
echo ======================================================================
echo   MEMBUKA PORT 8090 DI WINDOWS FIREWALL UNTUK ESP32
echo ======================================================================
echo.
netsh advfirewall firewall delete rule name="Capstone PickToLight 8090" >nul 2>&1
netsh advfirewall firewall add rule name="Capstone PickToLight 8090" dir=in action=allow protocol=TCP localport=8090 profile=any >nul 2>&1
if %errorlevel% neq 0 (
    echo Meminta izin Administrator UAC Windows...
    powershell -Command "Start-Process cmd -ArgumentList '/c netsh advfirewall firewall delete rule name=\"Capstone PickToLight 8090\" >nul 2>&1 & netsh advfirewall firewall add rule name=\"Capstone PickToLight 8090\" dir=in action=allow protocol=TCP localport=8090 profile=any & echo [SUKSES] Port 8090 Berhasil Dibuka! & timeout /t 3' -Verb RunAs"
) else (
    echo [SUKSES] Port TCP 8090 berhasil dibuka di Windows Firewall untuk semua profil!
)
echo.
echo ======================================================================
pause

