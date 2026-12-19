/**
 * OpalTrack — Local Wi-Fi / LAN Sync Server for Android Companion App
 * Listens on port 47322 (when enabled in settings) so the OpalTrack Android app
 * on the same Wi-Fi network can view live PC screen time, apps, websites,
 * focus score, limits, and reports — protected by a 6-digit pairing PIN.
 */

const http = require('http');
const os = require('os');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SYNC_PORT = 47322;

function generatePin() {
  return String(crypto.randomInt(100000, 999999));
}

function getLocalIPs() {
  const ips = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      const isIPv4 = net.family === 'IPv4' || net.family === 4;
      if (isIPv4 && !net.internal) {
        ips.push({ interface: name, address: net.address });
      }
    }
  }
  return ips;
}

function getPrimaryIP() {
  const ips = getLocalIPs();
  // Prefer typical home LAN ranges
  const preferred = ips.find(i => /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(i.address));
  return preferred ? preferred.address : (ips[0]?.address || '127.0.0.1');
}

class SyncServer {
  constructor({ store, getLiveState, port = SYNC_PORT }) {
    this.store = store;
    this.getLiveState = typeof getLiveState === 'function' ? getLiveState : () => null;
    this.port = port;
    this.server = null;
    this.running = false;
    this.lastClientAt = null;
  }

  _getPin() {
    if (!this.store.data.settings.syncPin) {
      this.store.data.settings.syncPin = generatePin();
      this.store.saveNow();
    }
    return String(this.store.data.settings.syncPin);
  }

  regeneratePin() {
    const newPin = generatePin();
    this.store.updateSettings({ syncPin: newPin });
    return newPin;
  }

  getInfo() {
    const primaryIp = getPrimaryIP();
    return {
      enabled: Boolean(this.store.data.settings.syncEnabled),
      running: this.running,
      port: this.port,
      ip: primaryIp,
      ips: getLocalIPs(),
      url: `http://${primaryIp}:${this.port}`,
      pin: this._getPin(),
      pcName: os.hostname(),
      lastClientAt: this.lastClientAt
    };
  }

  _checkAuth(req, urlObj) {
    const expected = this._getPin();
    const headerPin = String(req.headers['x-opal-pin'] || '').trim();
    const queryPin = String(urlObj.searchParams.get('pin') || '').trim();
    const authHeader = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
    const candidate = headerPin || queryPin || authHeader;
    if (!candidate || candidate.length !== expected.length) return false;
    try {
      return crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(expected));
    } catch {
      return false;
    }
  }

  _resolveMobileWebRoot() {
    const candidates = [
      path.join(__dirname, '..', '..', 'android', 'app', 'src', 'main', 'assets', 'www'),
      process.resourcesPath ? path.join(process.resourcesPath, 'mobile-web') : null
    ].filter(Boolean);
    for (const c of candidates) {
      if (fs.existsSync(c)) return c;
    }
    return null;
  }

  _sendJson(res, status, obj) {
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    });
    res.end(JSON.stringify(obj));
  }

  start() {
    if (this.server) return;
    if (!this.store.data.settings.syncEnabled) return;

    this._getPin(); // ensure PIN exists

    this.server = http.createServer((req, res) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Opal-Pin');

      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      const urlObj = new URL(req.url || '/', `http://localhost:${this.port}`);
      const pathname = urlObj.pathname;

      if (req.method === 'GET' && pathname === '/api/ping') {
        this._sendJson(res, 200, {
          app: 'OpalTrack',
          version: '1.0.0',
          pcName: os.hostname(),
          requiresPin: true,
          status: 'ok'
        });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/sync') {
        if (!this._checkAuth(req, urlObj)) {
          this._sendJson(res, 401, { ok: false, error: 'Ungültiger Verbindungs-PIN' });
          return;
        }
        this.lastClientAt = new Date().toISOString();
        const payload = this.store.getDashboardPayload();
        this._sendJson(res, 200, {
          ok: true,
          pcName: os.hostname(),
          syncedAt: this.lastClientAt,
          liveActivity: this.getLiveState(),
          ...payload
        });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/day') {
        if (!this._checkAuth(req, urlObj)) {
          this._sendJson(res, 401, { ok: false, error: 'Ungültiger Verbindungs-PIN' });
          return;
        }
        const dateKey = String(urlObj.searchParams.get('date') || '').trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
          this._sendJson(res, 400, { ok: false, error: 'Ungültiges Datum (erwartet YYYY-MM-DD)' });
          return;
        }
        const day = this.store.getDaySummary(dateKey);
        this._sendJson(res, 200, { ok: true, dateKey, day });
        return;
      }

      if (req.method === 'GET' && pathname === '/api/range') {
        if (!this._checkAuth(req, urlObj)) {
          this._sendJson(res, 401, { ok: false, error: 'Ungültiger Verbindungs-PIN' });
          return;
        }
        const startKey = String(urlObj.searchParams.get('start') || '').trim();
        const endKey = String(urlObj.searchParams.get('end') || '').trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(startKey) || !/^\d{4}-\d{2}-\d{2}$/.test(endKey)) {
          this._sendJson(res, 400, { ok: false, error: 'Ungültiger Zeitraum (erwartet YYYY-MM-DD)' });
          return;
        }
        const range = this.store.getCustomRangeSummary(startKey, endKey);
        this._sendJson(res, 200, { ok: true, range });
        return;
      }

      // Optional: serve the mobile companion UI directly in any phone browser
      const webRoot = this._resolveMobileWebRoot();
      if (req.method === 'GET' && webRoot) {
        const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
        const filePath = path.resolve(path.join(webRoot, rel));
        if (filePath.startsWith(path.resolve(webRoot)) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
          const ext = path.extname(filePath).toLowerCase();
          const mime = {
            '.html': 'text/html; charset=utf-8',
            '.css': 'text/css; charset=utf-8',
            '.js': 'application/javascript; charset=utf-8',
            '.png': 'image/png',
            '.ico': 'image/x-icon',
            '.svg': 'image/svg+xml'
          }[ext] || 'application/octet-stream';
          res.writeHead(200, { 'Content-Type': mime });
          fs.createReadStream(filePath).pipe(res);
          return;
        }
      }

      this._sendJson(res, 404, { ok: false, error: 'Not found' });
    });

    this.server.on('error', err => {
      console.warn(`[OpalTrack Sync] Could not bind port ${this.port}:`, err.message);
      this.running = false;
      this.server = null;
    });

    this.server.listen(this.port, '0.0.0.0', () => {
      this.running = true;
    });
  }

  stop() {
    this.running = false;
    if (this.server) {
      try { this.server.close(); } catch {}
      this.server = null;
    }
  }

  applySetting(enabled) {
    if (enabled) this.start();
    else this.stop();
  }
}

module.exports = { SyncServer, SYNC_PORT, generatePin, getLocalIPs, getPrimaryIP };
