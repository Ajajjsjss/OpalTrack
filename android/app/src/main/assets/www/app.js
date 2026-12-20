/**
 * OpalTrack Mobile (Android Companion)
 * Connects securely over local Wi-Fi to the Windows OpalTrack desktop app
 * (port 47322 + 6-digit PIN), auto-refreshes every 5s, and caches the last
 * snapshot locally so all PC screen-time stats stay viewable offline.
 */

const CFG_KEY = 'opaltrack_mobile_cfg_v1';
const CACHE_KEY = 'opaltrack_mobile_cache_v1';

const DEFAULT_CATEGORIES = {
  productivity: { id: 'productivity', label: 'Produktivität', color: '#38BDF8', bg: 'rgba(56,189,248,0.15)' },
  development: { id: 'development', label: 'Entwicklung', color: '#8B5CF6', bg: 'rgba(139,92,246,0.16)' },
  communication: { id: 'communication', label: 'Kommunikation', color: '#34D399', bg: 'rgba(52,211,153,0.15)' },
  social: { id: 'social', label: 'Social Media', color: '#F472B6', bg: 'rgba(244,114,182,0.16)' },
  entertainment: { id: 'entertainment', label: 'Unterhaltung', color: '#FBBF24', bg: 'rgba(251,191,36,0.16)' },
  gaming: { id: 'gaming', label: 'Gaming', color: '#FB7185', bg: 'rgba(251,113,133,0.16)' },
  browser: { id: 'browser', label: 'Browser', color: '#94A3B8', bg: 'rgba(148,163,184,0.15)' },
  other: { id: 'other', label: 'Sonstiges', color: '#A1A1AA', bg: 'rgba(161,161,170,0.15)' }
};

function createDemoData() {
  const days = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    const sec = [21400, 24900, 19200, 27600, 16800, 22800, 25580][i];
    return { dateKey: d.toISOString().slice(0, 10), totalSec: sec, focusScore: [71, 78, 84, 63, 88, 75, 79][i], productiveSec: Math.round(sec * 0.62), distractionSec: Math.round(sec * 0.22), switches: [84, 92, 68, 118, 54, 89, 92][i] };
  });
  const apps = [
    { id: 'code', name: 'Visual Studio Code', seconds: 8420, sessions: 14, category: 'development' },
    { id: 'chrome', name: 'Google Chrome', seconds: 6180, sessions: 26, category: 'browser' },
    { id: 'discord', name: 'Discord', seconds: 2940, sessions: 19, category: 'communication' },
    { id: 'spotify', name: 'Spotify', seconds: 2460, sessions: 7, category: 'entertainment' },
    { id: 'notion', name: 'Notion', seconds: 1980, sessions: 8, category: 'productivity' },
    { id: 'steam', name: 'Steam', seconds: 840, sessions: 2, category: 'gaming' }
  ];
  const domains = [
    { domain: 'github.com', seconds: 2160, sessions: 12, category: 'development' },
    { domain: 'youtube.com', seconds: 1920, sessions: 9, category: 'entertainment' },
    { domain: 'chatgpt.com', seconds: 1140, sessions: 7, category: 'productivity' },
    { domain: 'reddit.com', seconds: 680, sessions: 6, category: 'social' },
    { domain: 'instagram.com', seconds: 540, sessions: 8, category: 'social' }
  ];
  const hourly = [0,0,0,0,0,0,0,420,1860,2940,3120,2640,1380,2400,3360,2880,2100,1560,920,0,0,0,0,0];
  const catTotals = { development: 11720, productivity: 3120, communication: 2940, entertainment: 4380, social: 1220, gaming: 840, browser: 1360 };
  const totalSec = apps.reduce((s, a) => s + a.seconds, 0);
  const weekTotal = days.reduce((s, d) => s + d.totalSec, 0);
  return {
    isDemo: true,
    pcName: 'Demo-PC',
    syncedAt: new Date().toISOString(),
    liveActivity: { processName: 'Visual Studio Code', domain: null, isIdle: false },
    categories: DEFAULT_CATEGORIES,
    today: { totalSec, focusScore: 79, productiveSec: 14840, distractionSec: 6440, switches: 92, hourly, apps, domains, categoryTotals: catTotals },
    yesterday: { totalSec: 22800 },
    week: { numDays: 7, totalSec: weekTotal, avgDailySec: Math.round(weekTotal / 7), focusScore: 77, productiveSec: Math.round(weekTotal * 0.62), distractionSec: Math.round(weekTotal * 0.22), days, hourly: hourly.map(v => v * 6), apps: apps.map(a => ({ ...a, seconds: a.seconds * 5, sessions: a.sessions * 6 })), domains: domains.map(d => ({ ...d, seconds: d.seconds * 5, sessions: d.sessions * 6 })), categoryTotals: Object.fromEntries(Object.entries(catTotals).map(([k, v]) => [k, Math.round(v * (weekTotal / totalSec))])) },
    month: { numDays: 30, totalSec: weekTotal * 4, avgDailySec: Math.round((weekTotal * 4) / 30), focusScore: 76, productiveSec: Math.round(weekTotal * 4 * 0.6), distractionSec: Math.round(weekTotal * 4 * 0.24), days, hourly: hourly.map(v => v * 22), apps: apps.map(a => ({ ...a, seconds: a.seconds * 22, sessions: a.sessions * 24 })), domains: domains.map(d => ({ ...d, seconds: d.seconds * 22, sessions: d.sessions * 24 })), categoryTotals: Object.fromEntries(Object.entries(catTotals).map(([k, v]) => [k, Math.round(v * ((weekTotal * 4) / totalSec))])) },
    settings: { dailyGoalSec: 6 * 3600 },
    limits: [
      { id: 'yt', targetType: 'domain', target: 'youtube.com', label: 'YouTube', dailyLimitSec: 2700, enabled: true },
      { id: 'ig', targetType: 'domain', target: 'instagram.com', label: 'Instagram', dailyLimitSec: 1800, enabled: true }
    ]
  };
}

function loadCfg() {
  try { return JSON.parse(localStorage.getItem(CFG_KEY) || '{}'); } catch { return {}; }
}
function saveCfg(cfg) { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); }
function loadCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch { return null; }
}
function saveCache(data) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch {}
}

const DAY_CACHE_KEY = 'opaltrack_mobile_days_v1';
function loadDayCache() {
  try { return JSON.parse(localStorage.getItem(DAY_CACHE_KEY) || '{}'); } catch { return {}; }
}
function saveDayCache(map) {
  try { localStorage.setItem(DAY_CACHE_KEY, JSON.stringify(map)); } catch {}
}
function todayKeyLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function shiftDateKey(baseKey, delta) {
  const d = new Date(baseKey + 'T12:00:00');
  d.setDate(d.getDate() + delta);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const state = {
  cfg: { pcUrl: '', pin: '', accent: 'opal', ...loadCfg() },
  data: loadCache(),
  dayCache: loadDayCache(),
  online: false,
  tab: loadCache() ? 'overview' : 'connect',
  selectedDate: todayKeyLocal(),
  selectedDay: null,
  appsRange: 'today',
  appsCat: 'all',
  sitesRange: 'today',
  reportsRange: 'week',
  customStart: shiftDateKey(todayKeyLocal(), -59),
  customEnd: todayKeyLocal(),
  customRange: null,
  query: '',
  syncing: false
};

if (!state.cfg.accent) state.cfg.accent = 'opal';
document.documentElement.setAttribute('data-accent', state.cfg.accent);

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function fmt(sec) {
  const s = Math.max(0, Math.round(sec || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}
function initials(name) {
  const clean = String(name || '?').replace(/\.(com|de|org|net|io|ai|tv)$/i, '');
  const p = clean.split(/[\s._-]+/).filter(Boolean);
  return p.length >= 2 ? (p[0][0] + p[1][0]).toUpperCase() : clean.slice(0, 2).toUpperCase();
}
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2400);
}
function normalizeUrl(raw) {
  let u = String(raw || '').trim();
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = 'http://' + u;
  u = u.replace(/\/+$/, '');
  if (!/:\d+$/.test(u)) u += ':47322';
  return u;
}

async function syncNow(silent = false) {
  if (!state.cfg.pcUrl || !state.cfg.pin || state.syncing) return false;
  state.syncing = true;
  try {
    const controller = new AbortController();
    const t = setTimeout(() => controller.abort(), 5000);
    const url = `${normalizeUrl(state.cfg.pcUrl)}/api/sync?pin=${encodeURIComponent(state.cfg.pin)}`;
    const res = await fetch(url, { headers: { 'X-Opal-Pin': state.cfg.pin }, signal: controller.signal });
    clearTimeout(t);
    if (res.status === 401) {
      state.online = false;
      if (!silent) toast('Falscher Verbindungs-PIN');
      updateHeader();
      return false;
    }
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const json = await res.json();
    if (json && json.today) {
      state.data = json;
      state.online = true;
      saveCache(json);
      updateHeader();
      const activeTag = document.activeElement?.tagName;
      const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';
      if (!silent || (!isTyping && state.tab !== 'connect')) {
        render();
      }
      if (!silent) toast('Mit PC synchronisiert!');
      return true;
    }
  } catch {
    state.online = false;
    updateHeader();
    if (!silent) toast('PC nicht erreichbar (gleiches WLAN?)');
  } finally {
    state.syncing = false;
  }
  return false;
}

async function fetchDay(dateKey) {
  if (state.data?.isDemo) {
    return { ...state.data.today, dateKey };
  }
  if (state.cfg.pcUrl && state.cfg.pin) {
    try {
      const url = `${normalizeUrl(state.cfg.pcUrl)}/api/day?date=${encodeURIComponent(dateKey)}&pin=${encodeURIComponent(state.cfg.pin)}`;
      const res = await fetch(url, { headers: { 'X-Opal-Pin': state.cfg.pin } });
      if (res.ok) {
        const json = await res.json();
        if (json?.day) {
          state.dayCache[dateKey] = json.day;
          saveDayCache(state.dayCache);
          return json.day;
        }
      }
    } catch {}
  }
  return state.dayCache[dateKey] || {
    dateKey, totalSec: 0, focusScore: 100, productiveSec: 0, distractionSec: 0,
    switches: 0, hourly: new Array(24).fill(0), apps: [], domains: [], categoryTotals: {}
  };
}

async function fetchRange(startKey, endKey) {
  if (state.data?.isDemo) {
    return { ...(state.data.allTime || state.data.month), startKey, endKey };
  }
  if (state.cfg.pcUrl && state.cfg.pin) {
    try {
      const url = `${normalizeUrl(state.cfg.pcUrl)}/api/range?start=${encodeURIComponent(startKey)}&end=${encodeURIComponent(endKey)}&pin=${encodeURIComponent(state.cfg.pin)}`;
      const res = await fetch(url, { headers: { 'X-Opal-Pin': state.cfg.pin } });
      if (res.ok) {
        const json = await res.json();
        if (json?.range) return json.range;
      }
    } catch {}
  }
  toast('Zeitraum benötigt WLAN-Verbindung zum PC');
  return state.data?.allTime || state.data?.month;
}

async function selectDate(dateKey) {
  const maxKey = state.data?.today?.dateKey || todayKeyLocal();
  if (!dateKey || dateKey > maxKey) return;
  state.selectedDate = dateKey;
  if (dateKey === maxKey) {
    state.selectedDay = null;
  } else {
    state.selectedDay = await fetchDay(dateKey);
  }
  render();
}

function updateHeader() {
  const pill = document.getElementById('syncStatusPill');
  const txt = document.getElementById('syncStatusText');
  const pcLbl = document.getElementById('pcNameLabel');
  pill.classList.remove('is-live', 'is-demo');
  if (state.online && state.data && !state.data.isDemo) {
    pill.classList.add('is-live');
    txt.textContent = 'Live';
  } else if (state.data?.isDemo) {
    pill.classList.add('is-demo');
    txt.textContent = 'Demo';
  } else {
    txt.textContent = 'Offline';
  }
  pcLbl.textContent = state.data?.pcName ? `${state.data.pcName}` : 'PC Bildschirmzeit';

  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('is-active', b.dataset.tab === state.tab));
}

function scoreRing(score = 0) {
  const s = Math.max(0, Math.min(100, Math.round(score)));
  const r = 17, c = 2 * Math.PI * r, off = c * (1 - s / 100);
  return `<svg width="42" height="42" viewBox="0 0 42 42" style="transform:rotate(-90deg)"><circle cx="21" cy="21" r="${r}" fill="none" stroke="rgba(255,255,255,0.09)" stroke-width="4"/><circle cx="21" cy="21" r="${r}" fill="none" stroke="var(--accent)" stroke-width="4" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/></svg>`;
}

function hourlyChart(hourly = []) {
  const vals = Array.from({ length: 24 }, (_, i) => Number(hourly[i] || 0));
  const max = Math.max(600, ...vals);
  const w = 340, h = 116, step = w / 24;
  const bars = vals.map((v, i) => {
    const bh = v > 0 ? Math.max(4, (v / max) * 86) : 2;
    const x = i * step + 2, y = 94 - bh;
    const fill = v === 0 ? 'rgba(255,255,255,0.07)' : 'var(--accent)';
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(step - 4).toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="${fill}" opacity="${v === 0 ? 1 : (0.55 + (v / max) * 0.45).toFixed(2)}"/>`
      + (i % 6 === 0 ? `<text x="${(x + 3).toFixed(1)}" y="111" fill="#636378" font-size="9">${String(i).padStart(2, '0')}</text>` : '');
  }).join('');
  return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;">${bars}</svg>`;
}

function trendChart(days = []) {
  if (!days.length) return `<div class="empty">Keine Daten</div>`;
  const max = Math.max(3600, ...days.map(d => d.totalSec || 0));
  const w = 340, h = 132, step = w / days.length, bw = Math.min(28, Math.max(5, step - 6));
  const names = ['So','Mo','Di','Mi','Do','Fr','Sa'];
  const bars = days.map((d, i) => {
    const bh = d.totalSec > 0 ? Math.max(4, (d.totalSec / max) * 96) : 2;
    const x = i * step + (step - bw) / 2, y = 108 - bh;
    const dt = new Date(d.dateKey + 'T12:00:00');
    const lbl = days.length <= 7 ? names[dt.getDay()] : (i % 5 === 0 ? `${dt.getDate()}.${dt.getMonth()+1}` : '');
    const isLast = i === days.length - 1;
    return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="4" fill="${isLast ? 'var(--accent-2)' : 'var(--accent)'}"/>`
      + (lbl ? `<text x="${(x + bw / 2).toFixed(1)}" y="126" text-anchor="middle" fill="${isLast ? '#f5f5f9' : '#636378'}" font-size="9.5">${lbl}</text>` : '');
  }).join('');
  return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block;">${bars}</svg>`;
}

function donutChart(catTotals = {}, cats = DEFAULT_CATEGORIES) {
  const entries = Object.entries(catTotals).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((s, [, v]) => s + v, 0);
  if (!total) return `<div class="empty">Keine Kategorien</div>`;
  const r = 46, c = 2 * Math.PI * r;
  let off = 0;
  const arcs = entries.map(([k, v]) => {
    const col = cats[k]?.color || '#94a3b8';
    const len = (v / total) * c;
    const seg = `<circle cx="58" cy="58" r="${r}" fill="none" stroke="${col}" stroke-width="15" stroke-dasharray="${Math.max(2, len - 2).toFixed(1)} ${c.toFixed(1)}" stroke-dashoffset="${(-off).toFixed(1)}"/>`;
    off += len;
    return seg;
  }).join('');
  const legend = entries.slice(0, 5).map(([k, v]) => `
    <div class="legend-row">
      <span><span class="legend-dot" style="background:${cats[k]?.color || '#94a3b8'}"></span>${esc(cats[k]?.label || k)}</span>
      <span class="tnum" style="font-weight:600">${fmt(v)}</span>
    </div>`).join('');
  return `<div class="donut-wrap">
    <div style="position:relative;width:116px;height:116px;flex-shrink:0">
      <svg width="116" height="116" viewBox="0 0 116 116" style="transform:rotate(-90deg)">${arcs}</svg>
      <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;">
        <div class="tnum" style="font-size:15px;font-weight:700">${fmt(total)}</div>
        <div style="font-size:10px;color:var(--muted)">Gesamt</div>
      </div>
    </div>
    <div class="donut-legend">${legend}</div>
  </div>`;
}

function usageRow(item, type, totalSec, cats) {
  const cat = cats[item.category] || DEFAULT_CATEGORIES.other;
  const name = type === 'app' ? item.name : item.domain;
  const pct = totalSec > 0 ? Math.max(1, Math.round((item.seconds / totalSec) * 100)) : 0;
  return `<div class="usage-row">
    <div class="avatar" style="background:${cat.bg};color:${cat.color}">${esc(initials(name))}</div>
    <div style="min-width:0">
      <div class="row-name">${esc(name)}</div>
      <div class="progress" style="height:4px;margin-top:5px"><div class="progress-fill" style="width:${pct}%;background:${cat.color}"></div></div>
      <div class="row-sub">${esc(cat.label)} • ${item.sessions || 0} Sitzungen</div>
    </div>
    <div><div class="row-time">${fmt(item.seconds)}</div><div class="row-pct">${pct}%</div></div>
  </div>`;
}

function renderOverview() {
  const d = state.data;
  if (!d) return renderConnect();
  const maxKey = d.today?.dateKey || todayKeyLocal();
  const isToday = !state.selectedDate || state.selectedDate === maxKey;
  const today = isToday ? d.today : (state.selectedDay || d.today);
  const activeKey = today.dateKey || maxKey;
  const { yesterday, settings, limits = [], liveActivity } = d;
  const cats = d.categories || DEFAULT_CATEGORIES;
  const goal = settings?.dailyGoalSec || 6 * 3600;
  const goalPct = Math.min(100, Math.round((today.totalSec / goal) * 100));
  const ySec = yesterday?.totalSec || 0;
  const diffPct = isToday && ySec > 0 ? Math.round(((today.totalSec - ySec) / ySec) * 100) : null;
  const prodPct = today.totalSec > 0 ? Math.round((today.productiveSec / today.totalSec) * 100) : 0;
  const syncTime = d.syncedAt ? new Date(d.syncedAt).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : '';

  const banner = isToday && state.online && liveActivity && !liveActivity.isIdle
    ? `<div class="live-banner"><span class="pulse-dot"></span><div><strong>Gerade aktiv:</strong> ${esc(liveActivity.domain || liveActivity.processName)}</div></div>`
    : `<div class="live-banner is-offline"><span>${d.isDemo ? '✨ Demo-Daten — verbinde deinen PC im Tab „PC“' : (isToday ? `Letzter Stand vom PC: ${syncTime || 'gespeichert'}` : `Archiv-Ansicht: ${activeKey}`)}</span></div>`;

  const limitRows = limits.filter(l => l.enabled).slice(0, 3).map(l => {
    let used = 0;
    if (l.targetType === 'app') used = today.apps.find(a => a.id === l.target)?.seconds || 0;
    else if (l.targetType === 'domain') used = today.domains.find(x => x.domain === l.target)?.seconds || 0;
    else used = today.categoryTotals?.[l.target] || 0;
    const pct = Math.min(100, Math.round((used / l.dailyLimitSec) * 100));
    const cls = pct >= 100 ? 'danger' : pct >= 80 ? 'warn' : 'ok';
    return `<div style="margin-bottom:10px">
      <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:5px">
        <span style="font-weight:600">${esc(l.label)}</span>
        <span class="tnum" style="color:var(--muted)">${fmt(used)} / ${fmt(l.dailyLimitSec)}</span>
      </div>
      <div class="progress"><div class="progress-fill ${cls}" style="width:${pct}%"></div></div>
    </div>`;
  }).join('');

  return `
    ${banner}
    <div class="date-bar">
      <button class="date-nav-btn" data-date-step="-1" type="button" aria-label="Vorheriger Tag">◀</button>
      <input class="date-input" id="mobileDateInput" type="date" value="${esc(activeKey)}" max="${esc(maxKey)}" />
      <button class="date-nav-btn" data-date-step="1" type="button" aria-label="Nächster Tag" ${isToday ? 'disabled' : ''}>▶</button>
      ${!isToday ? `<button class="date-nav-btn" data-date-today="1" style="width:auto;padding:0 10px;font-size:11.5px;font-weight:600" type="button">Heute</button>` : ''}
    </div>
    <div class="card card-hero">
      <div class="hero-flex">
        <div>
          <div style="font-size:11.5px;color:var(--muted);font-weight:600;text-transform:uppercase;letter-spacing:0.06em;">${isToday ? 'Heute am PC' : `PC am ${activeKey}`}</div>
          <div class="hero-time tnum">${fmt(today.totalSec)}</div>
          <div style="display:flex;align-items:center;gap:8px;">
            ${diffPct !== null ? `<span class="delta ${diffPct <= 0 ? 'good' : 'bad'}">${diffPct > 0 ? '+' : ''}${diffPct}%</span><span style="font-size:11.5px;color:var(--muted)">vs. gestern</span>` : `<span style="font-size:11.5px;color:var(--muted)">Ziel: ${fmt(goal)} (${goalPct}%)</span>`}
          </div>
        </div>
        <div class="hero-ring-wrap">
          <svg width="78" height="78" viewBox="0 0 78 78" style="transform:rotate(-90deg)">
            <circle cx="39" cy="39" r="33" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="6"/>
            <circle cx="39" cy="39" r="33" fill="none" stroke="var(--accent)" stroke-width="6" stroke-linecap="round" stroke-dasharray="207.3" stroke-dashoffset="${(207.3 * (1 - Math.max(0, Math.min(100, today.focusScore || 0)) / 100)).toFixed(1)}"/>
          </svg>
          <div class="hero-ring-txt">
            <div class="tnum" style="font-size:20px;font-weight:700;line-height:1">${today.focusScore}</div>
            <div style="font-size:9px;color:var(--muted);text-transform:uppercase;margin-top:2px">Score</div>
          </div>
        </div>
      </div>
      ${(() => {
        const tot = Math.max(1, today.totalSec);
        const comm = today.categoryTotals?.communication || 0;
        const pP = Math.round((today.productiveSec / tot) * 100);
        const cP = Math.round((comm / tot) * 100);
        const dP = Math.round((today.distractionSec / tot) * 100);
        return `
          <div class="split-bar">
            <div class="split-seg" style="width:${Math.max(today.productiveSec ? 2 : 0, pP)}%;background:linear-gradient(90deg,#38bdf8,#8b5cf6)"></div>
            <div class="split-seg" style="width:${Math.max(comm ? 2 : 0, cP)}%;background:#34d399"></div>
            <div class="split-seg" style="width:${Math.max(today.distractionSec ? 2 : 0, dP)}%;background:#fb7185"></div>
          </div>
          <div class="split-legend">
            <span><span class="split-dot" style="background:#8b5cf6"></span>Produktiv ${pP}%</span>
            <span><span class="split-dot" style="background:#34d399"></span>Chat ${cP}%</span>
            <span><span class="split-dot" style="background:#fb7185"></span>Ablenkung ${dP}%</span>
          </div>
        `;
      })()}
    </div>

    <div class="kpi-row">
      <div class="kpi-mini">
        <div style="display:flex;justify-content:center;margin-bottom:4px">${scoreRing(today.focusScore)}</div>
        <div class="kpi-mini-val">${today.focusScore}</div>
        <div class="kpi-mini-lbl">Fokus-Score</div>
      </div>
      <div class="kpi-mini" style="display:flex;flex-direction:column;justify-content:center">
        <div class="kpi-mini-val" style="color:var(--ok)">${prodPct}%</div>
        <div class="kpi-mini-lbl">Produktiv</div>
      </div>
      <div class="kpi-mini" style="display:flex;flex-direction:column;justify-content:center">
        <div class="kpi-mini-val" style="color:var(--warn)">${today.switches || 0}</div>
        <div class="kpi-mini-lbl">Wechsel</div>
      </div>
    </div>

    <div class="card">
      <div class="card-head"><div><div class="card-title">Aktivität nach Uhrzeit</div><div class="card-sub">Heute pro Stunde</div></div></div>
      ${hourlyChart(today.hourly)}
    </div>

    ${limitRows ? `<div class="card"><div class="card-head"><div class="card-title">Tageslimits</div></div>${limitRows}</div>` : ''}

    <div class="card">
      <div class="card-head"><div class="card-title">Top Apps heute</div></div>
      <div class="row-list">${today.apps.slice(0, 5).map(a => usageRow(a, 'app', today.totalSec, cats)).join('') || '<div class="empty">Noch keine Apps</div>'}</div>
    </div>

    <div class="card">
      <div class="card-head"><div class="card-title">Top Webseiten heute</div></div>
      <div class="row-list">${today.domains.slice(0, 5).map(x => usageRow(x, 'domain', today.domains.reduce((s, r) => s + r.seconds, 0), cats)).join('') || '<div class="empty">Noch keine Webseiten</div>'}</div>
    </div>
  `;
}

function renderListView(type) {
  const d = state.data;
  if (!d) return renderConnect();
  const range = type === 'app' ? state.appsRange : state.sitesRange;
  const src = range === 'week' ? d.week : range === 'month' ? d.month : range === 'all' ? (d.allTime || d.month) : d.today;
  const cats = d.categories || DEFAULT_CATEGORIES;
  const raw = (type === 'app' ? src.apps : src.domains) || [];
  const q = state.query.trim().toLowerCase();
  const filtered = raw.filter(item => {
    const matchCat = type === 'domain' || state.appsCat === 'all' || item.category === state.appsCat;
    const lbl = (type === 'app' ? item.name : item.domain).toLowerCase();
    return matchCat && (!q || lbl.includes(q));
  });
  const total = raw.reduce((s, x) => s + x.seconds, 0);

  return `
    <div class="segmented">
      ${['today', 'week', 'month', 'all'].map(r => `<button class="seg-btn ${range === r ? 'is-active' : ''}" data-range-type="${type}" data-range="${r}">${r === 'today' ? 'Heute' : r === 'week' ? '7T' : r === 'month' ? '30T' : 'Gesamt'}</button>`).join('')}
    </div>
    <div class="field"><input class="input" id="searchBox" type="search" ${window.OpalNative?.openSearchDialog ? 'readonly' : ''} placeholder="${type === 'app' ? 'App suchen...' : 'Domain suchen...'}" value="${esc(state.query)}" /></div>
    ${type === 'app' ? `<div class="chips">
      <button class="chip ${state.appsCat === 'all' ? 'is-active' : ''}" data-cat="all">Alle</button>
      ${Object.values(cats).map(c => `<button class="chip ${state.appsCat === c.id ? 'is-active' : ''}" data-cat="${c.id}">${esc(c.label)}</button>`).join('')}
    </div>` : ''}
    <div class="card">
      <div class="card-head">
        <div class="card-title">${type === 'app' ? 'PC-Programme' : 'Besuchte Webseiten'}</div>
        <div class="card-sub tnum">${filtered.length} Einträge • ${fmt(total)}</div>
      </div>
      <div class="row-list">
        ${filtered.map(item => usageRow(item, type, total, cats)).join('') || '<div class="empty">Keine Einträge gefunden</div>'}
      </div>
    </div>
  `;
}

function renderReports() {
  const d = state.data;
  if (!d) return renderConnect();
  const src = state.reportsRange === 'month' ? d.month
    : state.reportsRange === 'all' ? (d.allTime || d.month)
    : state.reportsRange === 'custom' ? (state.customRange || d.allTime || d.month)
    : d.week;
  const maxKey = d.today?.dateKey || todayKeyLocal();
  const maxH = Math.max(1, ...(src.hourly || []));
  const heat = Array.from({ length: 24 }, (_, h) => {
    const v = (src.hourly || [])[h] || 0;
    const alpha = v === 0 ? 0.04 : 0.14 + (v / maxH) * 0.72;
    return `<div class="heat-cell" style="background:rgba(139,92,246,${alpha.toFixed(2)});color:${alpha > 0.5 ? '#fff' : 'var(--muted)'}">${String(h).padStart(2, '0')}</div>`;
  }).join('');

  return `
    <div class="segmented">
      <button class="seg-btn ${state.reportsRange === 'week' ? 'is-active' : ''}" data-rep="week">7T</button>
      <button class="seg-btn ${state.reportsRange === 'month' ? 'is-active' : ''}" data-rep="month">30T</button>
      <button class="seg-btn ${state.reportsRange === 'all' ? 'is-active' : ''}" data-rep="all">Gesamt</button>
      <button class="seg-btn ${state.reportsRange === 'custom' ? 'is-active' : ''}" data-rep="custom">Zeitraum</button>
    </div>
    ${state.reportsRange === 'custom' ? `
      <div class="card">
        <div class="range-grid">
          <div><label class="label">Von</label><input class="date-input" style="width:100%" id="repStartInput" type="date" value="${esc(state.customStart)}" max="${esc(maxKey)}" /></div>
          <div><label class="label">Bis</label><input class="date-input" style="width:100%" id="repEndInput" type="date" value="${esc(state.customEnd)}" max="${esc(maxKey)}" /></div>
        </div>
        <button class="btn btn-primary" id="applyMobRangeBtn" type="button">Zeitraum laden</button>
      </div>
    ` : ''}
    <div class="kpi-row">
      <div class="kpi-mini"><div class="kpi-mini-val">${fmt(src.totalSec)}</div><div class="kpi-mini-lbl">Gesamt</div></div>
      <div class="kpi-mini"><div class="kpi-mini-val" style="color:var(--accent-2)">${fmt(src.avgDailySec)}</div><div class="kpi-mini-lbl">Ø / Tag</div></div>
      <div class="kpi-mini"><div class="kpi-mini-val" style="color:var(--ok)">${src.focusScore}</div><div class="kpi-mini-lbl">Ø Score</div></div>
    </div>
    <div class="card">
      <div class="card-head"><div class="card-title">Tagesverlauf</div></div>
      ${trendChart(src.days)}
    </div>
    <div class="card">
      <div class="card-head"><div class="card-title">Kategorien</div></div>
      ${donutChart(src.categoryTotals, d.categories || DEFAULT_CATEGORIES)}
    </div>
    <div class="card">
      <div class="card-head"><div class="card-title">Spitzenzeiten</div><div class="card-sub">Aktive Stunden (00–23)</div></div>
      <div class="heatmap">${heat}</div>
    </div>
  `;
}

function renderConnect() {
  const accents = [
    { id: 'opal', label: 'Opal', g: 'linear-gradient(135deg,#a78bfa,#38bdf8)' },
    { id: 'cyan', label: 'Arctic', g: 'linear-gradient(135deg,#7dd3fc,#2dd4bf)' },
    { id: 'emerald', label: 'Emerald', g: 'linear-gradient(135deg,#6ee7b7,#22d3ee)' },
    { id: 'amber', label: 'Amber', g: 'linear-gradient(135deg,#fde68a,#fb7185)' },
    { id: 'mono', label: 'Pearl', g: 'linear-gradient(135deg,#fff,#8f8fa3)' }
  ];
  const hasNative = typeof window !== 'undefined' && window.OpalNative && typeof window.OpalNative.openConnectDialog === 'function';
  return `
    <div class="card card-hero">
      <div class="card-title" style="font-size:16px">Mit Windows-PC verbinden</div>
      <div class="card-sub" style="margin-bottom:14px">Öffne am PC in <strong>OpalTrack → Einstellungen → Android Handy-Sync</strong> und gib Adresse + PIN ein (gleiches WLAN).</div>
      ${hasNative ? `
        <div class="field">
          <label class="label">PC-IP-Adresse</label>
          <button type="button" class="input" id="nativeIpBtn" style="text-align:left;color:${state.cfg.pcUrl ? 'var(--text)' : '#717188'}">${esc(state.cfg.pcUrl || 'Tippen zum Eingeben (z. B. 192.168.178.42)')}</button>
        </div>
        <div class="field">
          <label class="label">6-stelliger Verbindungs-PIN</label>
          <button type="button" class="input tnum" id="nativePinBtn" style="text-align:left;letter-spacing:${state.cfg.pin ? '0.16em' : '0'};color:${state.cfg.pin ? 'var(--text)' : '#717188'}">${esc(state.cfg.pin || 'Tippen zum Eingeben (z. B. 123456)')}</button>
        </div>
        <button class="btn btn-primary" id="openNativeConnectBtn" type="button">IP &amp; PIN eingeben / Verbinden</button>
      ` : `
        <form id="connectForm">
          <div class="field">
            <label class="label">PC-IP-Adresse (z. B. 192.168.178.42)</label>
            <input class="input tnum" id="pcUrlInput" type="text" placeholder="192.168.178.42" value="${esc(state.cfg.pcUrl)}" required />
          </div>
          <div class="field">
            <label class="label">6-stelliger Verbindungs-PIN</label>
            <input class="input tnum" id="pcPinInput" type="text" inputmode="numeric" maxlength="6" placeholder="123456" value="${esc(state.cfg.pin)}" required />
          </div>
          <button class="btn btn-primary" type="submit">Mit PC verbinden</button>
        </form>
      `}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px">
        <button class="btn" id="syncNowBtn" type="button">Jetzt syncen</button>
        <button class="btn" id="demoBtn" type="button">Demo ansehen</button>
      </div>
    </div>

    <div class="card">
      <div class="card-head"><div class="card-title">Design &amp; Akzentfarbe</div></div>
      <div class="swatches">
        ${accents.map(a => `<button class="swatch ${state.cfg.accent === a.id ? 'is-active' : ''}" data-accent="${a.id}" type="button"><span class="sw-dot" style="background:${a.g}"></span>${a.label}</button>`).join('')}
      </div>
    </div>

    <div class="card">
      <div class="card-head"><div class="card-title">Speicher &amp; Datenschutz</div></div>
      <div style="font-size:12.5px;color:var(--muted);margin-bottom:12px">Alle Nutzungsdaten bleiben 100 % lokal zwischen deinem Windows-PC und diesem Handy.</div>
      <button class="btn btn-danger" id="clearCacheBtn" type="button">Gespeicherte Daten löschen</button>
    </div>
  `;
}

function render() {
  const el = document.getElementById('content');
  if (state.tab === 'overview') el.innerHTML = renderOverview();
  else if (state.tab === 'apps') el.innerHTML = renderListView('app');
  else if (state.tab === 'sites') el.innerHTML = renderListView('domain');
  else if (state.tab === 'reports') el.innerHTML = renderReports();
  else el.innerHTML = renderConnect();
  updateHeader();
}

document.getElementById('tabbar').addEventListener('click', e => {
  const btn = e.target.closest('.tab-btn');
  if (!btn) return;
  state.tab = btn.dataset.tab;
  state.query = '';
  document.getElementById('content').scrollTop = 0;
  render();
});

document.getElementById('syncStatusPill').addEventListener('click', () => {
  if (state.cfg.pcUrl && state.cfg.pin) syncNow(false);
  else { state.tab = 'connect'; render(); }
});

document.getElementById('content').addEventListener('click', e => {
  const rng = e.target.closest('[data-range]');
  if (rng) {
    if (rng.dataset.rangeType === 'app') state.appsRange = rng.dataset.range;
    else state.sitesRange = rng.dataset.range;
    render(); return;
  }
  const cat = e.target.closest('[data-cat]');
  if (cat) { state.appsCat = cat.dataset.cat; render(); return; }
  const rep = e.target.closest('[data-rep]');
  if (rep) {
    state.reportsRange = rep.dataset.rep;
    if (state.reportsRange === 'custom' && !state.customRange) {
      fetchRange(state.customStart, state.customEnd).then(r => { state.customRange = r; render(); });
    }
    render(); return;
  }
  const stepBtn = e.target.closest('[data-date-step]');
  if (stepBtn) {
    const base = state.selectedDate || state.data?.today?.dateKey || todayKeyLocal();
    const next = shiftDateKey(base, Number(stepBtn.dataset.dateStep));
    selectDate(next); return;
  }
  if (e.target.closest('[data-date-today]')) {
    selectDate(state.data?.today?.dateKey || todayKeyLocal()); return;
  }
  if (e.target.closest('#applyMobRangeBtn')) {
    const s = document.getElementById('repStartInput')?.value;
    const en = document.getElementById('repEndInput')?.value;
    if (s && en) {
      state.customStart = s;
      state.customEnd = en;
      toast('Lade Zeitraum...');
      fetchRange(s, en).then(r => { state.customRange = r; render(); toast(`${s} bis ${en}`); });
    }
    return;
  }
  const acc = e.target.closest('[data-accent]');
  if (acc) {
    state.cfg.accent = acc.dataset.accent;
    saveCfg(state.cfg);
    document.documentElement.setAttribute('data-accent', state.cfg.accent);
    render(); return;
  }
  if (e.target.closest('#openNativeConnectBtn') || e.target.closest('#nativeIpBtn') || e.target.closest('#nativePinBtn')) {
    if (window.OpalNative?.openConnectDialog) {
      window.OpalNative.openConnectDialog(state.cfg.pcUrl || '', state.cfg.pin || '');
    }
    return;
  }
  if (e.target.id === 'searchBox' && window.OpalNative?.openSearchDialog) {
    window.OpalNative.openSearchDialog(state.query || '');
    return;
  }
  if (e.target.closest('#demoBtn')) {
    state.data = createDemoData();
    state.online = false;
    state.tab = 'overview';
    render();
    toast('Demo-Ansicht geladen');
    return;
  }
  if (e.target.closest('#syncNowBtn')) { syncNow(false); return; }
  if (e.target.closest('#clearCacheBtn')) {
    localStorage.removeItem(CACHE_KEY);
    state.data = null;
    state.online = false;
    render();
    toast('Cache gelöscht');
  }
});

window.onNativeConnect = async function(rawUrl, rawPin) {
  const url = normalizeUrl(rawUrl || '');
  const pin = String(rawPin || '').trim();
  if (!url || !pin) {
    toast('Bitte IP-Adresse und PIN eingeben');
    return;
  }
  state.cfg.pcUrl = url;
  state.cfg.pin = pin;
  saveCfg(state.cfg);
  render();
  toast('Verbinde mit PC...');
  const ok = await syncNow(false);
  if (ok) {
    state.tab = 'overview';
    render();
  }
};

window.onNativeSearch = function(query) {
  state.query = String(query || '');
  render();
};

window.onNativeDemo = function() {
  state.data = createDemoData();
  state.online = false;
  state.tab = 'overview';
  render();
};

document.getElementById('content').addEventListener('submit', async e => {
  if (e.target.id === 'connectForm') {
    e.preventDefault();
    const url = normalizeUrl(document.getElementById('pcUrlInput').value);
    const pin = document.getElementById('pcPinInput').value.trim();
    state.cfg.pcUrl = url;
    state.cfg.pin = pin;
    saveCfg(state.cfg);
    toast('Verbinde...');
    const ok = await syncNow(false);
    if (ok) { state.tab = 'overview'; render(); }
  }
});

document.getElementById('content').addEventListener('input', e => {
  if (e.target.id === 'searchBox') {
    state.query = e.target.value;
    const p = e.target.selectionStart;
    render();
    const inp = document.getElementById('searchBox');
    if (inp) { inp.focus(); inp.setSelectionRange(p, p); }
  }
});

document.getElementById('content').addEventListener('change', e => {
  if (e.target.id === 'mobileDateInput' && e.target.value) {
    selectDate(e.target.value);
  }
});

// Auto-connect if running directly from PC's mobile web server
if (location.protocol === 'http:' && !state.cfg.pcUrl) {
  state.cfg.pcUrl = location.origin;
  saveCfg(state.cfg);
}

render();
if (state.cfg.pcUrl && state.cfg.pin) syncNow(true);
setInterval(() => { if (state.cfg.pcUrl && state.cfg.pin) syncNow(true); }, 5000);
