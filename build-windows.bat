@echo off
title OpalTrack — Windows Build
echo.
echo  ========================================
echo   OpalTrack - Windows Installer Builder
echo  ========================================
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo [FEHLER] Node.js wurde nicht gefunden. Bitte installiere Node.js 20+ von https://nodejs.org
  pause
  exit /b 1
)

echo [1/2] Installiere Abhaengigkeiten...
call npm install
if errorlevel 1 (
  echo [FEHLER] npm install fehlgeschlagen.
  pause
  exit /b 1
)

echo [2/2] Erstelle Windows-Installer (.exe) und Portable-Version...
call npm run dist:win
if errorlevel 1 (
  echo [FEHLER] Build fehlgeschlagen.
  pause
  exit /b 1
)

echo.
echo [FERTIG] Deine Windows-Dateien liegen im Ordner "dist\":
dir /b dist\*.exe
echo.
explorer dist
pause
