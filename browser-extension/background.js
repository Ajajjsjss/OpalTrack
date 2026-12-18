/**
 * OpalTrack Browser Bridge — Service Worker (MV3)
 * Sends strictly local active domain events to http://127.0.0.1:47321/api/browser-event.
 */

const ENDPOINT = 'http://127.0.0.1:47321/api/browser-event';

function detectBrowser() {
  const ua = navigator.userAgent || '';
  if (ua.includes('Edg/')) return 'edge';
  if (ua.includes('OPR/')) return 'opera';
  if (ua.includes('Brave')) return 'brave';
  if (ua.includes('Vivaldi')) return 'vivaldi';
  return 'chrome';
}

function extractDomain(url) {
  try {
    const u = new URL(url);
    if (!['http:', 'https:'].includes(u.protocol)) return null;
    return u.hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return null;
  }
}

async function reportActiveTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (!tab) return;

    const domain = tab.incognito ? '__PRIVATE__' : extractDomain(tab.url || '');
    await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        domain: domain || '',
        url: tab.incognito ? '' : (domain ? `https://${domain}` : ''),
        title: tab.incognito ? 'Privates Fenster' : (tab.title || '').slice(0, 120),
        incognito: Boolean(tab.incognito),
        browser: detectBrowser()
      })
    });
  } catch {
    // Desktop app may not be running yet; silently ignore
  }
}

chrome.tabs.onActivated.addListener(() => reportActiveTab());
chrome.tabs.onUpdated.addListener((_tabId, changeInfo, tab) => {
  if (tab.active && (changeInfo.url || changeInfo.title || changeInfo.status === 'complete')) {
    reportActiveTab();
  }
});
chrome.windows.onFocusChanged.addListener(() => reportActiveTab());

chrome.alarms.create('opaltrack-heartbeat', { periodInMinutes: 0.1 }); // ~6s heartbeat
chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === 'opaltrack-heartbeat') reportActiveTab();
});

reportActiveTab();
