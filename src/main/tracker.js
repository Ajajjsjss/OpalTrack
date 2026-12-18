/**
 * OpalTrack — Active Window & Website Usage Tracker
 * Runs a persistent PowerShell/Win32 helper on Windows (zero native C++ deps),
 * combines with system idle detection and the optional browser extension bridge.
 */

const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const { isBrowserProcess, extractDomainFromTitle } = require('./categories');

class ActiveTracker {
  constructor({ store, browserBridge, limitsMonitor, getIdleSeconds, onTick }) {
    this.store = store;
    this.browserBridge = browserBridge;
    this.limitsMonitor = limitsMonitor;
    this.getIdleSeconds = typeof getIdleSeconds === 'function' ? getIdleSeconds : () => 0;
    this.onTick = typeof onTick === 'function' ? onTick : () => {};

    this.running = false;
    this.helperProc = null;
    this.timer = null;
    this.latestWindow = null;
    this.isIdle = false;
  }

  _resolveWinHelperPath() {
    // In packaged Electron app, extraResources live in process.resourcesPath
    if (process.resourcesPath) {
      const packagedPath = path.join(process.resourcesPath, 'win-helper.ps1');
      if (fs.existsSync(packagedPath)) return packagedPath;
    }
    return path.join(__dirname, 'win-helper.ps1');
  }

  _startWindowsHelper() {
    const scriptPath = this._resolveWinHelperPath();
    if (!fs.existsSync(scriptPath)) return;

    this.helperProc = spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', scriptPath],
      { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }
    );

    let buffer = '';
    this.helperProc.stdout.on('data', chunk => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        try {
          const data = JSON.parse(trimmed);
          if (data && data.processName) {
            this.latestWindow = {
              processName: data.processName,
              windowTitle: data.windowTitle || '',
              updatedAt: Date.now()
            };
          }
        } catch {}
      }
    });

    this.helperProc.on('exit', () => {
      this.helperProc = null;
      if (this.running && process.platform === 'win32') {
        setTimeout(() => {
          if (this.running) this._startWindowsHelper();
        }, 3000);
      }
    });
  }

  start() {
    if (this.running) return;
    this.running = true;

    if (process.platform === 'win32') {
      this._startWindowsHelper();
    }

    this.timer = setInterval(() => this._tick(), 1000);
  }

  stop() {
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.helperProc) {
      try { this.helperProc.kill(); } catch {}
      this.helperProc = null;
    }
  }

  _tick() {
    if (this.store.data.settings.trackingPaused) return;

    const idleThreshold = this.store.data.settings.idleThresholdSec || 300;
    const idleSec = this.getIdleSeconds();
    this.isIdle = idleSec >= idleThreshold;
    if (this.isIdle) return;

    if (!this.latestWindow) return;

    const { processName, windowTitle } = this.latestWindow;
    let domain = null;

    if (isBrowserProcess(processName)) {
      const extTab = this.browserBridge?.getActiveDomain(15000);
      if (extTab && extTab.domain) {
        domain = extTab.domain;
      } else if (this.store.data.settings.trackBrowserTitles !== false) {
        domain = extractDomainFromTitle(windowTitle);
      }

      if (domain === '__PRIVATE__' && this.store.data.settings.ignoreIncognito) {
        return; // Completely skip incognito / private browsing
      }
    }

    const result = this.store.recordTick({
      processName,
      windowTitle,
      domain: domain === '__PRIVATE__' ? null : domain,
      seconds: 1
    });

    if (result) {
      const today = this.store.getDaySummary(result.dateKey);
      this.limitsMonitor?.evaluate(today, result);
      this.onTick({
        processName,
        windowTitle,
        domain: domain === '__PRIVATE__' ? null : domain,
        category: result.category,
        isIdle: this.isIdle,
        extensionConnected: Boolean(this.browserBridge?.connected)
      });
    }
  }
}

module.exports = { ActiveTracker };
