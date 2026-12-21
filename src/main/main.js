/**
 * OpalTrack — Electron Main Process
 * Handles Windows lifecycle, Single Instance Lock, Tray, Autostart,
 * System Idle Detection, Browser Bridge, Notifications & IPC.
 */

const { app, BrowserWindow, Tray, Menu, ipcMain, Notification, powerMonitor, shell, dialog, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const { UsageStore } = require('./store');
const { BrowserBridge } = require('./browser-bridge');
const { LimitsMonitor } = require('./limits');
const { ActiveTracker } = require('./tracker');
const { SyncServer } = require('./sync-server');
const { checkForUpdate, downloadUpdate } = require('./updater');

const isDev = process.argv.includes('--dev');
const startHiddenArg = process.argv.includes('--hidden');

let mainWindow = null;
let tray = null;
let store = null;
let browserBridge = null;
let limitsMonitor = null;
let tracker = null;
let syncServer = null;
let latestLiveTick = null;
let isQuitting = false;
let lastTrayUpdateTs = 0;

// Ensure single running instance
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
  process.exit(0);
}

app.on('second-instance', () => {
  showMainWindow();
});

function formatShortDuration(sec) {
  const totalMin = Math.floor((sec || 0) / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h > 0) return `${h} Std. ${m} Min.`;
  return `${m} Min.`;
}

function getAssetPath(fileName) {
  return path.join(__dirname, '..', '..', 'assets', fileName);
}

function getExtensionPath() {
  if (process.resourcesPath) {
    const resExt = path.join(process.resourcesPath, 'browser-extension');
    if (fs.existsSync(resExt)) return resExt;
  }
  return path.join(__dirname, '..', '..', 'browser-extension');
}

function applyAutostart(enabled) {
  if (process.platform === 'win32' || process.platform === 'darwin') {
    try {
      app.setLoginItemSettings({
        openAtLogin: Boolean(enabled),
        openAsHidden: true,
        args: ['--hidden']
      });
    } catch (err) {
      console.warn('[OpalTrack] Autostart setting failed:', err.message);
    }
  }
}

function showNotification({ title, body }) {
  if (!Notification.isSupported()) return;
  try {
    const icon = nativeImage.createFromPath(getAssetPath('icon-128.png'));
    const notif = new Notification({
      title: title || 'OpalTrack',
      body: body || '',
      icon: icon.isEmpty() ? undefined : icon,
      silent: false
    });
    notif.on('click', () => showMainWindow());
    notif.show();
  } catch (err) {
    console.warn('[OpalTrack] Notification failed:', err.message);
  }
}

function createWindow() {
  const iconPath = process.platform === 'win32' ? getAssetPath('icon.ico') : getAssetPath('icon.png');
  const shouldStartHidden = startHiddenArg && store.data.settings.startMinimized;

  mainWindow = new BrowserWindow({
    width: 1260,
    height: 820,
    minWidth: 940,
    minHeight: 620,
    show: false,
    frame: false,
    backgroundColor: '#050507',
    icon: iconPath,
    title: 'OpalTrack',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    if (!shouldStartHidden) {
      mainWindow.show();
    }
  });

  mainWindow.on('close', event => {
    if (!isQuitting && store?.data?.settings?.closeToTray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  if (isDev) {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }
}

function showMainWindow() {
  if (!mainWindow) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function rebuildTrayMenu() {
  if (!tray) return;
  const paused = Boolean(store?.data?.settings?.trackingPaused);
  const today = store?.getDaySummary();
  const timeText = formatShortDuration(today?.totalSec || 0);

  const menu = Menu.buildFromTemplate([
    { label: `OpalTrack — Heute: ${timeText}`, enabled: false },
    { type: 'separator' },
    { label: 'Dashboard öffnen', click: () => showMainWindow() },
    {
      label: paused ? 'Tracking fortsetzen' : 'Tracking pausieren',
      click: () => {
        store.updateSettings({ trackingPaused: !paused });
        rebuildTrayMenu();
        mainWindow?.webContents.send('opal:settings-changed', store.data.settings);
      }
    },
    {
      label: 'Fokus-Sitzung starten',
      click: () => {
        showMainWindow();
        mainWindow?.webContents.send('opal:navigate', 'focus');
      }
    },
    { type: 'separator' },
    {
      label: 'Beenden',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);

  tray.setContextMenu(menu);
  tray.setToolTip(`OpalTrack • Heute: ${timeText}${paused ? ' (Pausiert)' : ''}`);
}

function createTray() {
  const icon = nativeImage.createFromPath(getAssetPath('tray.png'));
  tray = new Tray(icon.isEmpty() ? nativeImage.createFromPath(getAssetPath('icon-32.png')) : icon);
  tray.on('double-click', () => showMainWindow());
  tray.on('click', () => showMainWindow());
  rebuildTrayMenu();
}

function registerIPC() {
  ipcMain.handle('opal:get-dashboard', () => {
    return {
      ...store.getDashboardPayload(),
      extensionConnected: Boolean(browserBridge?.connected),
      extensionPath: getExtensionPath(),
      syncInfo: syncServer ? syncServer.getInfo() : null,
      liveActivity: latestLiveTick,
      platform: process.platform,
      version: app.getVersion(),
      dataFilePath: store.filePath
    };
  });

  ipcMain.handle('opal:update-settings', (_event, patch) => {
    const updated = store.updateSettings(patch);
    if (patch && Object.prototype.hasOwnProperty.call(patch, 'autostart')) {
      applyAutostart(patch.autostart);
    }
    if (patch && Object.prototype.hasOwnProperty.call(patch, 'syncEnabled')) {
      syncServer?.applySetting(patch.syncEnabled);
    }
    rebuildTrayMenu();
    return updated;
  });

  ipcMain.handle('opal:regenerate-sync-pin', () => {
    if (!syncServer) return null;
    syncServer.regeneratePin();
    return syncServer.getInfo();
  });

  ipcMain.handle('opal:allow-firewall', () => {
    if (process.platform !== 'win32') {
      return { ok: false, error: 'Nur auf Windows nötig' };
    }
    try {
      const cmd = `Start-Process -FilePath 'netsh' -Verb RunAs -ArgumentList 'advfirewall firewall add rule name="OpalTrack Android Sync" dir=in action=allow protocol=TCP localport=47322 profile=any'`;
      spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-Command', cmd], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true
      }).unref();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message || 'Konnte Firewall-Dialog nicht öffnen' };
    }
  });

  ipcMain.handle('opal:get-day', (_event, dateKey) => store.getDaySummary(dateKey));
  ipcMain.handle('opal:get-range', (_event, { startKey, endKey }) => store.getCustomRangeSummary(startKey, endKey));

  ipcMain.handle('opal:check-update', async () => {
    try {
      return await checkForUpdate(app.getVersion());
    } catch (err) {
      return { ok: false, error: err.message || 'Update-Check fehlgeschlagen', currentVersion: app.getVersion() };
    }
  });

  ipcMain.handle('opal:download-update', async (_event, { downloadUrl, assetName }) => {
    try {
      const filePath = await downloadUpdate(downloadUrl, assetName, prog => {
        mainWindow?.webContents.send('opal:update-progress', prog);
      });
      return { ok: true, filePath };
    } catch (err) {
      return { ok: false, error: err.message || 'Download fehlgeschlagen' };
    }
  });

  ipcMain.handle('opal:install-update', (_event, filePath) => {
    if (!filePath || !fs.existsSync(filePath)) {
      return { ok: false, error: 'Installer-Datei nicht gefunden' };
    }
    try {
      const child = spawn(filePath, [], { detached: true, stdio: 'ignore' });
      child.unref();
      isQuitting = true;
      setTimeout(() => app.quit(), 400);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message || 'Installer konnte nicht gestartet werden' };
    }
  });

  ipcMain.handle('opal:open-external', (_event, url) => {
    if (url && /^https?:\/\//i.test(url)) {
      shell.openExternal(url);
      return true;
    }
    return false;
  });

  ipcMain.handle('opal:upsert-limit', (_event, limit) => store.upsertLimit(limit));
  ipcMain.handle('opal:delete-limit', (_event, id) => store.deleteLimit(id));
  ipcMain.handle('opal:set-category', (_event, { type, key, category }) => {
    return store.setCategoryOverride(type, key, category);
  });
  ipcMain.handle('opal:add-focus-session', (_event, session) => {
    const saved = store.addFocusSession(session);
    if (session?.completed) {
      showNotification({
        title: 'Fokus-Sitzung abgeschlossen!',
        body: `Stark! ${Math.round(saved.durationSec / 60)} Min. konzentriert gearbeitet.`
      });
    }
    return saved;
  });

  ipcMain.handle('opal:set-focus-active', (_event, active) => {
    limitsMonitor?.setFocusActive(active);
    return true;
  });

  ipcMain.handle('opal:notify', (_event, payload) => {
    showNotification(payload || {});
    return true;
  });

  ipcMain.handle('opal:export-csv', async (_event, dateKey) => {
    const csv = store.exportCSV(dateKey);
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Nutzungsdaten als CSV exportieren',
      defaultPath: `OpalTrack-${dateKey || 'heute'}.csv`,
      filters: [{ name: 'CSV-Datei', extensions: ['csv'] }]
    });
    if (canceled || !filePath) return { canceled: true };
    fs.writeFileSync(filePath, '\uFEFF' + csv, 'utf8');
    return { ok: true, filePath };
  });

  ipcMain.handle('opal:export-json', async () => {
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Backup als JSON speichern',
      defaultPath: 'OpalTrack-Backup.json',
      filters: [{ name: 'JSON-Backup', extensions: ['json'] }]
    });
    if (canceled || !filePath) return { canceled: true };
    fs.writeFileSync(filePath, JSON.stringify(store.data, null, 2), 'utf8');
    return { ok: true, filePath };
  });

  ipcMain.handle('opal:open-extension-folder', () => {
    const extPath = getExtensionPath();
    if (fs.existsSync(extPath)) {
      shell.openPath(extPath);
      return { ok: true, path: extPath };
    }
    return { ok: false, path: extPath };
  });

  ipcMain.handle('opal:clear-data', () => {
    store.clearAllData();
    rebuildTrayMenu();
    return true;
  });

  // Frameless window controls
  ipcMain.handle('opal:win-minimize', () => mainWindow?.minimize());
  ipcMain.handle('opal:win-maximize', () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
    return mainWindow.isMaximized();
  });
  ipcMain.handle('opal:win-close', () => mainWindow?.close());
}

app.whenReady().then(() => {
  app.setAppUserModelId('com.opaltrack.desktop');

  const dataPath = path.join(app.getPath('userData'), 'opaltrack-data.json');
  store = new UsageStore(dataPath);

  applyAutostart(store.data.settings.autostart);

  browserBridge = new BrowserBridge();
  browserBridge.start();

  limitsMonitor = new LimitsMonitor(store, alert => {
    showNotification(alert);
    mainWindow?.webContents.send('opal:alert', alert);
  });

  tracker = new ActiveTracker({
    store,
    browserBridge,
    limitsMonitor,
    getIdleSeconds: () => {
      try { return powerMonitor.getSystemIdleTime(); } catch { return 0; }
    },
    onTick: info => {
      latestLiveTick = { ...info, updatedAt: Date.now() };
      mainWindow?.webContents.send('opal:live-tick', latestLiveTick);
      const now = Date.now();
      if (now - lastTrayUpdateTs > 30000) {
        lastTrayUpdateTs = now;
        rebuildTrayMenu();
      }
    }
  });
  tracker.start();

  syncServer = new SyncServer({
    store,
    getLiveState: () => latestLiveTick
  });
  syncServer.start();

  registerIPC();
  createTray();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
    else showMainWindow();
  });
});

app.on('before-quit', () => {
  isQuitting = true;
  tracker?.stop();
  browserBridge?.stop();
  syncServer?.stop();
  store?.saveNow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && !store?.data?.settings?.closeToTray) {
    app.quit();
  }
});
