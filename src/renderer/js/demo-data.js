/**
 * OpalTrack — Realistic German Demo Dataset (used ONLY in Browser Preview mode)
 */

const CATEGORIES = {
  productivity: { id: 'productivity', label: 'Produktivität', color: '#38BDF8', bg: 'rgba(56, 189, 248, 0.14)', score: 1.0 },
  development: { id: 'development', label: 'Entwicklung', color: '#8B5CF6', bg: 'rgba(139, 92, 246, 0.15)', score: 1.0 },
  communication: { id: 'communication', label: 'Kommunikation', color: '#34D399', bg: 'rgba(52, 211, 153, 0.14)', score: 0.45 },
  social: { id: 'social', label: 'Social Media', color: '#F472B6', bg: 'rgba(244, 114, 182, 0.15)', score: -0.6 },
  entertainment: { id: 'entertainment', label: 'Unterhaltung', color: '#FBBF24', bg: 'rgba(251, 191, 36, 0.15)', score: -0.45 },
  gaming: { id: 'gaming', label: 'Gaming', color: '#FB7185', bg: 'rgba(251, 113, 133, 0.15)', score: -0.5 },
  browser: { id: 'browser', label: 'Browser', color: '#94A3B8', bg: 'rgba(148, 163, 184, 0.14)', score: 0.1 },
  other: { id: 'other', label: 'Sonstiges', color: '#A1A1AA', bg: 'rgba(161, 161, 170, 0.14)', score: 0.0 }
};

function dateKeyOffset(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function createDemoDashboard() {
  const todayApps = [
    { id: 'code', name: 'Visual Studio Code', seconds: 8420, sessions: 14, category: 'development', lastTitle: 'app.js — OpalTrack' },
    { id: 'chrome', name: 'Google Chrome', seconds: 6180, sessions: 26, category: 'browser', lastTitle: 'GitHub · Dashboard' },
    { id: 'discord', name: 'Discord', seconds: 2940, sessions: 19, category: 'communication', lastTitle: '#entwicklung — Team' },
    { id: 'spotify', name: 'Spotify', seconds: 2460, sessions: 7, category: 'entertainment', lastTitle: 'Deep Focus Lo-Fi' },
    { id: 'notion', name: 'Notion', seconds: 1980, sessions: 8, category: 'productivity', lastTitle: 'Wochenplan & Ziele' },
    { id: 'figma', name: 'Figma', seconds: 1620, sessions: 5, category: 'productivity', lastTitle: 'OpalTrack UI System' },
    { id: 'windowsterminal', name: 'Windows Terminal', seconds: 1140, sessions: 11, category: 'development', lastTitle: 'npm run dist:win' },
    { id: 'steam', name: 'Steam', seconds: 840, sessions: 2, category: 'gaming', lastTitle: 'Bibliothek' }
  ];

  const todayDomains = [
    { domain: 'github.com', seconds: 2160, sessions: 12, category: 'development' },
    { domain: 'youtube.com', seconds: 1920, sessions: 9, category: 'entertainment' },
    { domain: 'chatgpt.com', seconds: 1140, sessions: 7, category: 'productivity' },
    { domain: 'reddit.com', seconds: 680, sessions: 6, category: 'social' },
    { domain: 'instagram.com', seconds: 540, sessions: 8, category: 'social' },
    { domain: 'docs.google.com', seconds: 420, sessions: 3, category: 'productivity' },
    { domain: 'developer.mozilla.org', seconds: 360, sessions: 4, category: 'development' }
  ];

  const hourly = [
    0, 0, 0, 0, 0, 0, 0, 420, 1860, 2940, 3120, 2640,
    1380, 2400, 3360, 2880, 2100, 1560, 920, 0, 0, 0, 0, 0
  ];

  const categoryTotals = {
    development: 12080,
    productivity: 5160,
    communication: 2940,
    entertainment: 4380,
    social: 1220,
    gaming: 840,
    browser: 0,
    other: 0
  };

  const totalSec = todayApps.reduce((a, b) => a + b.seconds, 0);

  const weekDays = [
    { dateKey: dateKeyOffset(6), totalSec: 21400, focusScore: 71, productiveSec: 12200, distractionSec: 5100, switches: 84 },
    { dateKey: dateKeyOffset(5), totalSec: 24900, focusScore: 78, productiveSec: 15800, distractionSec: 4600, switches: 92 },
    { dateKey: dateKeyOffset(4), totalSec: 19200, focusScore: 84, productiveSec: 13900, distractionSec: 2600, switches: 68 },
    { dateKey: dateKeyOffset(3), totalSec: 27600, focusScore: 63, productiveSec: 13200, distractionSec: 8400, switches: 118 },
    { dateKey: dateKeyOffset(2), totalSec: 16800, focusScore: 88, productiveSec: 12900, distractionSec: 1900, switches: 54 },
    { dateKey: dateKeyOffset(1), totalSec: 22800, focusScore: 75, productiveSec: 14100, distractionSec: 4800, switches: 89 },
    { dateKey: dateKeyOffset(0), totalSec, focusScore: 79, productiveSec: 17240, distractionSec: 6440, switches: 92 }
  ];

  const monthDays = Array.from({ length: 30 }, (_, i) => {
    const ago = 29 - i;
    if (ago < 7) return weekDays[6 - ago];
    const seed = ((i * 7919) % 100) / 100;
    const t = Math.round(14000 + seed * 16500);
    const fs = Math.round(58 + seed * 34);
    return {
      dateKey: dateKeyOffset(ago),
      totalSec: t,
      focusScore: fs,
      productiveSec: Math.round(t * 0.56),
      distractionSec: Math.round(t * 0.24),
      switches: Math.round(45 + seed * 70)
    };
  });

  const baseCatTotal = Object.values(categoryTotals).reduce((a, b) => a + b, 0) || 1;
  const weekTotal = weekDays.reduce((a, d) => a + d.totalSec, 0);
  const monthTotal = monthDays.reduce((a, d) => a + d.totalSec, 0);
  const scaleCats = targetTotal => Object.fromEntries(
    Object.entries(categoryTotals).map(([k, v]) => [k, Math.round((v / baseCatTotal) * targetTotal)])
  );

  return {
    isDemo: true,
    extensionConnected: true,
    extensionPath: 'C:\\Program Files\\OpalTrack\\resources\\browser-extension',
    platform: 'win32',
    version: '1.5.0',
    dataFilePath: '%APPDATA%\\OpalTrack\\opaltrack-data.json',
    categories: CATEGORIES,
    categoryOverrides: { apps: {}, domains: {} },
    today: {
      dateKey: dateKeyOffset(0),
      totalSec,
      switches: 92,
      hourly,
      focusScore: 79,
      productiveSec: 17240,
      distractionSec: 6440,
      categoryTotals,
      apps: todayApps,
      domains: todayDomains
    },
    yesterday: {
      dateKey: dateKeyOffset(1),
      totalSec: 22800,
      switches: 89,
      focusScore: 75,
      productiveSec: 14100,
      distractionSec: 4800
    },
    week: {
      numDays: 7,
      totalSec: weekTotal,
      avgDailySec: Math.round(weekTotal / 7),
      totalSwitches: weekDays.reduce((a, d) => a + d.switches, 0),
      productiveSec: weekDays.reduce((a, d) => a + d.productiveSec, 0),
      distractionSec: weekDays.reduce((a, d) => a + d.distractionSec, 0),
      focusScore: 77,
      days: weekDays,
      hourly: hourly.map(v => v * 6),
      categoryTotals: scaleCats(weekTotal),
      apps: todayApps.map(a => ({ ...a, seconds: a.seconds * 5, sessions: a.sessions * 6 })),
      domains: todayDomains.map(d => ({ ...d, seconds: d.seconds * 5, sessions: d.sessions * 6 }))
    },
    month: {
      numDays: 30,
      totalSec: monthTotal,
      avgDailySec: Math.round(monthTotal / 30),
      totalSwitches: monthDays.reduce((a, d) => a + d.switches, 0),
      productiveSec: monthDays.reduce((a, d) => a + d.productiveSec, 0),
      distractionSec: monthDays.reduce((a, d) => a + d.distractionSec, 0),
      focusScore: 76,
      days: monthDays,
      hourly: hourly.map(v => v * 22),
      categoryTotals: scaleCats(monthTotal),
      apps: todayApps.map(a => ({ ...a, seconds: a.seconds * 22, sessions: a.sessions * 24 })),
      domains: todayDomains.map(d => ({ ...d, seconds: d.seconds * 22, sessions: d.sessions * 24 }))
    },
    allTime: {
      numDays: 90,
      activeDays: 90,
      startKey: dateKeyOffset(89),
      endKey: dateKeyOffset(0),
      totalSec: Math.round(monthTotal * 3.1),
      avgDailySec: Math.round((monthTotal * 3.1) / 90),
      totalSwitches: monthDays.reduce((a, d) => a + d.switches, 0) * 3,
      productiveSec: Math.round(monthTotal * 3.1 * 0.61),
      distractionSec: Math.round(monthTotal * 3.1 * 0.23),
      focusScore: 77,
      days: monthDays,
      hourly: hourly.map(v => v * 68),
      categoryTotals: scaleCats(Math.round(monthTotal * 3.1)),
      apps: todayApps.map(a => ({ ...a, seconds: a.seconds * 68, sessions: a.sessions * 72 })),
      domains: todayDomains.map(d => ({ ...d, seconds: d.seconds * 68, sessions: d.sessions * 72 }))
    },
    availableDates: monthDays.map(d => d.dateKey).reverse(),
    allDaysMap: Object.fromEntries(monthDays.map(d => [d.dateKey, {
      dateKey: d.dateKey,
      totalSec: d.totalSec,
      switches: d.switches,
      hourly: hourly.map(v => Math.round(v * (d.totalSec / totalSec))),
      focusScore: d.focusScore,
      productiveSec: d.productiveSec,
      distractionSec: d.distractionSec,
      categoryTotals: scaleCats(d.totalSec),
      apps: todayApps.map(a => ({ ...a, seconds: Math.round(a.seconds * (d.totalSec / totalSec)) })),
      domains: todayDomains.map(x => ({ ...x, seconds: Math.round(x.seconds * (d.totalSec / totalSec)) }))
    }])),
    settings: {
      autostart: true,
      startMinimized: true,
      closeToTray: true,
      idleThresholdSec: 300,
      dailyGoalSec: 6 * 3600,
      ignoreIncognito: true,
      trackingPaused: false,
      trackBrowserTitles: true,
      accent: 'opal',
      glassIntensity: 'high',
      notificationsEnabled: true,
      limitWarningPercent: 80,
      excludedApps: ['lockapp', 'screensaver', 'dwm', 'opaltrack'],
      excludedDomains: []
    },
    limits: [
      { id: 'lim-youtube', targetType: 'domain', target: 'youtube.com', label: 'YouTube', dailyLimitSec: 45 * 60, enabled: true },
      { id: 'lim-instagram', targetType: 'domain', target: 'instagram.com', label: 'Instagram', dailyLimitSec: 30 * 60, enabled: true },
      { id: 'lim-social-cat', targetType: 'category', target: 'social', label: 'Social Media', dailyLimitSec: 60 * 60, enabled: true },
      { id: 'lim-steam', targetType: 'app', target: 'steam', label: 'Steam', dailyLimitSec: 90 * 60, enabled: true }
    ],
    focusSessions: [
      { id: 'fs-1', label: 'Deep Work: UI-Design', durationSec: 2700, completedAt: new Date(Date.now() - 86400000).toISOString(), completed: true },
      { id: 'fs-2', label: 'Coding Sprint', durationSec: 1500, completedAt: new Date(Date.now() - 10800000).toISOString(), completed: true }
    ]
  };
}
