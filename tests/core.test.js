const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const {
  normalizeProcessName,
  getFriendlyAppName,
  isBrowserProcess,
  normalizeDomain,
  extractDomainFromTitle,
  categorizeApp,
  categorizeDomain,
  calculateFocusScore
} = require('../src/main/categories');
const { UsageStore, getDateKey } = require('../src/main/store');
const { LimitsMonitor } = require('../src/main/limits');
const { SyncServer } = require('../src/main/sync-server');
const { isNewerVersion, parseVersion } = require('../src/main/updater');

test('categories: process normalization & friendly names', () => {
  assert.equal(normalizeProcessName('Code.EXE'), 'code');
  assert.equal(getFriendlyAppName('code.exe'), 'Visual Studio Code');
  assert.equal(getFriendlyAppName('windowsterminal.exe'), 'Windows Terminal');
  assert.equal(isBrowserProcess('chrome.exe'), true);
  assert.equal(isBrowserProcess('msedge'), true);
  assert.equal(isBrowserProcess('discord'), false);
});

test('categories: domain normalization & title extraction', () => {
  assert.equal(normalizeDomain('https://www.YouTube.com/watch?v=123'), 'youtube.com');
  assert.equal(normalizeDomain('chrome://settings'), null);
  assert.equal(extractDomainFromTitle('TypeScript Docs - GitHub - Google Chrome'), 'github.com');
  assert.equal(extractDomainFromTitle('Lo-Fi Beats - YouTube - Microsoft Edge'), 'youtube.com');
  assert.equal(extractDomainFromTitle('Neuer Tab - Inkognito - Google Chrome'), '__PRIVATE__');
});

test('categories: auto-categorization & focus score', () => {
  assert.equal(categorizeApp('code'), 'development');
  assert.equal(categorizeApp('discord'), 'communication');
  assert.equal(categorizeApp('steam'), 'gaming');
  assert.equal(categorizeDomain('github.com'), 'development');
  assert.equal(categorizeDomain('instagram.com'), 'social');
  assert.equal(categorizeDomain('youtube.com'), 'entertainment');
  assert.ok(calculateFocusScore({ development: 3600 }) > calculateFocusScore({ social: 3600 }));
});

test('UsageStore: record ticks, summaries, atomic persistence & CSV export', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'opaltrack-test-'));
  const filePath = path.join(tmpDir, 'data.json');
  const store = new UsageStore(filePath);

  store.recordTick({ processName: 'Code.exe', windowTitle: 'main.js', seconds: 1200 });
  store.recordTick({ processName: 'chrome.exe', windowTitle: 'YouTube', domain: 'youtube.com', seconds: 600 });
  store.recordTick({ processName: 'chrome.exe', windowTitle: 'GitHub', domain: 'github.com', seconds: 300 });
  store.recordTick({ processName: 'opaltrack.exe', windowTitle: 'OpalTrack', seconds: 999 }); // excluded!
  store.saveNow();

  assert.equal(fs.existsSync(filePath), true);
  const reloaded = new UsageStore(filePath);
  const today = reloaded.getDaySummary(getDateKey());

  assert.equal(today.totalSec, 2100);
  assert.equal(today.apps.length, 2);
  assert.equal(today.domains.length, 2);
  assert.equal(today.apps[0].id, 'code');
  assert.equal(today.domains[0].domain, 'youtube.com');

  const csv = reloaded.exportCSV(getDateKey());
  assert.ok(csv.includes('Visual Studio Code'));
  assert.ok(csv.includes('youtube.com'));

  // Test limits monitor warning & reached alerts
  const alerts = [];
  const monitor = new LimitsMonitor(reloaded, a => alerts.push(a));
  reloaded.upsertLimit({ id: 'test-yt', targetType: 'domain', target: 'youtube.com', label: 'YouTube', dailyLimitSec: 600, enabled: true });
  monitor.evaluate(today, { category: 'entertainment', domain: 'youtube.com' });
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].type, 'limit-reached');

  // Second call should not duplicate notification
  monitor.evaluate(today, { category: 'entertainment', domain: 'youtube.com' });
  assert.equal(alerts.length, 1);

  // Focus session distraction alert
  monitor.setFocusActive(true);
  monitor.evaluate(today, { category: 'social', domain: 'instagram.com' });
  assert.equal(alerts.length, 2);
  assert.equal(alerts[1].type, 'focus-distraction');

  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('SyncServer: PIN auth protects /api/sync and returns live dashboard payload', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'opaltrack-sync-'));
  const store = new UsageStore(path.join(tmpDir, 'data.json'));
  store.recordTick({ processName: 'Code.exe', windowTitle: 'app.js', seconds: 300 });
  const server = new SyncServer({
    store,
    getLiveState: () => ({ processName: 'Code', domain: null, isIdle: false }),
    port: 0 // ephemeral port
  });
  server.start();
  await new Promise(resolve => server.server.once('listening', resolve));
  const port = server.server.address().port;
  const info = server.getInfo();
  assert.equal(info.pin.length, 6);

  // Ping works without PIN
  const pingRes = await fetch(`http://127.0.0.1:${port}/api/ping`);
  assert.equal(pingRes.status, 200);
  const pingJson = await pingRes.json();
  assert.equal(pingJson.app, 'OpalTrack');

  // Sync without PIN is rejected (401)
  const unauthRes = await fetch(`http://127.0.0.1:${port}/api/sync`);
  assert.equal(unauthRes.status, 401);

  // Sync with valid PIN returns full data + liveActivity
  const authRes = await fetch(`http://127.0.0.1:${port}/api/sync`, {
    headers: { 'X-Opal-Pin': info.pin }
  });
  assert.equal(authRes.status, 200);
  const data = await authRes.json();
  assert.equal(data.ok, true);
  assert.equal(data.today.totalSec, 300);
  assert.equal(data.liveActivity.processName, 'Code');

  server.stop();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('UsageStore & SyncServer: arbitrary date lookup and >30 day custom ranges', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'opaltrack-history-'));
  const store = new UsageStore(path.join(tmpDir, 'data.json'));

  const oldDate = new Date();
  oldDate.setDate(oldDate.getDate() - 120); // 120 days ago (> 30 days!)
  const oldKey = getDateKey(oldDate);
  const todayKey = getDateKey();

  store.recordTick({ processName: 'Code.exe', windowTitle: 'old.js', seconds: 3600, timestamp: oldDate });
  store.recordTick({ processName: 'discord.exe', windowTitle: 'Chat', seconds: 900, timestamp: new Date() });

  const dates = store.getAvailableDates();
  assert.ok(dates.includes(oldKey));
  assert.ok(dates.includes(todayKey));

  const allTime = store.getAllTimeSummary();
  assert.equal(allTime.totalSec, 4500);
  assert.ok(allTime.numDays >= 120);

  const range = store.getCustomRangeSummary(oldKey, todayKey);
  assert.equal(range.totalSec, 4500);
  assert.equal(range.activeDays, 2);

  const server = new SyncServer({ store, port: 0 });
  server.start();
  await new Promise(resolve => server.server.once('listening', resolve));
  const port = server.server.address().port;
  const pin = server.getInfo().pin;

  const dayRes = await fetch(`http://127.0.0.1:${port}/api/day?date=${oldKey}`, { headers: { 'X-Opal-Pin': pin } });
  assert.equal(dayRes.status, 200);
  const dayJson = await dayRes.json();
  assert.equal(dayJson.day.totalSec, 3600);

  const rangeRes = await fetch(`http://127.0.0.1:${port}/api/range?start=${oldKey}&end=${todayKey}`, { headers: { 'X-Opal-Pin': pin } });
  assert.equal(rangeRes.status, 200);
  const rangeJson = await rangeRes.json();
  assert.equal(rangeJson.range.totalSec, 4500);

  server.stop();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('updater: version parsing and comparison', () => {
  assert.deepEqual(parseVersion('v1.4.0'), [1, 4, 0]);
  assert.equal(isNewerVersion('v1.4.0', '1.1.0'), true);
  assert.equal(isNewerVersion('1.4.1', '1.4.0'), true);
  assert.equal(isNewerVersion('1.4.0', '1.4.0'), false);
  assert.equal(isNewerVersion('1.0.9', '1.1.0'), false);
  assert.equal(isNewerVersion('2.0.0', '1.9.9'), true);
});
