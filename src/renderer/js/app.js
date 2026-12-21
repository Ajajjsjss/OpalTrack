/**
 * OpalTrack — Renderer Application Controller
 * Manages routing, state, live focus timer, modals, Command Palette (Ctrl+K),
 * hover tooltips, theme switching, and Electron IPC listeners.
 */

import { API } from './api.js';
import { hydrateStaticIcons } from './icons.js';
import { renderScoreRing } from './charts.js';
import {
  renderDashboardView,
  renderAppsView,
  renderWebsitesView,
  renderFocusView,
  renderReportsView,
  renderSettingsView,
  escapeHtml
} from './views.js';

const state = {
  route: 'dashboard',
  dashboard: null,
  appsFilter: 'all',
  appsQuery: '',
  appsRange: 'today',
  sitesFilter: 'all',
  sitesQuery: '',
  sitesRange: 'today',
  reportsRange: 'week',
  selectedDate: '',
  selectedDateDay: null,
  appsDate: '',
  appsDateDay: null,
  customStart: '',
  customEnd: '',
  customRangeData: null,
  update: {
    checking: false,
    checked: false,
    downloading: false,
    progress: 0,
    downloadedPath: null,
    info: null,
    error: ''
  },
  focus: {
    label: 'Deep Focus',
    totalSec: 25 * 60,
    remainingSec: 25 * 60,
    running: false,
    intervalId: null
  }
};

let confirmCallback = null;

function toast(message, durationMs = 2800) {
  const stack = document.getElementById('toastStack');
  if (!stack) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<span class="toast__dot"></span><span>${escapeHtml(message)}</span>`;
  stack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'all 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, durationMs);
}

function applyTheme(settings) {
  if (!settings) return;
  document.documentElement.setAttribute('data-accent', settings.accent || 'opal');
  document.documentElement.setAttribute('data-glass', settings.glassIntensity || 'high');
  const mode = settings.mode || 'dark';
  document.documentElement.setAttribute('data-mode', mode);
  const ico = document.getElementById('modeToggleIcon');
  const lbl = document.getElementById('modeToggleLabel');
  if (ico && lbl) {
    ico.textContent = mode === 'light' ? '🌙' : '☀️';
    lbl.textContent = mode === 'light' ? 'Dunkles Design' : 'Helles Design';
  }
}

function updateChrome() {
  if (!state.dashboard) return;
  const { today, settings, limits } = state.dashboard;

  // Sidebar active item
  document.querySelectorAll('.nav-item[data-route]').forEach(btn => {
    btn.classList.toggle('is-active', btn.dataset.route === state.route);
  });

  // Badges
  const appsBadge = document.getElementById('navAppsBadge');
  const sitesBadge = document.getElementById('navSitesBadge');
  const focusBadge = document.getElementById('navFocusBadge');
  if (appsBadge) appsBadge.textContent = today.apps?.length || 0;
  if (sitesBadge) sitesBadge.textContent = today.domains?.length || 0;
  if (focusBadge) focusBadge.textContent = limits?.filter(l => l.enabled).length || 0;

  // Mini Focus Score
  const ring = document.getElementById('miniScoreRing');
  const val = document.getElementById('miniScoreValue');
  if (ring) ring.innerHTML = renderScoreRing(today.focusScore || 0, 38, 4);
  if (val) val.textContent = today.focusScore ?? '--';

  // Tracking Status Pill
  const pill = document.getElementById('trackingStatusPill');
  const pillText = document.getElementById('trackingStatusText');
  const paused = Boolean(settings?.trackingPaused);
  if (pill) pill.classList.toggle('is-paused', paused);
  if (pillText) pillText.textContent = paused ? 'Pausiert' : 'Aktiv';

  // Titlebar Update dot indicator
  const updDot = document.getElementById('updateDot');
  const updBtn = document.getElementById('titlebarUpdateBtn');
  if (updDot && updBtn) {
    if (state.update?.downloadedPath) {
      updDot.style.display = 'block';
      updDot.style.background = '#34d399';
      updBtn.title = 'Update bereit — klicken zum Installieren';
    } else if (state.update?.info?.available) {
      updDot.style.display = 'block';
      updDot.style.background = '#ff6a1a';
      updBtn.title = `Update v${state.update.info.latestVersion} verfügbar`;
    } else if (state.update?.checking) {
      updDot.style.display = 'block';
      updDot.style.background = '#fbbf24';
      updBtn.title = 'Prüfe auf Updates…';
    } else {
      updDot.style.display = 'none';
      updBtn.title = 'Nach Updates suchen';
    }
  }
}

function renderView(keepScroll = false) {
  if (!state.dashboard) return;
  const container = document.getElementById('viewContainer');
  const main = document.getElementById('mainContent');
  if (!container) return;
  const scrollTop = keepScroll && main ? main.scrollTop : 0;

  let html = '';
  switch (state.route) {
    case 'apps': html = renderAppsView(state); break;
    case 'websites': html = renderWebsitesView(state); break;
    case 'focus': html = renderFocusView(state); break;
    case 'reports': html = renderReportsView(state); break;
    case 'settings': html = renderSettingsView(state); break;
    default: html = renderDashboardView(state);
  }

  container.innerHTML = html;
  if (main) {
    if (keepScroll) main.scrollTop = scrollTop;
    else main.scrollTo({ top: 0, behavior: 'instant' });
  }
  updateChrome();
}

function navigate(route) {
  if (state.route === route) return;
  state.route = route;
  renderView(false);
}

async function refreshDashboard(keepScroll = true) {
  state.dashboard = await API.getDashboard();
  if (!state.customStart || !state.customEnd) {
    const endKey = state.dashboard.today.dateKey;
    const d = new Date(endKey + 'T12:00:00');
    d.setDate(d.getDate() - 59);
    state.customStart = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    state.customEnd = endKey;
  }
  applyTheme(state.dashboard.settings);
  renderView(keepScroll);
}

async function selectDashboardDate(dateKey) {
  if (!state.dashboard || !dateKey) return;
  if (dateKey >= state.dashboard.today.dateKey) {
    state.selectedDate = state.dashboard.today.dateKey;
    state.selectedDateDay = null;
  } else {
    state.selectedDate = dateKey;
    state.selectedDateDay = await API.getDay(dateKey);
  }
  renderView(true);
}

async function loadCustomRange() {
  if (!state.customStart || !state.customEnd) return;
  state.customRangeData = await API.getRange(state.customStart, state.customEnd);
}

async function selectAppsDate(dateKey) {
  if (!state.dashboard || !dateKey) return;
  state.appsRange = 'today';
  if (dateKey >= state.dashboard.today.dateKey) {
    state.appsDate = state.dashboard.today.dateKey;
    state.appsDateDay = null;
  } else {
    state.appsDate = dateKey;
    state.appsDateDay = await API.getDay(dateKey);
  }
  renderView(true);
}

async function runCheckUpdate(silent = false) {
  if (state.update.checking) return;
  state.update.checking = true;
  state.update.error = '';
  updateChrome();
  if (state.route === 'settings') renderView(true);

  const res = await API.checkUpdate();
  state.update.checking = false;
  state.update.checked = true;
  if (!res || !res.ok) {
    state.update.error = res?.error || 'Konnte GitHub nicht erreichen';
    if (!silent) toast(`Update-Check fehlgeschlagen: ${state.update.error}`);
  } else {
    state.update.info = res;
    if (res.available) {
      toast(`Neue Version verfügbar: v${res.latestVersion}!`, 4500);
    } else if (!silent) {
      toast(`Alles aktuell (v${res.currentVersion})`);
    }
  }
  updateChrome();
  if (state.route === 'settings') renderView(true);
}

async function runDownloadUpdate() {
  const info = state.update.info;
  if (!info?.downloadUrl) {
    if (info?.releaseUrl) API.openExternal(info.releaseUrl);
    return;
  }
  state.update.downloading = true;
  state.update.progress = 0;
  state.update.error = '';
  if (state.route === 'settings') renderView(true);
  toast('Update wird heruntergeladen…');

  const res = await API.downloadUpdate(info.downloadUrl, info.assetName);
  state.update.downloading = false;
  if (res?.ok && res.filePath) {
    state.update.downloadedPath = res.filePath;
    toast('Download fertig! Klicke „Jetzt installieren“.', 5000);
  } else {
    state.update.error = res?.error || 'Download fehlgeschlagen';
    toast(state.update.error, 4000);
  }
  updateChrome();
  if (state.route === 'settings') renderView(true);
}

async function runInstallUpdate() {
  if (!state.update.downloadedPath) return;
  toast('Starte Installation…');
  await API.installUpdate(state.update.downloadedPath);
}

/* =========================================================================
   Focus Timer Engine
   ========================================================================= */
function updateFocusDigitsLive() {
  const digits = document.getElementById('focusTimerDigits');
  const dashDigits = document.getElementById('dashFocusDigits');
  const circle = document.getElementById('focusRingCircle');
  const gauge = document.getElementById('equaGaugeArc');
  const m = Math.floor(state.focus.remainingSec / 60);
  const s = state.focus.remainingSec % 60;
  const formatted = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  const ratio = state.focus.totalSec > 0 ? (state.focus.totalSec - state.focus.remainingSec) / state.focus.totalSec : 0;
  if (digits) digits.textContent = formatted;
  if (dashDigits) dashDigits.textContent = formatted;
  if (circle) {
    const r = (248 - 11) / 2;
    const circ = 2 * Math.PI * r;
    circle.setAttribute('stroke-dashoffset', (circ * (1 - ratio)).toFixed(2));
  }
  if (gauge) {
    const halfCirc = Math.PI * 74;
    gauge.setAttribute('stroke-dashoffset', (halfCirc * (1 - Math.max(0.02, ratio))).toFixed(1));
  }
}

function stopFocusInterval() {
  if (state.focus.intervalId) {
    clearInterval(state.focus.intervalId);
    state.focus.intervalId = null;
  }
}

function toggleFocusTimer() {
  if (state.focus.running) {
    state.focus.running = false;
    stopFocusInterval();
    API.setFocusActive(false);
    toast('Fokus-Timer pausiert.');
    renderView(true);
    return;
  }

  if (state.focus.remainingSec <= 0) {
    state.focus.remainingSec = state.focus.totalSec;
  }
  state.focus.running = true;
  API.setFocusActive(true);
  toast(`Fokus gestartet: ${Math.round(state.focus.totalSec / 60)} Min.`);
  state.focus.intervalId = setInterval(async () => {
    state.focus.remainingSec = Math.max(0, state.focus.remainingSec - 1);
    updateFocusDigitsLive();
    if (state.focus.remainingSec === 0) {
      stopFocusInterval();
      state.focus.running = false;
      API.setFocusActive(false);
      await API.addFocusSession({
        label: state.focus.label || 'Deep Focus',
        durationSec: state.focus.totalSec,
        completedAt: new Date().toISOString(),
        completed: true
      });
      toast('Fokus-Sitzung abgeschlossen! Stark!');
      await refreshDashboard(true);
    }
  }, 1000);
  renderView(true);
}

function resetFocusTimer() {
  stopFocusInterval();
  state.focus.running = false;
  state.focus.remainingSec = state.focus.totalSec;
  API.setFocusActive(false);
  renderView(true);
}

/* =========================================================================
   Modals & Confirm Helper
   ========================================================================= */
function openModal(id) {
  document.getElementById(id)?.classList.add('is-open');
}

function closeModal(id) {
  document.getElementById(id)?.classList.remove('is-open');
}

function openConfirm(title, body, onConfirm) {
  document.getElementById('confirmTitle').textContent = title;
  document.getElementById('confirmBody').textContent = body;
  confirmCallback = onConfirm;
  openModal('confirmModal');
}

function openLimitModal(prefill = {}) {
  document.getElementById('limitType').value = prefill.targetType || 'domain';
  document.getElementById('limitTarget').value = prefill.target || '';
  document.getElementById('limitLabel').value = prefill.label || '';
  document.getElementById('limitMinutes').value = prefill.minutes || 60;
  openModal('limitModal');
}

/* =========================================================================
   Command Palette (Ctrl+K)
   ========================================================================= */
function getCommands() {
  const paused = Boolean(state.dashboard?.settings?.trackingPaused);
  return [
    { label: 'Übersicht öffnen', meta: 'G D', run: () => navigate('dashboard') },
    { label: 'Apps anzeigen', meta: 'G A', run: () => navigate('apps') },
    { label: 'Webseiten anzeigen', meta: 'G W', run: () => navigate('websites') },
    { label: 'Fokus & Tageslimits öffnen', meta: 'G F', run: () => navigate('focus') },
    { label: 'Berichte & Statistiken öffnen', meta: 'G R', run: () => navigate('reports') },
    { label: 'Einstellungen öffnen', meta: 'G S', run: () => navigate('settings') },
    { label: state.focus.running ? 'Fokus-Timer pausieren' : 'Fokus-Sitzung starten', meta: 'Aktion', run: () => { navigate('focus'); toggleFocusTimer(); } },
    { label: 'Neues Tageslimit hinzufügen', meta: 'Aktion', run: () => openLimitModal() },
    { label: paused ? 'Tracking fortsetzen' : 'Tracking pausieren', meta: 'System', run: async () => {
      await API.updateSettings({ trackingPaused: !paused });
      toast(!paused ? 'Tracking pausiert' : 'Tracking läuft wieder');
      await refreshDashboard(true);
    }},
    { label: 'Daten als CSV exportieren', meta: 'Export', run: async () => {
      await API.exportCSV(state.dashboard.today.dateKey);
      toast('CSV-Export erstellt');
    }},
    { label: 'Theme: Opal Violet', meta: 'Design', run: async () => { await API.updateSettings({ accent: 'opal' }); await refreshDashboard(true); } },
    { label: 'Theme: Arctic Cyan', meta: 'Design', run: async () => { await API.updateSettings({ accent: 'cyan' }); await refreshDashboard(true); } },
    { label: 'Theme: Emerald', meta: 'Design', run: async () => { await API.updateSettings({ accent: 'emerald' }); await refreshDashboard(true); } }
  ];
}

function renderCmdkList(query = '') {
  const list = document.getElementById('cmdkList');
  if (!list) return;
  const q = query.trim().toLowerCase();
  const items = getCommands().filter(c => !q || c.label.toLowerCase().includes(q) || c.meta.toLowerCase().includes(q));
  if (!items.length) {
    list.innerHTML = `<div class="empty-state" style="padding: 18px;">Kein Befehl gefunden.</div>`;
    return;
  }
  list.innerHTML = items.map((c, idx) => `
    <button class="cmdk-item ${idx === 0 ? 'is-selected' : ''}" data-cmdk-idx="${idx}" type="button">
      <span>${escapeHtml(c.label)}</span>
      <kbd>${escapeHtml(c.meta)}</kbd>
    </button>
  `).join('');
  list._items = items;
}

function openCmdk() {
  const input = document.getElementById('cmdkInput');
  if (input) input.value = '';
  renderCmdkList('');
  openModal('cmdkModal');
  setTimeout(() => input?.focus(), 40);
}

/* =========================================================================
   Event Delegation & Initialization
   ========================================================================= */
function bindGlobalEvents() {
  // Window controls
  document.getElementById('winMinBtn')?.addEventListener('click', () => API.minimize());
  document.getElementById('winMaxBtn')?.addEventListener('click', () => API.maximize());
  document.getElementById('winCloseBtn')?.addEventListener('click', () => API.close());

  // Sidebar nav
  document.querySelectorAll('.nav-item[data-route]').forEach(btn => {
    btn.addEventListener('click', () => navigate(btn.dataset.route));
  });

  document.getElementById('miniScoreCard')?.addEventListener('click', () => navigate('focus'));
  document.getElementById('openCmdkBtn')?.addEventListener('click', openCmdk);
  document.getElementById('topbarFocusBtn')?.addEventListener('click', () => navigate('focus'));
  document.getElementById('modeToggleBtn')?.addEventListener('click', async () => {
    const nextMode = state.dashboard?.settings?.mode === 'light' ? 'dark' : 'light';
    await API.updateSettings({ mode: nextMode });
    await refreshDashboard(true);
  });
  document.getElementById('titlebarUpdateBtn')?.addEventListener('click', async () => {
    if (state.update.downloadedPath) {
      await runInstallUpdate();
    } else if (state.update.info?.available) {
      navigate('settings');
      if (state.update.info.downloadUrl) await runDownloadUpdate();
    } else {
      navigate('settings');
      await runCheckUpdate(false);
    }
  });

  document.getElementById('trackingStatusPill')?.addEventListener('click', async () => {
    const next = !state.dashboard.settings.trackingPaused;
    await API.updateSettings({ trackingPaused: next });
    toast(next ? 'Tracking pausiert' : 'Tracking fortgesetzt');
    await refreshDashboard(true);
  });

  // Confirm modal
  document.getElementById('confirmOkBtn')?.addEventListener('click', async () => {
    closeModal('confirmModal');
    if (confirmCallback) {
      const fn = confirmCallback;
      confirmCallback = null;
      await fn();
    }
  });

  // Close modal buttons & backdrop clicks
  document.addEventListener('click', e => {
    const closeBtn = e.target.closest('[data-close-modal]');
    if (closeBtn) {
      closeModal(closeBtn.getAttribute('data-close-modal'));
      return;
    }
    if (e.target.classList.contains('modal-backdrop')) {
      e.target.classList.remove('is-open');
      return;
    }
  });

  // Limit form submit
  document.getElementById('limitForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const targetType = document.getElementById('limitType').value;
    const target = document.getElementById('limitTarget').value.trim().toLowerCase();
    const label = document.getElementById('limitLabel').value.trim() || target;
    const mins = Math.max(5, Number(document.getElementById('limitMinutes').value) || 60);
    if (!target) return;
    await API.upsertLimit({ targetType, target, label, dailyLimitSec: mins * 60, enabled: true });
    closeModal('limitModal');
    toast(`Limit für ${label} (${mins} Min.) gespeichert`);
    await refreshDashboard(true);
  });

  // Command palette input & clicks
  const cmdkInput = document.getElementById('cmdkInput');
  cmdkInput?.addEventListener('input', e => renderCmdkList(e.target.value));
  document.getElementById('cmdkList')?.addEventListener('click', e => {
    const btn = e.target.closest('[data-cmdk-idx]');
    if (!btn) return;
    const list = document.getElementById('cmdkList');
    const item = list._items?.[Number(btn.dataset.cmdkIdx)];
    closeModal('cmdkModal');
    if (item) item.run();
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openCmdk();
    } else if (e.key === 'Escape') {
      document.querySelectorAll('.modal-backdrop.is-open').forEach(m => m.classList.remove('is-open'));
    }
  });

  // Hover tooltips for SVG charts & cursor-lit glass card spotlight sheen
  const tooltip = document.getElementById('chartTooltip');
  document.addEventListener('mousemove', e => {
    const card = e.target.closest('.glass-card');
    if (card) {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${(e.clientX - r.left).toFixed(1)}px`);
      card.style.setProperty('--my', `${(e.clientY - r.top).toFixed(1)}px`);
    }
    const target = e.target.closest('[data-tip]');
    if (target && tooltip) {
      tooltip.textContent = target.getAttribute('data-tip');
      tooltip.style.left = `${e.clientX}px`;
      tooltip.style.top = `${e.clientY - 10}px`;
      tooltip.classList.add('is-visible');
    } else if (tooltip) {
      tooltip.classList.remove('is-visible');
    }
  });

  // View Container Delegated Clicks
  const viewContainer = document.getElementById('viewContainer');
  viewContainer?.addEventListener('click', async e => {
    const navBtn = e.target.closest('[data-nav]');
    if (navBtn) { navigate(navBtn.dataset.nav); return; }

    const appsCat = e.target.closest('[data-apps-cat]');
    if (appsCat) { state.appsFilter = appsCat.dataset.appsCat; renderView(true); return; }

    const appsRange = e.target.closest('[data-apps-range]');
    if (appsRange) {
      state.appsRange = appsRange.dataset.appsRange;
      if (state.appsRange === 'custom' && !state.customRangeData) await loadCustomRange();
      renderView(true); return;
    }

    const sitesCat = e.target.closest('[data-sites-cat]');
    if (sitesCat) { state.sitesFilter = sitesCat.dataset.sitesCat; renderView(true); return; }

    const sitesRange = e.target.closest('[data-sites-range]');
    if (sitesRange) {
      state.sitesRange = sitesRange.dataset.sitesRange;
      if (state.sitesRange === 'custom' && !state.customRangeData) await loadCustomRange();
      renderView(true); return;
    }

    const repRange = e.target.closest('[data-reports-range]');
    if (repRange) {
      state.reportsRange = repRange.dataset.reportsRange;
      if (state.reportsRange === 'custom' && !state.customRangeData) await loadCustomRange();
      renderView(true); return;
    }

    const dateStep = e.target.closest('[data-date-step]');
    if (dateStep) {
      const step = Number(dateStep.dataset.dateStep);
      const baseKey = state.selectedDate || state.dashboard.today.dateKey;
      const dt = new Date(baseKey + 'T12:00:00');
      dt.setDate(dt.getDate() + step);
      const nextKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      if (nextKey <= state.dashboard.today.dateKey) {
        await selectDashboardDate(nextKey);
      }
      return;
    }

    if (e.target.closest('[data-date-today]')) {
      await selectDashboardDate(state.dashboard.today.dateKey);
      return;
    }

    const appsDateStep = e.target.closest('[data-apps-date-step]');
    if (appsDateStep) {
      const step = Number(appsDateStep.dataset.appsDateStep);
      const baseKey = state.appsDate || state.dashboard.today.dateKey;
      const dt = new Date(baseKey + 'T12:00:00');
      dt.setDate(dt.getDate() + step);
      const nextKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
      if (nextKey <= state.dashboard.today.dateKey) {
        await selectAppsDate(nextKey);
      }
      return;
    }

    if (e.target.closest('[data-apps-date-today]')) {
      await selectAppsDate(state.dashboard.today.dateKey);
      return;
    }

    if (e.target.closest('#checkUpdateBtn')) {
      await runCheckUpdate(false);
      return;
    }
    if (e.target.closest('#downloadUpdateBtn')) {
      await runDownloadUpdate();
      return;
    }
    if (e.target.closest('#installUpdateBtn')) {
      await runInstallUpdate();
      return;
    }
    if (e.target.closest('#openReleaseBtn')) {
      if (state.update.info?.releaseUrl) API.openExternal(state.update.info.releaseUrl);
      return;
    }

    if (e.target.closest('#applyRangeBtn')) {
      const s = document.getElementById('rangeStartInput')?.value;
      const en = document.getElementById('rangeEndInput')?.value;
      if (s && en) {
        state.customStart = s;
        state.customEnd = en;
        await loadCustomRange();
        toast(`Zeitraum geladen: ${s} bis ${en}`);
        renderView(true);
      }
      return;
    }

    const quickLim = e.target.closest('[data-quick-limit-target]');
    if (quickLim) {
      openLimitModal({
        targetType: quickLim.dataset.quickLimitType,
        target: quickLim.dataset.quickLimitTarget,
        label: quickLim.dataset.quickLimitLabel,
        minutes: 60
      });
      return;
    }

    if (e.target.closest('[data-open-limit-modal]')) { openLimitModal(); return; }

    const toggleLim = e.target.closest('[data-toggle-limit]');
    if (toggleLim) {
      const id = toggleLim.dataset.toggleLimit;
      const lim = state.dashboard.limits.find(l => l.id === id);
      if (lim) {
        await API.upsertLimit({ ...lim, enabled: !lim.enabled });
        await refreshDashboard(true);
      }
      return;
    }

    const delLim = e.target.closest('[data-delete-limit]');
    if (delLim) {
      const id = delLim.dataset.deleteLimit;
      await API.deleteLimit(id);
      toast('Limit gelöscht');
      await refreshDashboard(true);
      return;
    }

    const preset = e.target.closest('[data-focus-preset]');
    if (preset && !state.focus.running) {
      const mins = Number(preset.dataset.focusPreset) || 25;
      state.focus.totalSec = mins * 60;
      state.focus.remainingSec = mins * 60;
      renderView(true);
      return;
    }

    if (e.target.closest('#focusToggleBtn') || e.target.closest('#dashFocusToggleBtn')) { toggleFocusTimer(); return; }
    if (e.target.closest('#focusResetBtn') || e.target.closest('#dashFocusResetBtn')) { resetFocusTimer(); return; }

    const settingToggle = e.target.closest('[data-setting-toggle]');
    if (settingToggle) {
      const key = settingToggle.dataset.settingToggle;
      const next = !state.dashboard.settings[key];
      await API.updateSettings({ [key]: next });
      toast(key === 'autostart'
        ? (next ? 'Autostart mit Windows aktiviert' : 'Autostart deaktiviert')
        : 'Einstellung gespeichert');
      await refreshDashboard(true);
      return;
    }

    const modeBtn = e.target.closest('[data-set-mode]');
    if (modeBtn) {
      await API.updateSettings({ mode: modeBtn.dataset.setMode });
      await refreshDashboard(true);
      return;
    }

    const accentBtn = e.target.closest('[data-set-accent]');
    if (accentBtn) {
      await API.updateSettings({ accent: accentBtn.dataset.setAccent });
      await refreshDashboard(true);
      return;
    }

    const glassBtn = e.target.closest('[data-set-glass]');
    if (glassBtn) {
      await API.updateSettings({ glassIntensity: glassBtn.dataset.setGlass });
      await refreshDashboard(true);
      return;
    }

    const remExcl = e.target.closest('[data-remove-excluded]');
    if (remExcl) {
      const proc = remExcl.dataset.removeExcluded;
      const next = (state.dashboard.settings.excludedApps || []).filter(p => p !== proc);
      await API.updateSettings({ excludedApps: next });
      toast(`${proc} wieder im Tracking`);
      await refreshDashboard(true);
      return;
    }

    if (e.target.closest('#addExcludedBtn')) {
      const inp = document.getElementById('excludeAppInput');
      const val = (inp?.value || '').trim().toLowerCase().replace(/\.exe$/i, '');
      if (!val) return;
      const list = new Set(state.dashboard.settings.excludedApps || []);
      list.add(val);
      await API.updateSettings({ excludedApps: [...list] });
      toast(`${val} vom Tracking ausgeschlossen`);
      await refreshDashboard(true);
      return;
    }

    const copyBtn = e.target.closest('[data-copy-text]');
    if (copyBtn) {
      const txt = copyBtn.getAttribute('data-copy-text');
      if (txt && navigator.clipboard) {
        await navigator.clipboard.writeText(txt).catch(() => {});
        toast(`Kopiert: ${txt}`);
      }
      return;
    }

    if (e.target.closest('#regenSyncPinBtn')) {
      await API.regenerateSyncPin();
      toast('Neuer Verbindungs-PIN generiert');
      await refreshDashboard(true);
      return;
    }

    if (e.target.closest('#allowFirewallBtn')) {
      const res = await API.allowFirewall();
      if (res?.ok) toast('Windows-Firewall-Abfrage geöffnet (Port 47322 erlauben)', 4500);
      else toast(res?.error || 'Konnte Firewall nicht öffnen', 4000);
      return;
    }

    if (e.target.closest('#openExtFolderBtn')) {
      const res = await API.openExtensionFolder();
      toast(res?.path ? `Extension-Ordner: ${res.path}` : 'Ordner geöffnet');
      return;
    }

    if (e.target.closest('#resetDataBtn')) {
      openConfirm(
        'Alle Nutzungsdaten löschen?',
        'Deine gespeicherten Statistiken werden unwiderruflich zurückgesetzt. Einstellungen & Limits bleiben erhalten.',
        async () => {
          await API.clearData();
          toast('Daten zurückgesetzt');
          await refreshDashboard(false);
        }
      );
      return;
    }

    const actionBtn = e.target.closest('[data-action]');
    if (actionBtn) {
      const act = actionBtn.dataset.action;
      if (act === 'export-csv') {
        const res = await API.exportCSV(state.dashboard.today.dateKey);
        if (!res?.canceled) toast('CSV-Export gespeichert');
      } else if (act === 'export-json') {
        const res = await API.exportJSON();
        if (!res?.canceled) toast('JSON-Backup gespeichert');
      }
    }
  });

  // Delegated input & change events
  viewContainer?.addEventListener('input', e => {
    if (e.target.id === 'appsSearchInput') {
      state.appsQuery = e.target.value;
      const pos = e.target.selectionStart;
      renderView(true);
      const next = document.getElementById('appsSearchInput');
      if (next) { next.focus(); next.setSelectionRange(pos, pos); }
    } else if (e.target.id === 'sitesSearchInput') {
      state.sitesQuery = e.target.value;
      const pos = e.target.selectionStart;
      renderView(true);
      const next = document.getElementById('sitesSearchInput');
      if (next) { next.focus(); next.setSelectionRange(pos, pos); }
    } else if (e.target.id === 'focusLabelInput') {
      state.focus.label = e.target.value;
    }
  });

  viewContainer?.addEventListener('change', async e => {
    if (e.target.matches('[data-cat-change]')) {
      const type = e.target.dataset.catChange === 'app' ? 'apps' : 'domains';
      const key = e.target.dataset.catKey;
      const cat = e.target.value;
      await API.setCategory(type, key, cat);
      toast('Kategorie aktualisiert');
      await refreshDashboard(true);
    } else if (e.target.matches('[data-setting-number]')) {
      const key = e.target.dataset.settingNumber;
      await API.updateSettings({ [key]: Number(e.target.value) });
      toast('Einstellung gespeichert');
      await refreshDashboard(true);
    } else if (e.target.id === 'dashboardDateInput' && e.target.value) {
      await selectDashboardDate(e.target.value);
    } else if (e.target.id === 'appsDateInput' && e.target.value) {
      await selectAppsDate(e.target.value);
    }
  });

  // Live Electron events
  API.onAlert?.(alert => {
    if (alert?.title) toast(alert.title, 4200);
  });
  API.onNavigate?.(route => navigate(route));
  API.onSettingsChanged?.(settings => {
    if (state.dashboard) {
      state.dashboard.settings = settings;
      applyTheme(settings);
      updateChrome();
    }
  });
  API.onUpdateProgress?.(prog => {
    if (prog && typeof prog.percent === 'number') {
      state.update.progress = prog.percent;
      if (state.route === 'settings') renderView(true);
    }
  });

  // Periodically refresh dashboard when running natively
  if (API.isNative) {
    setInterval(async () => {
      if (!state.focus.running) {
        const fresh = await API.getDashboard();
        state.dashboard = fresh;
        updateChrome();
        if (state.route === 'dashboard') {
          renderView(true);
        }
      }
    }, 10000);
  }
}

async function init() {
  hydrateStaticIcons();
  bindGlobalEvents();
  await refreshDashboard(false);
  if (API.isNative) {
    setTimeout(() => runCheckUpdate(true), 4500);
  }
}

init();
