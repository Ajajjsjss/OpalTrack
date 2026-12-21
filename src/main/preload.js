/**
 * OpalTrack — Secure ContextBridge Preload Script
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('OpalAPI', {
  isNative: true,
  getDashboard: () => ipcRenderer.invoke('opal:get-dashboard'),
  getDay: dateKey => ipcRenderer.invoke('opal:get-day', dateKey),
  getRange: (startKey, endKey) => ipcRenderer.invoke('opal:get-range', { startKey, endKey }),
  updateSettings: patch => ipcRenderer.invoke('opal:update-settings', patch),
  upsertLimit: limit => ipcRenderer.invoke('opal:upsert-limit', limit),
  deleteLimit: id => ipcRenderer.invoke('opal:delete-limit', id),
  setCategory: (type, key, category) => ipcRenderer.invoke('opal:set-category', { type, key, category }),
  addFocusSession: session => ipcRenderer.invoke('opal:add-focus-session', session),
  setFocusActive: active => ipcRenderer.invoke('opal:set-focus-active', active),
  notify: payload => ipcRenderer.invoke('opal:notify', payload),
  exportCSV: dateKey => ipcRenderer.invoke('opal:export-csv', dateKey),
  exportJSON: () => ipcRenderer.invoke('opal:export-json'),
  openExtensionFolder: () => ipcRenderer.invoke('opal:open-extension-folder'),
  regenerateSyncPin: () => ipcRenderer.invoke('opal:regenerate-sync-pin'),
  allowFirewall: () => ipcRenderer.invoke('opal:allow-firewall'),
  checkUpdate: () => ipcRenderer.invoke('opal:check-update'),
  downloadUpdate: (downloadUrl, assetName) => ipcRenderer.invoke('opal:download-update', { downloadUrl, assetName }),
  installUpdate: filePath => ipcRenderer.invoke('opal:install-update', filePath),
  openExternal: url => ipcRenderer.invoke('opal:open-external', url),
  clearData: () => ipcRenderer.invoke('opal:clear-data'),
  minimize: () => ipcRenderer.invoke('opal:win-minimize'),
  maximize: () => ipcRenderer.invoke('opal:win-maximize'),
  close: () => ipcRenderer.invoke('opal:win-close'),
  onLiveTick: cb => ipcRenderer.on('opal:live-tick', (_e, data) => cb(data)),
  onAlert: cb => ipcRenderer.on('opal:alert', (_e, data) => cb(data)),
  onNavigate: cb => ipcRenderer.on('opal:navigate', (_e, route) => cb(route)),
  onSettingsChanged: cb => ipcRenderer.on('opal:settings-changed', (_e, settings) => cb(settings)),
  onUpdateProgress: cb => ipcRenderer.on('opal:update-progress', (_e, prog) => cb(prog))
});
