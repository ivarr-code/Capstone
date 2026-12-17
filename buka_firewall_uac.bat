@echo off
title Buka Firewall TCP Port 8090 Capstone
echo ============================================================
echo   MEMBUKA PORT 8090 DI WINDOWS DEFENDER FIREWALL
echo ============================================================
echo.
powershell -Command "Start-Process powershell -Verb RunAs -ArgumentList '-NoProfile -Command New-NetFirewallRule -DisplayName ''Capstone_PTL_8090'' -Direction Inbound -LocalPort 8090 -Protocol TCP -Action Allow -Profile Any -ErrorAction SilentlyContinue; Write-Host ''[SUKSES] Port 8090 Windows Firewall Berhasil Dibuka!'' -ForegroundColor Green; Start-Sleep -Seconds 3'"
echo Perintah elevasi UAC telah dikirimkan ke layar Windows.
echo Silakan klik 'Yes' jika jendela persetujuan Administrator muncul.
echo.
pause

