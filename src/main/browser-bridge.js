/**
 * OpalTrack — Local Browser Extension Bridge
 * Listens strictly on 127.0.0.1:47321 for exact active tab domains
 * from the bundled Chrome / Edge / Brave / Opera MV3 extension.
 */

const http = require('http');
const { normalizeDomain } = require('./categories');

const DEFAULT_PORT = 47321;

class BrowserBridge {
  constructor(port = DEFAULT_PORT) {
    this.port = port;
    this.server = null;
    this.activeTab = null; // { domain, title, url, incognito, browser, updatedAt }
    this.connected = false;
  }

  getActiveDomain(maxAgeMs = 15000) {
    if (!this.activeTab) return null;
    if (Date.now() - this.activeTab.updatedAt > maxAgeMs) return null;
    return this.activeTab;
  }

  start() {
    if (this.server) return;
    this.server = http.createServer((req, res) => {
      // Allow local extension requests
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

      if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
      }

      if (req.method === 'GET' && req.url === '/api/ping') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ app: 'OpalTrack', status: 'ok', version: '1.0.0' }));
        return;
      }

      if (req.method === 'POST' && req.url === '/api/browser-event') {
        let body = '';
        req.on('data', chunk => {
          body += chunk;
          if (body.length > 8192) req.destroy();
        });
        req.on('end', () => {
          try {
            const payload = JSON.parse(body || '{}');
            const domain = normalizeDomain(payload.domain || payload.url);
            this.connected = true;
            this.activeTab = {
              domain: payload.incognito ? '__PRIVATE__' : domain,
              title: String(payload.title || '').slice(0, 160),
              incognito: Boolean(payload.incognito),
              browser: String(payload.browser || 'browser'),
              updatedAt: Date.now()
            };
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: true }));
          } catch {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'Invalid JSON' }));
          }
        });
        return;
      }

      res.writeHead(404);
      res.end();
    });

    this.server.on('error', err => {
      // Port already occupied by another instance — do not crash app
      console.warn(`[OpalTrack Bridge] Could not bind port ${this.port}:`, err.message);
    });

    this.server.listen(this.port, '127.0.0.1');
  }

  stop() {
    if (this.server) {
      try { this.server.close(); } catch {}
      this.server = null;
    }
  }
}

module.exports = { BrowserBridge, DEFAULT_PORT };
