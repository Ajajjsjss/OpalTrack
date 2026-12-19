/**
 * OpalTrack — Atomic Persistent JSON Store
 * Zero native dependencies (never fails ABI compilation on Windows).
 * Writes atomically via temp file + rename, keeps rolling .bak backup,
 * and gracefully recovers from corrupt files.
 */

const fs = require('fs');
const path = require('path');
const {
  CATEGORIES,
  normalizeProcessName,
  getFriendlyAppName,
  categorizeApp,
  categorizeDomain,
  calculateFocusScore
} = require('./categories');

const SCHEMA_VERSION = 1;

function getDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDefaultData() {
  return {
    version: SCHEMA_VERSION,
    settings: {
      autostart: false,
      startMinimized: true,
      closeToTray: true,
      idleThresholdSec: 300, // 5 minutes
      dailyGoalSec: 6 * 3600, // 6 hours
      ignoreIncognito: true,
      trackingPaused: false,
      trackBrowserTitles: true,
      accent: 'opal',
      glassIntensity: 'high',
      notificationsEnabled: true,
      limitWarningPercent: 80,
      syncEnabled: true,
      syncPin: '',
      excludedApps: ['lockapp', 'screensaver', 'dwm', 'opaltrack'],
      excludedDomains: []
    },
    limits: [
      { id: 'lim-youtube', targetType: 'domain', target: 'youtube.com', label: 'YouTube', dailyLimitSec: 90 * 60, enabled: true },
      { id: 'lim-instagram', targetType: 'domain', target: 'instagram.com', label: 'Instagram', dailyLimitSec: 30 * 60, enabled: true },
      { id: 'lim-reddit', targetType: 'domain', target: 'reddit.com', label: 'Reddit', dailyLimitSec: 45 * 60, enabled: true },
      { id: 'lim-social-cat', targetType: 'category', target: 'social', label: 'Social Media', dailyLimitSec: 60 * 60, enabled: true }
    ],
    categoryOverrides: {
      apps: {},
      domains: {}
    },
    focusSessions: [],
    // days['YYYY-MM-DD'] = { totalSec, switches, hourly: [24 numbers], apps: { proc: { name, seconds, sessions, category, lastTitle } }, domains: { host: { seconds, sessions, category } }, notifiedLimits: {} }
    days: {}
  };
}

function createEmptyDay() {
  return {
    totalSec: 0,
    switches: 0,
    hourly: new Array(24).fill(0),
    apps: {},
    domains: {},
    notifiedLimits: {}
  };
}

class UsageStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.backupPath = filePath + '.bak';
    this.tempPath = filePath + '.tmp';
    this.saveTimer = null;
    this.dirty = false;
    this.data = this._load();
    this._lastTargetKey = null;
  }

  _ensureDir() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  _deepMergeDefaults(raw) {
    const defaults = getDefaultData();
    if (!raw || typeof raw !== 'object') return defaults;
    return {
      ...defaults,
      ...raw,
      version: SCHEMA_VERSION,
      settings: { ...defaults.settings, ...(raw.settings || {}) },
      categoryOverrides: {
        apps: { ...(raw.categoryOverrides?.apps || {}) },
        domains: { ...(raw.categoryOverrides?.domains || {}) }
      },
      limits: Array.isArray(raw.limits) ? raw.limits : defaults.limits,
      focusSessions: Array.isArray(raw.focusSessions) ? raw.focusSessions : [],
      days: raw.days && typeof raw.days === 'object' ? raw.days : {}
    };
  }

  _load() {
    this._ensureDir();
    for (const candidate of [this.filePath, this.backupPath]) {
      try {
        if (fs.existsSync(candidate)) {
          const text = fs.readFileSync(candidate, 'utf8');
          if (text.trim()) {
            return this._deepMergeDefaults(JSON.parse(text));
          }
        }
      } catch (err) {
        console.warn(`[OpalTrack Store] Could not read ${candidate}:`, err.message);
      }
    }
    return getDefaultData();
  }

  saveNow() {
    try {
      this._ensureDir();
      if (this.saveTimer) {
        clearTimeout(this.saveTimer);
        this.saveTimer = null;
      }
      const serialized = JSON.stringify(this.data, null, 2);
      if (fs.existsSync(this.filePath)) {
        try { fs.copyFileSync(this.filePath, this.backupPath); } catch {}
      }
      fs.writeFileSync(this.tempPath, serialized, 'utf8');
      fs.renameSync(this.tempPath, this.filePath);
      this.dirty = false;
      return true;
    } catch (err) {
      console.error('[OpalTrack Store] Failed to save:', err.message);
      return false;
    }
  }

  scheduleSave(delayMs = 4000) {
    this.dirty = true;
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.saveNow();
    }, delayMs);
  }

  ensureDay(dateKey = getDateKey()) {
    if (!this.data.days[dateKey]) {
      this.data.days[dateKey] = createEmptyDay();
    }
    const day = this.data.days[dateKey];
    if (!Array.isArray(day.hourly) || day.hourly.length !== 24) {
      day.hourly = new Array(24).fill(0);
    }
    if (!day.apps) day.apps = {};
    if (!day.domains) day.domains = {};
    if (!day.notifiedLimits) day.notifiedLimits = {};
    return day;
  }

  recordTick({ processName, windowTitle = '', domain = null, seconds = 1, timestamp = new Date() }) {
    if (!seconds || seconds <= 0) return null;
    if (this.data.settings.trackingPaused) return null;

    const proc = normalizeProcessName(processName);
    if (!proc || proc === 'unknown') return null;

    const excludedApps = (this.data.settings.excludedApps || []).map(normalizeProcessName);
    if (excludedApps.includes(proc)) return null;

    if (domain && this.data.settings.excludedDomains?.includes(domain)) {
      domain = null;
    }

    const dateKey = getDateKey(timestamp);
    const hour = timestamp.getHours();
    const day = this.ensureDay(dateKey);

    const targetKey = `${dateKey}|${proc}|${domain || ''}`;
    const isSwitch = this._lastTargetKey !== targetKey;
    this._lastTargetKey = targetKey;

    // Total & hourly
    day.totalSec += seconds;
    day.hourly[hour] = (day.hourly[hour] || 0) + seconds;
    if (isSwitch) day.switches += 1;

    // App bucket
    if (!day.apps[proc]) {
      day.apps[proc] = {
        name: getFriendlyAppName(proc),
        seconds: 0,
        sessions: 0,
        category: categorizeApp(proc, this.data.categoryOverrides.apps),
        lastTitle: ''
      };
    }
    const appEntry = day.apps[proc];
    appEntry.seconds += seconds;
    appEntry.category = categorizeApp(proc, this.data.categoryOverrides.apps);
    if (isSwitch) appEntry.sessions += 1;
    if (windowTitle) appEntry.lastTitle = String(windowTitle).slice(0, 140);

    // Domain bucket
    if (domain && domain !== '__PRIVATE__') {
      if (!day.domains[domain]) {
        day.domains[domain] = {
          seconds: 0,
          sessions: 0,
          category: categorizeDomain(domain, this.data.categoryOverrides.domains)
        };
      }
      const domEntry = day.domains[domain];
      domEntry.seconds += seconds;
      domEntry.category = categorizeDomain(domain, this.data.categoryOverrides.domains);
      if (isSwitch) domEntry.sessions += 1;
    }

    this.scheduleSave();
    return { dateKey, proc, domain, category: domain ? categorizeDomain(domain, this.data.categoryOverrides.domains) : appEntry.category };
  }

  getDaySummary(dateKey = getDateKey()) {
    const day = this.data.days[dateKey] || createEmptyDay();
    const categoryTotals = {};
    for (const catId of Object.keys(CATEGORIES)) categoryTotals[catId] = 0;

    // Prefer domain category when inside browser so Focus Score reflects actual website usage
    let browserDomainSec = 0;
    for (const [domain, info] of Object.entries(day.domains || {})) {
      const cat = categorizeDomain(domain, this.data.categoryOverrides.domains);
      categoryTotals[cat] = (categoryTotals[cat] || 0) + info.seconds;
      browserDomainSec += info.seconds;
    }

    let browserAppSec = 0;
    for (const [proc, info] of Object.entries(day.apps || {})) {
      const cat = categorizeApp(proc, this.data.categoryOverrides.apps);
      if (cat === 'browser') {
        browserAppSec += info.seconds;
      } else {
        categoryTotals[cat] = (categoryTotals[cat] || 0) + info.seconds;
      }
    }
    const unattributedBrowserSec = Math.max(0, browserAppSec - browserDomainSec);
    if (unattributedBrowserSec > 0) {
      categoryTotals.browser = (categoryTotals.browser || 0) + unattributedBrowserSec;
    }

    const apps = Object.entries(day.apps || {})
      .map(([id, info]) => ({
        id,
        name: info.name || getFriendlyAppName(id),
        seconds: info.seconds || 0,
        sessions: info.sessions || 0,
        category: categorizeApp(id, this.data.categoryOverrides.apps),
        lastTitle: info.lastTitle || ''
      }))
      .sort((a, b) => b.seconds - a.seconds);

    const domains = Object.entries(day.domains || {})
      .map(([domain, info]) => ({
        domain,
        seconds: info.seconds || 0,
        sessions: info.sessions || 0,
        category: categorizeDomain(domain, this.data.categoryOverrides.domains)
      }))
      .sort((a, b) => b.seconds - a.seconds);

    const focusScore = calculateFocusScore(categoryTotals);
    const productiveSec = (categoryTotals.productivity || 0) + (categoryTotals.development || 0);
    const distractionSec = (categoryTotals.social || 0) + (categoryTotals.gaming || 0) + (categoryTotals.entertainment || 0);

    return {
      dateKey,
      totalSec: day.totalSec || 0,
      switches: day.switches || 0,
      hourly: [...(day.hourly || new Array(24).fill(0))],
      focusScore,
      productiveSec,
      distractionSec,
      categoryTotals,
      apps,
      domains
    };
  }

  getRangeSummary(numDays = 7, endDate = new Date()) {
    const days = [];
    const appAgg = {};
    const domainAgg = {};
    const catAgg = {};
    const hourlyAgg = new Array(24).fill(0);
    let totalSec = 0;
    let totalSwitches = 0;
    let productiveSec = 0;
    let distractionSec = 0;

    for (let i = numDays - 1; i >= 0; i--) {
      const d = new Date(endDate);
      d.setDate(d.getDate() - i);
      const key = getDateKey(d);
      const sum = this.getDaySummary(key);
      days.push({
        dateKey: key,
        totalSec: sum.totalSec,
        focusScore: sum.focusScore,
        productiveSec: sum.productiveSec,
        distractionSec: sum.distractionSec,
        switches: sum.switches
      });
      totalSec += sum.totalSec;
      totalSwitches += sum.switches;
      productiveSec += sum.productiveSec;
      distractionSec += sum.distractionSec;

      for (let h = 0; h < 24; h++) hourlyAgg[h] += sum.hourly[h] || 0;
      for (const [k, v] of Object.entries(sum.categoryTotals)) {
        catAgg[k] = (catAgg[k] || 0) + v;
      }
      for (const app of sum.apps) {
        if (!appAgg[app.id]) appAgg[app.id] = { ...app, seconds: 0, sessions: 0 };
        appAgg[app.id].seconds += app.seconds;
        appAgg[app.id].sessions += app.sessions;
      }
      for (const dom of sum.domains) {
        if (!domainAgg[dom.domain]) domainAgg[dom.domain] = { ...dom, seconds: 0, sessions: 0 };
        domainAgg[dom.domain].seconds += dom.seconds;
        domainAgg[dom.domain].sessions += dom.sessions;
      }
    }

    const activeDays = Math.max(1, days.filter(d => d.totalSec > 0).length);
    return {
      numDays,
      totalSec,
      avgDailySec: Math.round(totalSec / activeDays),
      totalSwitches,
      productiveSec,
      distractionSec,
      focusScore: calculateFocusScore(catAgg),
      days,
      hourly: hourlyAgg,
      categoryTotals: catAgg,
      apps: Object.values(appAgg).sort((a, b) => b.seconds - a.seconds),
      domains: Object.values(domainAgg).sort((a, b) => b.seconds - a.seconds)
    };
  }

  getAvailableDates() {
    return Object.keys(this.data.days || {})
      .filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k) && (this.data.days[k]?.totalSec || 0) > 0)
      .sort()
      .reverse();
  }

  getCustomRangeSummary(startKey, endKey) {
    const start = new Date(startKey + 'T12:00:00');
    const end = new Date(endKey + 'T12:00:00');
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return this.getRangeSummary(7);
    }
    const from = start <= end ? start : end;
    const to = start <= end ? end : start;
    // Safety cap at 10 years so an accidental typo can't freeze the UI
    const diffDays = Math.min(3650, Math.max(0, Math.round((to - from) / 86400000)) + 1);

    const days = [];
    const appAgg = {};
    const domainAgg = {};
    const catAgg = {};
    const hourlyAgg = new Array(24).fill(0);
    let totalSec = 0;
    let totalSwitches = 0;
    let productiveSec = 0;
    let distractionSec = 0;

    for (let i = 0; i < diffDays; i++) {
      const d = new Date(from);
      d.setDate(d.getDate() + i);
      const key = getDateKey(d);
      const sum = this.getDaySummary(key);
      days.push({
        dateKey: key,
        totalSec: sum.totalSec,
        focusScore: sum.focusScore,
        productiveSec: sum.productiveSec,
        distractionSec: sum.distractionSec,
        switches: sum.switches
      });
      totalSec += sum.totalSec;
      totalSwitches += sum.switches;
      productiveSec += sum.productiveSec;
      distractionSec += sum.distractionSec;

      for (let h = 0; h < 24; h++) hourlyAgg[h] += sum.hourly[h] || 0;
      for (const [k, v] of Object.entries(sum.categoryTotals)) {
        catAgg[k] = (catAgg[k] || 0) + v;
      }
      for (const app of sum.apps) {
        if (!appAgg[app.id]) appAgg[app.id] = { ...app, seconds: 0, sessions: 0 };
        appAgg[app.id].seconds += app.seconds;
        appAgg[app.id].sessions += app.sessions;
      }
      for (const dom of sum.domains) {
        if (!domainAgg[dom.domain]) domainAgg[dom.domain] = { ...dom, seconds: 0, sessions: 0 };
        domainAgg[dom.domain].seconds += dom.seconds;
        domainAgg[dom.domain].sessions += dom.sessions;
      }
    }

    const activeDays = Math.max(1, days.filter(d => d.totalSec > 0).length);
    return {
      startKey: getDateKey(from),
      endKey: getDateKey(to),
      numDays: diffDays,
      activeDays: days.filter(d => d.totalSec > 0).length,
      totalSec,
      avgDailySec: Math.round(totalSec / activeDays),
      totalSwitches,
      productiveSec,
      distractionSec,
      focusScore: calculateFocusScore(catAgg),
      days,
      hourly: hourlyAgg,
      categoryTotals: catAgg,
      apps: Object.values(appAgg).sort((a, b) => b.seconds - a.seconds),
      domains: Object.values(domainAgg).sort((a, b) => b.seconds - a.seconds)
    };
  }

  getAllTimeSummary() {
    const dates = this.getAvailableDates();
    if (!dates.length) {
      const todayKey = getDateKey();
      return this.getCustomRangeSummary(todayKey, todayKey);
    }
    const oldest = dates[dates.length - 1];
    const newest = dates[0];
    return this.getCustomRangeSummary(oldest, newest);
  }

  getDashboardPayload() {
    const todayKey = getDateKey();
    const yDate = new Date();
    yDate.setDate(yDate.getDate() - 1);
    const yesterdayKey = getDateKey(yDate);

    return {
      today: this.getDaySummary(todayKey),
      yesterday: this.getDaySummary(yesterdayKey),
      week: this.getRangeSummary(7),
      month: this.getRangeSummary(30),
      allTime: this.getAllTimeSummary(),
      availableDates: this.getAvailableDates(),
      settings: { ...this.data.settings },
      limits: [...this.data.limits],
      focusSessions: this.data.focusSessions.slice(-30),
      categories: CATEGORIES,
      categoryOverrides: this.data.categoryOverrides
    };
  }

  updateSettings(patch) {
    this.data.settings = { ...this.data.settings, ...(patch || {}) };
    this.saveNow();
    return { ...this.data.settings };
  }

  upsertLimit(limit) {
    if (!limit || !limit.target || !limit.dailyLimitSec) return this.data.limits;
    const id = limit.id || `lim-${Date.now()}`;
    const entry = {
      id,
      targetType: limit.targetType || 'app',
      target: String(limit.target).trim().toLowerCase(),
      label: limit.label || limit.target,
      dailyLimitSec: Math.max(60, Number(limit.dailyLimitSec)),
      enabled: limit.enabled !== false
    };
    const idx = this.data.limits.findIndex(l => l.id === id);
    if (idx >= 0) this.data.limits[idx] = entry;
    else this.data.limits.push(entry);
    this.saveNow();
    return [...this.data.limits];
  }

  deleteLimit(id) {
    this.data.limits = this.data.limits.filter(l => l.id !== id);
    this.saveNow();
    return [...this.data.limits];
  }

  setCategoryOverride(type, key, category) {
    if (!['apps', 'domains'].includes(type) || !CATEGORIES[category]) return false;
    const normKey = String(key).trim().toLowerCase();
    this.data.categoryOverrides[type][normKey] = category;
    this.saveNow();
    return true;
  }

  addFocusSession(session) {
    const entry = {
      id: `fs-${Date.now()}`,
      label: session.label || 'Deep Focus',
      durationSec: Math.max(60, Number(session.durationSec) || 1500),
      completedAt: session.completedAt || new Date().toISOString(),
      completed: session.completed !== false
    };
    this.data.focusSessions.push(entry);
    if (this.data.focusSessions.length > 200) {
      this.data.focusSessions = this.data.focusSessions.slice(-200);
    }
    this.saveNow();
    return entry;
  }

  exportCSV(dateKey = getDateKey()) {
    const summary = this.getDaySummary(dateKey);
    const lines = ['Typ,Name,Kategorie,Sekunden,Minuten,Sitzungen'];
    for (const app of summary.apps) {
      lines.push(`App,"${app.name.replace(/"/g, '""')}",${CATEGORIES[app.category]?.label || app.category},${app.seconds},${(app.seconds / 60).toFixed(1)},${app.sessions}`);
    }
    for (const dom of summary.domains) {
      lines.push(`Webseite,"${dom.domain.replace(/"/g, '""')}",${CATEGORIES[dom.category]?.label || dom.category},${dom.seconds},${(dom.seconds / 60).toFixed(1)},${dom.sessions}`);
    }
    return lines.join('\n');
  }

  clearAllData() {
    const settings = { ...this.data.settings };
    const limits = [...this.data.limits];
    this.data = getDefaultData();
    this.data.settings = settings;
    this.data.limits = limits;
    this._lastTargetKey = null;
    this.saveNow();
  }
}

module.exports = {
  UsageStore,
  getDateKey,
  getDefaultData,
  createEmptyDay
};
