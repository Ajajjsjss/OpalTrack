# OpalTrack — Bildschirmzeit & Fokus-Tracker für Windows

**OpalTrack** ist eine elegante Windows-Desktop-App im **Opal Focus × Dark Liquid Glass** Design, die deine PC-Nutzung automatisch und 100 % lokal trackt – welche Apps, wie viele Stunden, welche Webseiten, dein Fokus-Score und persönliche Tageslimits.

## Features

- **Automatisches App-Tracking (Windows)** — Misst das aktive Fenster mit minimaler CPU-Last (`src/main/win-helper.ps1`, keine nativen C++-Abhängigkeiten).
- **Webseiten-Tracking** — Erkennt Domains automatisch aus Browser-Fenstertiteln **und** liefert eine optionale **Manifest V3 Browser-Extension** (`browser-extension/`) für 100 % exakte Domains in Chrome, Edge, Brave, Opera & Vivaldi.
- **Opal Deep-Focus Timer & Tageslimits** — Animierter Ring-Timer (15 / 25 / 45 / 60 / 90 Min.), App-/Webseiten-/Kategorie-Limits mit Windows-Benachrichtigungen bei 80 % & 100 %.
- **Berichte & Exporte** — 7-Tage- & 30-Tage-Verlauf, Kategorien-Donut, Aktivitäts-Heatmap, **CSV-** & **JSON-Backup-Export**.
- **Windows-Integration** —
  - **Autostart mit Windows** (umschaltbar in den Einstellungen)
  - **System-Tray Icon** neben der Uhr (läuft leise im Hintergrund weiter)
  - **Inaktivitätserkennung (Idle)** — pausiert automatisch ohne Maus/Tastatur
  - **Inkognito-Schutz** — ignoriert private Browser-Fenster
  - **Custom Icon** (`assets/icon.ico` in 7 Auflösungen bis 256×256)
- **Opal Dark Liquid Glass UI** — 5 Akzent-Themes (*Opal, Arctic, Emerald, Amber, Pearl*), wählbare Glas-Intensität und Schnellsuche (`Strg + K`).
- **100 % Privat & Lokal** — Alle Daten bleiben in `%APPDATA%\OpalTrack\opaltrack-data.json` (atomar gespeichert mit automatischem `.bak`-Backup).

## Schnellstart (Windows)

### Option 1: Fertige `.exe` bauen (1-Klick)
1. Stelle sicher, dass [Node.js](https://nodejs.org/) (v20+) installiert ist.
2. Doppelklick auf **`build-windows.bat`**.
3. Im Ordner **`dist\`** findest du:
   - `OpalTrack-1.0.0-x64.exe` (Windows-Installer mit Desktop- & Startmenü-Verknüpfung)
   - `OpalTrack-1.0.0-x64-portable.exe` (Portable Version ohne Installation)

### Option 2: Direkt starten (Entwickler)
```bash
npm install
npm start
```

### Option 3: Browser-Vorschau der UI
```bash
npm run preview
# Öffne http://127.0.0.1:4173
```

## Browser-Extension installieren (für exakte Webseiten)
1. Öffne `chrome://extensions` oder `edge://extensions`.
2. Aktiviere oben rechts den **Entwicklermodus**.
3. Klicke auf **Entpackte Erweiterung laden** und wähle den Ordner `browser-extension/` (oder klicke in OpalTrack unter *Einstellungen → Extension-Ordner öffnen*).

## Tests ausführen
```bash
npm test
```
