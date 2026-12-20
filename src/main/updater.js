/**
 * OpalTrack — Built-in GitHub Update Checker & Installer
 * Checks Ajajjsjss/OpalTrack GitHub Releases (with fallback to raw package.json).
 * Downloads the latest Windows Setup .exe with progress events and launches it
 * cleanly so the user never has to download updates manually from GitHub.
 */

const https = require('https');
const fs = require('fs');
const os = require('os');
const path = require('path');

const REPO_OWNER = 'Ajajjsjss';
const REPO_NAME = 'OpalTrack';
const RELEASE_API = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases/latest`;
const RAW_PKG_URL = `https://raw.githubusercontent.com/${REPO_OWNER}/${REPO_NAME}/main/package.json`;
const ACTIONS_URL = `https://github.com/${REPO_OWNER}/${REPO_NAME}/actions`;

function parseVersion(v) {
  return String(v || '0.0.0')
    .replace(/^v/i, '')
    .split(/[^0-9]+/)
    .filter(Boolean)
    .map(n => parseInt(n, 10) || 0);
}

function isNewerVersion(remote, current) {
  const a = parseVersion(remote);
  const b = parseVersion(current);
  const len = Math.max(a.length, b.length, 3);
  for (let i = 0; i < len; i++) {
    const av = a[i] || 0;
    const bv = b[i] || 0;
    if (av > bv) return true;
    if (av < bv) return false;
  }
  return false;
}

function fetchJson(url, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: {
        'User-Agent': 'OpalTrack-Updater/1.0',
        'Accept': 'application/vnd.github+json'
      },
      timeout: 10000
    }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && maxRedirects > 0) {
        res.resume();
        resolve(fetchJson(res.headers.location, maxRedirects - 1));
        return;
      }
      if (res.statusCode !== 200) {
        res.resume();
        reject(new Error(`HTTP ${res.statusCode}`));
        return;
      }
      let data = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch (err) { reject(err); }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy(new Error('Zeitüberschreitung beim Update-Check'));
    });
  });
}

function downloadFile(url, destPath, onProgress, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: { 'User-Agent': 'OpalTrack-Updater/1.0' },
      timeout: 60000
    }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && maxRedirects > 0) {
        res.resume();
        resolve(downloadFile(res.headers.location, destPath, onProgress, maxRedirects - 1));
        return;
      }
      if (res.statusCode !== 200) {
        res.resume();
        reject(new Error(`Download fehlgeschlagen (HTTP ${res.statusCode})`));
        return;
      }
      const total = parseInt(res.headers['content-length'] || '0', 10) || 0;
      let received = 0;
      const out = fs.createWriteStream(destPath);
      res.on('data', chunk => {
        received += chunk.length;
        if (typeof onProgress === 'function' && total > 0) {
          onProgress({
            percent: Math.min(100, Math.round((received / total) * 100)),
            received,
            total
          });
        }
      });
      res.pipe(out);
      out.on('finish', () => {
        out.close(() => resolve(destPath));
      });
      out.on('error', err => {
        fs.unlink(destPath, () => {});
        reject(err);
      });
    });
    req.on('error', err => {
      fs.unlink(destPath, () => {});
      reject(err);
    });
  });
}

async function checkForUpdate(currentVersion) {
  // 1. Prefer official GitHub Release (supports direct in-app .exe download)
  try {
    const rel = await fetchJson(RELEASE_API);
    if (rel && rel.tag_name) {
      const latestVersion = String(rel.tag_name).replace(/^v/i, '');
      const assets = Array.isArray(rel.assets) ? rel.assets : [];
      const setupAsset = assets.find(a => /setup.*\.exe$/i.test(a.name))
        || assets.find(a => /\.exe$/i.test(a.name) && !/portable/i.test(a.name))
        || assets.find(a => /\.exe$/i.test(a.name));

      const available = isNewerVersion(latestVersion, currentVersion);
      return {
        ok: true,
        source: 'release',
        currentVersion,
        latestVersion,
        available,
        releaseName: rel.name || `OpalTrack v${latestVersion}`,
        notes: rel.body || '',
        releaseUrl: rel.html_url || ACTIONS_URL,
        downloadUrl: setupAsset ? setupAsset.browser_download_url : null,
        assetName: setupAsset ? setupAsset.name : null,
        assetSize: setupAsset ? setupAsset.size : 0
      };
    }
  } catch {
    // No release published yet — fall back to main/package.json
  }

  // 2. Fallback: compare against main branch package.json
  const pkg = await fetchJson(RAW_PKG_URL);
  const latestVersion = String(pkg?.version || currentVersion).replace(/^v/i, '');
  const available = isNewerVersion(latestVersion, currentVersion);
  return {
    ok: true,
    source: 'repo',
    currentVersion,
    latestVersion,
    available,
    releaseName: `OpalTrack v${latestVersion}`,
    notes: '',
    releaseUrl: ACTIONS_URL,
    downloadUrl: null,
    assetName: null,
    assetSize: 0
  };
}

async function downloadUpdate(downloadUrl, assetName, onProgress) {
  if (!downloadUrl) throw new Error('Kein direkter Download-Link verfügbar');
  const safeName = String(assetName || 'OpalTrack-Setup-Update.exe').replace(/[^a-zA-Z0-9._-]/g, '_');
  const destPath = path.join(os.tmpdir(), safeName);
  await downloadFile(downloadUrl, destPath, onProgress);
  return destPath;
}

module.exports = {
  parseVersion,
  isNewerVersion,
  checkForUpdate,
  downloadUpdate,
  ACTIONS_URL
};
