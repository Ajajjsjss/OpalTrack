/**
 * OpalTrack — Unified Renderer API Adapter
 * Uses real Electron IPC (window.OpalAPI) on Windows desktop,
 * and gracefully falls back to a stateful demo mock inside normal browsers.
 */

import { createDemoDashboard } from './demo-data.js';

const STORAGE_KEY = 'opaltrack_preview_state_v1';

function loadPreviewState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  return createDemoDashboard();
}

function savePreviewState(state) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
}

let previewState = null;

function ensurePreview() {
  if (!previewState) previewState = loadPreviewState();
  return previewState;
}

const native = typeof window !== 'undefined' && window.OpalAPI && window.OpalAPI.isNative;

export const API = {
  isNative: Boolean(native),

  async getDashboard() {
    if (native) return window.OpalAPI.getDashboard();
    return structuredClone(ensurePreview());
  },

  async updateSettings(patch) {
    if (native) return window.OpalAPI.updateSettings(patch);
    const st = ensurePreview();
    st.settings = { ...st.settings, ...patch };
    savePreviewState(st);
    return { ...st.settings };
  },

  async upsertLimit(limit) {
    if (native) return window.OpalAPI.upsertLimit(limit);
    const st = ensurePreview();
    const id = limit.id || `lim-${Date.now()}`;
    const entry = { ...limit, id, enabled: limit.enabled !== false };
    const idx = st.limits.findIndex(l => l.id === id);
    if (idx >= 0) st.limits[idx] = entry;
    else st.limits.push(entry);
    savePreviewState(st);
    return [...st.limits];
  },

  async deleteLimit(id) {
    if (native) return window.OpalAPI.deleteLimit(id);
    const st = ensurePreview();
    st.limits = st.limits.filter(l => l.id !== id);
    savePreviewState(st);
    return [...st.limits];
  },

  async setCategory(type, key, category) {
    if (native) return window.OpalAPI.setCategory(type, key, category);
    const st = ensurePreview();
    if (type === 'apps') {
      const a = st.today.apps.find(x => x.id === key);
      if (a) a.category = category;
    } else {
      const d = st.today.domains.find(x => x.domain === key);
      if (d) d.category = category;
    }
    savePreviewState(st);
    return true;
  },

  async addFocusSession(session) {
    if (native) return window.OpalAPI.addFocusSession(session);
    const st = ensurePreview();
    const entry = { id: `fs-${Date.now()}`, ...session };
    st.focusSessions.push(entry);
    savePreviewState(st);
    return entry;
  },

  async setFocusActive(active) {
    if (native) return window.OpalAPI.setFocusActive(active);
    return true;
  },

  async notify(payload) {
    if (native) return window.OpalAPI.notify(payload);
    return true;
  },

  async exportCSV(dateKey) {
    if (native) return window.OpalAPI.exportCSV(dateKey);
    const st = ensurePreview();
    const lines = ['Typ,Name,Kategorie,Sekunden,Minuten,Sitzungen'];
    for (const a of st.today.apps) lines.push(`App,"${a.name}",${a.category},${a.seconds},${(a.seconds / 60).toFixed(1)},${a.sessions}`);
    for (const d of st.today.domains) lines.push(`Webseite,"${d.domain}",${d.category},${d.seconds},${(d.seconds / 60).toFixed(1)},${d.sessions}`);
    downloadBlob('\uFEFF' + lines.join('\n'), `OpalTrack-${dateKey || 'heute'}.csv`, 'text/csv;charset=utf-8');
    return { ok: true };
  },

  async exportJSON() {
    if (native) return window.OpalAPI.exportJSON();
    downloadBlob(JSON.stringify(ensurePreview(), null, 2), 'OpalTrack-Backup.json', 'application/json');
    return { ok: true };
  },

  async openExtensionFolder() {
    if (native) return window.OpalAPI.openExtensionFolder();
    return { ok: true, path: ensurePreview().extensionPath };
  },

  async regenerateSyncPin() {
    if (native) return window.OpalAPI.regenerateSyncPin();
    const st = ensurePreview();
    st.settings.syncPin = String(Math.floor(100000 + Math.random() * 900000));
    savePreviewState(st);
    return { enabled: true, running: true, url: 'http://192.168.178.42:47322', pin: st.settings.syncPin };
  },

  async clearData() {
    if (native) return window.OpalAPI.clearData();
    localStorage.removeItem(STORAGE_KEY);
    previewState = createDemoDashboard();
    return true;
  },

  minimize: () => native && window.OpalAPI.minimize(),
  maximize: () => native && window.OpalAPI.maximize(),
  close: () => native && window.OpalAPI.close(),
  onLiveTick: cb => native && window.OpalAPI.onLiveTick(cb),
  onAlert: cb => native && window.OpalAPI.onAlert(cb),
  onNavigate: cb => native && window.OpalAPI.onNavigate(cb),
  onSettingsChanged: cb => native && window.OpalAPI.onSettingsChanged(cb)
};

function downloadBlob(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
