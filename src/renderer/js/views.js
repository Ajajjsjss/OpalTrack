/**
 * OpalTrack — Complete View Renderers (German UI)
 * 6 polished Opal Dark Liquid Glass views:
 * Übersicht, Apps, Webseiten, Fokus & Limits, Berichte, Einstellungen.
 */

import { icon } from './icons.js';
import {
  formatDuration,
  renderScoreRing,
  renderHourlyBarChart,
  renderTrendBarChart,
  renderCategoryDonut,
  renderFocusTimerRing,
  renderHeatmap
} from './charts.js';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getInitials(label) {
  const clean = String(label || '?').replace(/\.(com|de|org|net|io|ai|tv)$/i, '').trim();
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

function formatMMSS(totalSec) {
  const s = Math.max(0, Math.floor(totalSec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function getLimitUsageSec(limit, today) {
  if (!today) return 0;
  if (limit.targetType === 'app') return today.apps.find(a => a.id === limit.target)?.seconds || 0;
  if (limit.targetType === 'domain') return today.domains.find(d => d.domain === limit.target)?.seconds || 0;
  if (limit.targetType === 'category') return today.categoryTotals?.[limit.target] || 0;
  return 0;
}

function renderUsageRow(item, type, totalSec, categories, showControls = false) {
  const cat = categories[item.category] || { label: 'Sonstiges', color: '#a1a1aa', bg: 'rgba(161,161,170,0.14)' };
  const label = type === 'app' ? item.name : item.domain;
  const key = type === 'app' ? item.id : item.domain;
  const pct = totalSec > 0 ? Math.max(1, Math.round((item.seconds / totalSec) * 100)) : 0;
  const avgSec = item.sessions > 0 ? Math.round(item.seconds / item.sessions) : item.seconds;

  const categoryOptions = Object.values(categories)
    .map(c => `<option value="${c.id}" ${c.id === item.category ? 'selected' : ''}>${escapeHtml(c.label)}</option>`)
    .join('');

  return `
    <div class="usage-row">
      <div class="usage-avatar" style="background: ${cat.bg}; color: ${cat.color};">
        ${escapeHtml(getInitials(label))}
      </div>
      <div class="usage-info">
        <div class="usage-name-row">
          <span class="usage-name">${escapeHtml(label)}</span>
          <span class="badge" style="color: ${cat.color}; background: ${cat.bg}; border-color: ${cat.color}33;">
            <span class="badge__dot" style="background: ${cat.color};"></span>${escapeHtml(cat.label)}
          </span>
        </div>
        <div class="progress progress--thin" style="margin-bottom: 4px;">
          <div class="progress__fill" style="width: ${pct}%; background: linear-gradient(90deg, ${cat.color}, var(--accent));"></div>
        </div>
        <div class="usage-sub">
          ${item.sessions} Sitzung${item.sessions === 1 ? '' : 'en'} • Ø ${formatDuration(avgSec, true)}${item.lastTitle ? ` • ${escapeHtml(item.lastTitle)}` : ''}
        </div>
      </div>
      <div class="usage-right">
        ${showControls ? `
          <select class="select select--inline" data-cat-change="${type}" data-cat-key="${escapeHtml(key)}" title="Kategorie ändern">
            ${categoryOptions}
          </select>
          <button class="btn btn--sm btn--ghost" data-quick-limit-type="${type === 'app' ? 'app' : 'domain'}" data-quick-limit-target="${escapeHtml(key)}" data-quick-limit-label="${escapeHtml(label)}" title="Tageslimit setzen">
            ${icon('plus', 13)} Limit
          </button>
        ` : ''}
        <div>
          <div class="usage-time">${formatDuration(item.seconds, true)}</div>
          <div class="usage-pct">${pct}%</div>
        </div>
      </div>
    </div>
  `;
}

/* =========================================================================
   1. ÜBERSICHT (DASHBOARD)
   ========================================================================= */
export function renderDashboardView(state) {
  const { dashboard, selectedDate, selectedDateDay } = state;
  const { yesterday, settings, categories, limits } = dashboard;
  const isToday = !selectedDate || selectedDate === dashboard.today.dateKey;
  const today = isToday ? dashboard.today : (selectedDateDay || dashboard.today);
  const activeKey = today.dateKey || dashboard.today.dateKey;
  const goalSec = settings.dailyGoalSec || 6 * 3600;
  const goalPct = Math.min(100, Math.round((today.totalSec / goalSec) * 100));

  const ySec = yesterday?.totalSec || 0;
  let deltaHtml = `<span class="delta-pill delta-pill--neutral">${isToday ? 'Neu' : 'Archiv'}</span>`;
  if (isToday && ySec > 0) {
    const diffPct = Math.round(((today.totalSec - ySec) / ySec) * 100);
    const cls = diffPct <= 0 ? 'delta-pill--good' : 'delta-pill--bad';
    deltaHtml = `<span class="delta-pill ${cls}">${diffPct > 0 ? '+' : ''}${diffPct}%</span>`;
  }

  const prodPct = today.totalSec > 0 ? Math.round((today.productiveSec / today.totalSec) * 100) : 0;
  const dateObj = new Date(activeKey + 'T12:00:00');
  const dateLabel = dateObj.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const limitPreviewHtml = limits.filter(l => l.enabled).slice(0, 3).map(lim => {
    const used = getLimitUsageSec(lim, today);
    const pct = Math.min(100, Math.round((used / lim.dailyLimitSec) * 100));
    const fillCls = pct >= 100 ? 'progress__fill--danger' : pct >= 80 ? 'progress__fill--warn' : 'progress__fill--ok';
    return `
      <div class="limit-card-item">
        <div class="limit-item-top">
          <span class="limit-item-name">${escapeHtml(lim.label)}</span>
          <span class="limit-item-time">${formatDuration(used, true)} / ${formatDuration(lim.dailyLimitSec, true)}</span>
        </div>
        <div class="progress progress--thin">
          <div class="progress__fill ${fillCls}" style="width: ${pct}%;"></div>
        </div>
      </div>
    `;
  }).join('') || `<div class="empty-state">Noch keine Tageslimits aktiv.</div>`;

  return `
    ${dashboard.isDemo ? `
      <div class="status-banner">
        ${icon('sparkle', 16)}
        <div><strong>Browser-Vorschau aktiv:</strong> Du siehst Beispiel-Nutzungsdaten im echten OpalTrack-Design. Auf Windows misst die Desktop-App automatisch alle deine Apps &amp; Webseiten live.</div>
      </div>
    ` : ''}

    <div class="page-header">
      <div>
        <div class="page-header__eyebrow">${escapeHtml(dateLabel)}</div>
        <h1 class="page-header__title">${isToday ? 'Deine Bildschirmzeit' : 'Bildschirmzeit (Verlauf)'}</h1>
        <p class="page-header__subtitle">Klarer Überblick über Apps, Webseiten und deinen Fokus ${isToday ? 'heute' : 'an diesem Tag'}.</p>
      </div>
      <div class="page-header__actions" style="flex-wrap:wrap;">
        <div class="date-bar">
          <button class="btn btn--sm btn--ghost" data-date-step="-1" title="Vorheriger Tag" type="button">◀</button>
          <input class="date-input" id="dashboardDateInput" type="date" value="${escapeHtml(activeKey)}" max="${escapeHtml(dashboard.today.dateKey)}" />
          <button class="btn btn--sm btn--ghost" data-date-step="1" title="Nächster Tag" type="button" ${isToday ? 'disabled style="opacity:0.35;cursor:default;"' : ''}>▶</button>
          ${!isToday ? `<button class="btn btn--sm btn--ghost" data-date-today="true" type="button">Heute</button>` : ''}
        </div>
        <button class="btn" data-action="export-csv">${icon('download', 15)} CSV-Export</button>
        <button class="btn btn--primary" data-nav="focus">${icon('flame', 15)} Fokus starten</button>
      </div>
    </div>

    <div class="bento-hero">
      <div class="glass-card glass-card--hero hero-main">
        <div class="hero-left">
          <div class="hero-eyebrow">
            <span class="hero-eyebrow-dot" style="${isToday && !settings.trackingPaused ? '' : 'background:var(--text-muted);box-shadow:none;'}"></span>
            <span>${isToday ? (settings.trackingPaused ? 'Tracking pausiert' : 'Bildschirmzeit heute') : `Verlauf · ${escapeHtml(activeKey)}`}</span>
          </div>
          <div class="hero-big-time">${formatDuration(today.totalSec, true)}</div>
          <div class="hero-sub-row">
            ${deltaHtml}
            <span>${isToday ? 'vs. gestern' : 'Archivierter Tag'}</span>
            <span>•</span>
            <span>Ziel: ${formatDuration(goalSec, true)} (${goalPct}%)</span>
          </div>

          <div class="split-bar-wrap">
            ${(() => {
              const commSec = today.categoryTotals?.communication || 0;
              const sum = Math.max(1, (today.productiveSec || 0) + commSec + (today.distractionSec || 0));
              const pPct = Math.round(((today.productiveSec || 0) / sum) * 100);
              const cPct = Math.round((commSec / sum) * 100);
              const dPct = Math.max(0, 100 - pPct - cPct);
              return `
                <div class="split-bar" title="Produktiv ${pPct}% • Chat ${cPct}% • Ablenkung ${dPct}%">
                  <div class="split-seg split-seg--prod" style="width:${Math.max(today.productiveSec ? 2 : 0, pPct)}%"></div>
                  <div class="split-seg split-seg--comm" style="width:${Math.max(commSec ? 2 : 0, cPct)}%"></div>
                  <div class="split-seg split-seg--dist" style="width:${Math.max(today.distractionSec ? 2 : 0, dPct)}%"></div>
                </div>
                <div class="split-legend">
                  <span class="split-legend-item"><span class="split-dot" style="background:#8b5cf6"></span>Produktiv ${pPct}%</span>
                  <span class="split-legend-item"><span class="split-dot" style="background:#34d399"></span>Chat ${cPct}%</span>
                  <span class="split-legend-item"><span class="split-dot" style="background:#fb7185"></span>Ablenkung ${dPct}%</span>
                </div>
              `;
            })()}
          </div>
        </div>

        <div class="hero-ring-box">
          ${renderScoreRing(today.focusScore, 132, 10)}
          <div class="hero-ring-inner">
            <div class="hero-ring-num">${today.focusScore}</div>
            <div class="hero-ring-lbl">Score</div>
          </div>
        </div>
      </div>

      <div class="hero-stats-grid">
        <div class="hero-stat-tile">
          <div class="kpi-top" style="margin-bottom:0">
            <span class="kpi-label">Produktive Zeit</span>
            <span class="kpi-icon" style="color:#38bdf8">${icon('zap', 14)}</span>
          </div>
          <div class="hero-stat-val">${formatDuration(today.productiveSec, true)}</div>
          <div class="hero-stat-sub">${prodPct}% der Gesamtzeit</div>
        </div>

        <div class="hero-stat-tile">
          <div class="kpi-top" style="margin-bottom:0">
            <span class="kpi-label">Ablenkung</span>
            <span class="kpi-icon" style="color:#fb7185">${icon('flame', 14)}</span>
          </div>
          <div class="hero-stat-val">${formatDuration(today.distractionSec, true)}</div>
          <div class="hero-stat-sub">${today.totalSec > 0 ? Math.round((today.distractionSec / today.totalSec) * 100) : 0}% Social &amp; Medien</div>
        </div>

        <div class="hero-stat-tile">
          <div class="kpi-top" style="margin-bottom:0">
            <span class="kpi-label">App-Wechsel</span>
            <span class="kpi-icon" style="color:#fbbf24">${icon('repeat', 14)}</span>
          </div>
          <div class="hero-stat-val">${today.switches}</div>
          <div class="hero-stat-sub">Ø ${Math.max(1, Math.round(today.totalSec / Math.max(1, today.switches) / 60))} Min. / Wechsel</div>
        </div>

        <div class="hero-stat-tile">
          <div class="kpi-top" style="margin-bottom:0">
            <span class="kpi-label">Tagesziel</span>
            <span class="kpi-icon" style="color:${goalPct >= 100 ? '#fb7185' : '#34d399'}">${icon('target', 14)}</span>
          </div>
          <div class="hero-stat-val">${goalPct}%</div>
          <div class="progress progress--thin" style="margin-top:6px;">
            <div class="progress__fill ${goalPct >= 100 ? 'progress__fill--danger' : goalPct >= 80 ? 'progress__fill--warn' : ''}" style="width: ${goalPct}%;"></div>
          </div>
        </div>
      </div>
    </div>

    <div class="grid-main-side">
      <div class="glass-card">
        <div class="card-head">
          <div>
            <h2 class="card-title">Aktivität nach Uhrzeit</h2>
            <p class="card-sub">Nutzung ${isToday ? 'heute' : 'an diesem Tag'} pro Stunde (Hover für Details)</p>
          </div>
          ${(() => {
            const hArr = today.hourly || [];
            let peakH = -1, peakV = 0;
            for (let i = 0; i < hArr.length; i++) {
              if ((hArr[i] || 0) > peakV) { peakV = hArr[i]; peakH = i; }
            }
            return peakV > 0 ? `<span class="peak-badge">Peak: ${String(peakH).padStart(2, '0')}:00 (${formatDuration(peakV, true)})</span>` : '';
          })()}
        </div>
        ${renderHourlyBarChart(today.hourly)}
      </div>

      <div class="glass-card">
        <div class="card-head">
          <div>
            <h2 class="card-title">Tageslimits</h2>
            <p class="card-sub">Aktueller Verbrauch heute</p>
          </div>
          <button class="btn btn--sm btn--ghost" data-nav="focus">Verwalten</button>
        </div>
        <div style="display:flex; flex-direction:column; gap:10px;">
          ${limitPreviewHtml}
        </div>
      </div>
    </div>

    <div class="grid-2">
      <div class="glass-card">
        <div class="card-head">
          <div>
            <h2 class="card-title">Top Apps heute</h2>
            <p class="card-sub">Meistgenutzte Programme</p>
          </div>
          <button class="btn btn--sm btn--ghost" data-nav="apps">Alle anzeigen</button>
        </div>
        <div class="usage-list">
          ${today.apps.length
            ? today.apps.slice(0, 5).map(a => renderUsageRow(a, 'app', today.totalSec, categories, false)).join('')
            : `<div class="empty-state">Noch keine Apps erfasst.</div>`}
        </div>
      </div>

      <div class="glass-card">
        <div class="card-head">
          <div>
            <h2 class="card-title">Top Webseiten heute</h2>
            <p class="card-sub">${dashboard.extensionConnected ? 'Exakte Domains via Browser-Bridge' : 'Erkannt aus Browser-Fenstertiteln'}</p>
          </div>
          <button class="btn btn--sm btn--ghost" data-nav="websites">Alle anzeigen</button>
        </div>
        <div class="usage-list">
          ${today.domains.length
            ? today.domains.slice(0, 5).map(d => renderUsageRow(d, 'domain', today.domains.reduce((s, x) => s + x.seconds, 0), categories, false)).join('')
            : `<div class="empty-state">Noch keine Webseiten erfasst.</div>`}
        </div>
      </div>
    </div>
  `;
}

/* =========================================================================
   2. APPS
   ========================================================================= */
export function renderAppsView(state) {
  const { dashboard, appsFilter, appsQuery, appsRange, appsDate, appsDateDay, customStart, customEnd, customRangeData } = state;
  const maxKey = dashboard.today.dateKey;
  const isAppsToday = !appsDate || appsDate === maxKey;
  const activeAppsKey = isAppsToday ? maxKey : appsDate;
  const source = appsRange === 'week' ? dashboard.week
    : appsRange === 'month' ? dashboard.month
    : appsRange === 'all' ? (dashboard.allTime || dashboard.month)
    : appsRange === 'custom' ? (customRangeData || dashboard.month)
    : (isAppsToday ? dashboard.today : (appsDateDay || dashboard.today));
  const cats = dashboard.categories;
  const q = (appsQuery || '').trim().toLowerCase();

  const filtered = (source.apps || []).filter(app => {
    const matchCat = appsFilter === 'all' || app.category === appsFilter;
    const matchQ = !q || app.name.toLowerCase().includes(q) || app.id.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const totalSec = source.apps.reduce((s, a) => s + a.seconds, 0);
  const appsDateLabel = new Date(activeAppsKey + 'T12:00:00').toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });

  return `
    <div class="page-header">
      <div>
        <div class="page-header__eyebrow">${appsRange === 'today' && !isAppsToday ? escapeHtml(appsDateLabel) : 'Anwendungen'}</div>
        <h1 class="page-header__title">App-Nutzung</h1>
        <p class="page-header__subtitle">${filtered.length} ${filtered.length === 1 ? 'Programm' : 'Programme'} • Gesamt ${formatDuration(totalSec)}</p>
      </div>
      <div class="page-header__actions" style="flex-wrap:wrap;">
        ${appsRange === 'today' ? `
          <div class="date-bar">
            <button class="btn btn--sm btn--ghost" data-apps-date-step="-1" title="Vorheriger Tag" type="button">◀</button>
            <input class="date-input" id="appsDateInput" type="date" value="${escapeHtml(activeAppsKey)}" max="${escapeHtml(maxKey)}" />
            <button class="btn btn--sm btn--ghost" data-apps-date-step="1" title="Nächster Tag" type="button" ${isAppsToday ? 'disabled style="opacity:0.35;cursor:default;"' : ''}>▶</button>
            ${!isAppsToday ? `<button class="btn btn--sm btn--ghost" data-apps-date-today="true" type="button">Heute</button>` : ''}
          </div>
        ` : ''}
        <div class="segmented">
          <button class="segmented__btn ${appsRange === 'today' ? 'is-active' : ''}" data-apps-range="today">Tag</button>
          <button class="segmented__btn ${appsRange === 'week' ? 'is-active' : ''}" data-apps-range="week">7 Tage</button>
          <button class="segmented__btn ${appsRange === 'month' ? 'is-active' : ''}" data-apps-range="month">30 Tage</button>
          <button class="segmented__btn ${appsRange === 'all' ? 'is-active' : ''}" data-apps-range="all">Gesamt</button>
          <button class="segmented__btn ${appsRange === 'custom' ? 'is-active' : ''}" data-apps-range="custom">Zeitraum</button>
        </div>
      </div>
    </div>

    ${appsRange === 'custom' ? `
      <div class="range-bar">
        <span>Von</span>
        <input class="date-input" id="rangeStartInput" type="date" value="${escapeHtml(customStart)}" max="${escapeHtml(dashboard.today.dateKey)}" />
        <span>Bis</span>
        <input class="date-input" id="rangeEndInput" type="date" value="${escapeHtml(customEnd)}" max="${escapeHtml(dashboard.today.dateKey)}" />
        <button class="btn btn--sm btn--primary" id="applyRangeBtn" type="button">Anwenden</button>
      </div>
    ` : ''}

    <div class="glass-card" style="margin-bottom: 16px;">
      <div class="toolbar">
        <div class="search-box">
          ${icon('search', 15)}
          <input class="input input--search" id="appsSearchInput" type="text" placeholder="App suchen..." value="${escapeHtml(appsQuery)}" />
        </div>
      </div>
      <div class="chip-row">
        <button class="chip ${appsFilter === 'all' ? 'is-active' : ''}" data-apps-cat="all">Alle</button>
        ${Object.values(cats).map(c => `
          <button class="chip ${appsFilter === c.id ? 'is-active' : ''}" data-apps-cat="${c.id}">
            <span class="badge__dot" style="background: ${c.color};"></span>${escapeHtml(c.label)}
          </button>
        `).join('')}
      </div>
    </div>

    <div class="glass-card">
      <div class="usage-list">
        ${filtered.length
          ? filtered.map(a => renderUsageRow(a, 'app', totalSec, cats, true)).join('')
          : `<div class="empty-state">Keine Apps passend zu deinem Filter gefunden.</div>`}
      </div>
    </div>
  `;
}

/* =========================================================================
   3. WEBSEITEN
   ========================================================================= */
export function renderWebsitesView(state) {
  const { dashboard, sitesFilter, sitesQuery, sitesRange, customStart, customEnd, customRangeData } = state;
  const source = sitesRange === 'week' ? dashboard.week
    : sitesRange === 'month' ? dashboard.month
    : sitesRange === 'all' ? (dashboard.allTime || dashboard.month)
    : sitesRange === 'custom' ? (customRangeData || dashboard.month)
    : dashboard.today;
  const cats = dashboard.categories;
  const q = (sitesQuery || '').trim().toLowerCase();

  const filtered = (source.domains || []).filter(dom => {
    const matchCat = sitesFilter === 'all' || dom.category === sitesFilter;
    const matchQ = !q || dom.domain.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const totalSec = source.domains.reduce((s, d) => s + d.seconds, 0);

  return `
    <div class="page-header">
      <div>
        <div class="page-header__eyebrow">Browser &amp; Domains</div>
        <h1 class="page-header__title">Webseiten-Nutzung</h1>
        <p class="page-header__subtitle">${filtered.length} Domains • Gesamt ${formatDuration(totalSec)}</p>
      </div>
      <div class="page-header__actions">
        <div class="segmented">
          <button class="segmented__btn ${sitesRange === 'today' ? 'is-active' : ''}" data-sites-range="today">Heute</button>
          <button class="segmented__btn ${sitesRange === 'week' ? 'is-active' : ''}" data-sites-range="week">7 Tage</button>
          <button class="segmented__btn ${sitesRange === 'month' ? 'is-active' : ''}" data-sites-range="month">30 Tage</button>
          <button class="segmented__btn ${sitesRange === 'all' ? 'is-active' : ''}" data-sites-range="all">Gesamt</button>
          <button class="segmented__btn ${sitesRange === 'custom' ? 'is-active' : ''}" data-sites-range="custom">Zeitraum</button>
        </div>
      </div>
    </div>

    ${sitesRange === 'custom' ? `
      <div class="range-bar">
        <span>Von</span>
        <input class="date-input" id="rangeStartInput" type="date" value="${escapeHtml(customStart)}" max="${escapeHtml(dashboard.today.dateKey)}" />
        <span>Bis</span>
        <input class="date-input" id="rangeEndInput" type="date" value="${escapeHtml(customEnd)}" max="${escapeHtml(dashboard.today.dateKey)}" />
        <button class="btn btn--sm btn--primary" id="applyRangeBtn" type="button">Anwenden</button>
      </div>
    ` : ''}

    <div class="status-banner ${dashboard.extensionConnected ? 'status-banner--ok' : ''}">
      ${icon('shield', 16)}
      <div>
        ${dashboard.extensionConnected
          ? '<strong>OpalTrack Browser-Extension verbunden:</strong> Alle besuchten Domains werden exakt &amp; 100% lokal erfasst.'
          : '<strong>Titel-Erkennung aktiv:</strong> Für exakte URLs in Chrome/Edge/Brave installiere die mitgelieferte Extension unter <em>Einstellungen</em>.'}
      </div>
    </div>

    <div class="glass-card" style="margin-bottom: 16px;">
      <div class="toolbar">
        <div class="search-box">
          ${icon('search', 15)}
          <input class="input input--search" id="sitesSearchInput" type="text" placeholder="Domain suchen (z. B. youtube.com)..." value="${escapeHtml(sitesQuery)}" />
        </div>
      </div>
      <div class="chip-row">
        <button class="chip ${sitesFilter === 'all' ? 'is-active' : ''}" data-sites-cat="all">Alle</button>
        ${Object.values(cats).filter(c => c.id !== 'browser' || source.domains.some(d => d.category === 'browser')).map(c => `
          <button class="chip ${sitesFilter === c.id ? 'is-active' : ''}" data-sites-cat="${c.id}">
            <span class="badge__dot" style="background: ${c.color};"></span>${escapeHtml(c.label)}
          </button>
        `).join('')}
      </div>
    </div>

    <div class="glass-card">
      <div class="usage-list">
        ${filtered.length
          ? filtered.map(d => renderUsageRow(d, 'domain', totalSec, cats, true)).join('')
          : `<div class="empty-state">Keine Webseiten passend zu deinem Filter gefunden.</div>`}
      </div>
    </div>
  `;
}

/* =========================================================================
   4. FOKUS & LIMITS
   ========================================================================= */
export function renderFocusView(state) {
  const { dashboard, focus } = state;
  const { today, limits, focusSessions } = dashboard;
  const progress = focus.totalSec > 0 ? (focus.totalSec - focus.remainingSec) / focus.totalSec : 0;

  const presets = [15, 25, 45, 60, 90];

  const limitsHtml = limits.length
    ? limits.map(lim => {
        const used = getLimitUsageSec(lim, today);
        const pct = Math.min(100, Math.round((used / lim.dailyLimitSec) * 100));
        const fillCls = !lim.enabled ? '' : pct >= 100 ? 'progress__fill--danger' : pct >= 80 ? 'progress__fill--warn' : 'progress__fill--ok';
        const typeLabel = lim.targetType === 'app' ? 'App' : lim.targetType === 'domain' ? 'Webseite' : 'Kategorie';
        return `
          <div class="limit-card-item" style="${lim.enabled ? '' : 'opacity: 0.52;'}">
            <div class="limit-item-top">
              <div>
                <div class="limit-item-name">${escapeHtml(lim.label)} <span class="badge" style="margin-left:6px;">${typeLabel}</span></div>
                <div class="limit-item-time" style="margin-top:2px;">${formatDuration(used, true)} von ${formatDuration(lim.dailyLimitSec, true)} (${pct}%)</div>
              </div>
              <div style="display:flex; align-items:center; gap:8px;">
                <button class="switch" role="switch" aria-checked="${lim.enabled ? 'true' : 'false'}" data-toggle-limit="${escapeHtml(lim.id)}" title="Limit aktivieren/deaktivieren">
                  <span class="switch__thumb"></span>
                </button>
                <button class="btn btn--sm btn--ghost" data-delete-limit="${escapeHtml(lim.id)}" title="Löschen" style="color: var(--danger);">
                  ${icon('trash', 14)}
                </button>
              </div>
            </div>
            <div class="progress progress--thin">
              <div class="progress__fill ${fillCls}" style="width: ${pct}%;"></div>
            </div>
          </div>
        `;
      }).join('')
    : `<div class="empty-state">Noch keine Limits erstellt. Klicke oben auf „Neues Limit“.</div>`;

  const historyHtml = (focusSessions || []).slice().reverse().slice(0, 5).map(s => {
    const dt = new Date(s.completedAt).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    return `
      <div style="display:flex; align-items:center; justify-content:space-between; padding:9px 12px; border-radius:10px; background:rgba(255,255,255,0.03); font-size:12.5px;">
        <div style="display:flex; align-items:center; gap:8px;">
          <span style="color:var(--ok);">${icon('check', 14)}</span>
          <span style="font-weight:500;">${escapeHtml(s.label)}</span>
        </div>
        <div class="tnum" style="color:var(--text-muted);">${Math.round(s.durationSec / 60)} Min. • ${dt}</div>
      </div>
    `;
  }).join('') || `<div class="empty-state" style="padding: 18px;">Starte deine erste Deep-Focus-Sitzung!</div>`;

  return `
    <div class="page-header">
      <div>
        <div class="page-header__eyebrow">Opal Deep Focus</div>
        <h1 class="page-header__title">Fokus &amp; Tageslimits</h1>
        <p class="page-header__subtitle">Arbeite ungestört im Flow und begrenze ablenkende Apps automatisch.</p>
      </div>
      <div class="page-header__actions">
        <button class="btn btn--primary" data-open-limit-modal="true">${icon('plus', 15)} Neues Limit</button>
      </div>
    </div>

    <div class="grid-main-side">
      <div class="glass-card glass-card--hero">
        <div class="card-head">
          <div>
            <h2 class="card-title">Fokus-Timer</h2>
            <p class="card-sub">Warnt dich sanft bei Social Media, Gaming &amp; Streaming</p>
          </div>
          <span class="badge" style="color:${focus.running ? '#34d399' : 'var(--text-secondary)'};">
            <span class="badge__dot" style="background:${focus.running ? '#34d399' : '#71717a'};"></span>
            ${focus.running ? 'Aktiv' : 'Bereit'}
          </span>
        </div>

        <div class="focus-stage">
          <div class="focus-ring-wrap">
            ${renderFocusTimerRing(progress)}
            <div class="focus-ring-center">
              <div class="focus-timer-digits" id="focusTimerDigits">${formatMMSS(focus.remainingSec)}</div>
              <div class="focus-timer-label">${escapeHtml(focus.label)}</div>
            </div>
          </div>

          <div class="focus-presets">
            ${presets.map(min => `
              <button class="chip ${Math.round(focus.totalSec / 60) === min && !focus.running ? 'is-active' : ''}" data-focus-preset="${min}">
                ${min} Min.
              </button>
            `).join('')}
          </div>

          <div style="width: 100%; max-width: 280px; margin-bottom: 16px;">
            <input class="input" id="focusLabelInput" type="text" placeholder="Woran arbeitest du?" value="${escapeHtml(focus.label)}" style="text-align:center;" />
          </div>

          <div class="focus-controls">
            <button class="btn btn--primary btn--lg" id="focusToggleBtn">
              ${focus.running ? icon('pause', 16) + ' Pausieren' : icon('play', 16) + ' Fokus starten'}
            </button>
            <button class="btn btn--lg" id="focusResetBtn" title="Zurücksetzen">
              ${icon('reset', 16)}
            </button>
          </div>
        </div>
      </div>

      <div style="display:flex; flex-direction:column; gap:16px;">
        <div class="glass-card">
          <div class="card-head">
            <div>
              <h2 class="card-title">Aktive Tageslimits</h2>
              <p class="card-sub">Benachrichtigung ab ${dashboard.settings.limitWarningPercent || 80}% &amp; bei 100%</p>
            </div>
          </div>
          <div style="display:flex; flex-direction:column; gap:10px;">
            ${limitsHtml}
          </div>
        </div>

        <div class="glass-card">
          <div class="card-head" style="margin-bottom: 12px;">
            <h2 class="card-title">Letzte Fokus-Sitzungen</h2>
          </div>
          <div style="display:flex; flex-direction:column; gap:7px;">
            ${historyHtml}
          </div>
        </div>
      </div>
    </div>
  `;
}

/* =========================================================================
   5. BERICHTE & STATISTIKEN
   ========================================================================= */
export function renderReportsView(state) {
  const { dashboard, reportsRange, customStart, customEnd, customRangeData } = state;
  const source = reportsRange === 'month' ? dashboard.month
    : reportsRange === 'all' ? (dashboard.allTime || dashboard.month)
    : reportsRange === 'custom' ? (customRangeData || dashboard.month)
    : dashboard.week;
  const prodPct = source.totalSec > 0 ? Math.round((source.productiveSec / source.totalSec) * 100) : 0;
  const distPct = source.totalSec > 0 ? Math.round((source.distractionSec / source.totalSec) * 100) : 0;
  const rangeLabel = reportsRange === 'month' ? 'Letzte 30 Tage'
    : reportsRange === 'all' ? `Gesamt (${source.numDays} Tage)`
    : reportsRange === 'custom' ? `${customStart} bis ${customEnd} (${source.numDays} Tage)`
    : 'Letzte 7 Tage';

  return `
    <div class="page-header">
      <div>
        <div class="page-header__eyebrow">Auswertung &amp; Trends</div>
        <h1 class="page-header__title">Nutzungsberichte</h1>
        <p class="page-header__subtitle">${escapeHtml(rangeLabel)} im Detail</p>
      </div>
      <div class="page-header__actions" style="flex-wrap:wrap;">
        <div class="segmented">
          <button class="segmented__btn ${reportsRange === 'week' ? 'is-active' : ''}" data-reports-range="week">7 Tage</button>
          <button class="segmented__btn ${reportsRange === 'month' ? 'is-active' : ''}" data-reports-range="month">30 Tage</button>
          <button class="segmented__btn ${reportsRange === 'all' ? 'is-active' : ''}" data-reports-range="all">Gesamt</button>
          <button class="segmented__btn ${reportsRange === 'custom' ? 'is-active' : ''}" data-reports-range="custom">Zeitraum</button>
        </div>
        <button class="btn" data-action="export-csv">${icon('download', 15)} CSV</button>
        <button class="btn" data-action="export-json">${icon('download', 15)} JSON</button>
      </div>
    </div>

    ${reportsRange === 'custom' ? `
      <div class="range-bar">
        <span>Von</span>
        <input class="date-input" id="rangeStartInput" type="date" value="${escapeHtml(customStart)}" max="${escapeHtml(dashboard.today.dateKey)}" />
        <span>Bis</span>
        <input class="date-input" id="rangeEndInput" type="date" value="${escapeHtml(customEnd)}" max="${escapeHtml(dashboard.today.dateKey)}" />
        <button class="btn btn--sm btn--primary" id="applyRangeBtn" type="button">Anwenden</button>
      </div>
    ` : ''}

    <div class="kpi-grid">
      <div class="glass-card kpi-card">
        <div class="kpi-label">Gesamtzeit</div>
        <div class="kpi-value" style="margin-top:8px;">${formatDuration(source.totalSec, true)}</div>
        <div class="kpi-meta"><span>in ${source.numDays} Tagen</span></div>
      </div>
      <div class="glass-card kpi-card">
        <div class="kpi-label">Tagesdurchschnitt</div>
        <div class="kpi-value" style="margin-top:8px;">${formatDuration(source.avgDailySec, true)}</div>
        <div class="kpi-meta"><span>pro aktivem Tag</span></div>
      </div>
      <div class="glass-card kpi-card">
        <div class="kpi-label">Produktivitäts-Anteil</div>
        <div class="kpi-value" style="margin-top:8px; color: var(--ok);">${prodPct}%</div>
        <div class="kpi-meta"><span>Ablenkung: ${distPct}%</span></div>
      </div>
      <div class="glass-card kpi-card">
        <div class="kpi-label">Ø Fokus-Score</div>
        <div class="kpi-value" style="margin-top:8px; color: var(--accent);">${source.focusScore}</div>
        <div class="kpi-meta"><span>${source.totalSwitches} App-Wechsel</span></div>
      </div>
    </div>

    <div class="glass-card" style="margin-bottom: 16px;">
      <div class="card-head">
        <div>
          <h2 class="card-title">Tagesverlauf</h2>
          <p class="card-sub">Bildschirmzeit pro Tag (Hover für Details)</p>
        </div>
      </div>
      ${renderTrendBarChart(source.days)}
    </div>

    <div class="grid-2">
      <div class="glass-card">
        <div class="card-head">
          <div>
            <h2 class="card-title">Kategorien-Verteilung</h2>
            <p class="card-sub">Anteil nach Nutzungsart</p>
          </div>
        </div>
        ${renderCategoryDonut(source.categoryTotals, dashboard.categories)}
      </div>

      <div class="glass-card">
        <div class="card-head">
          <div>
            <h2 class="card-title">Spitzenzeiten (Heatmap)</h2>
            <p class="card-sub">Stunden mit höchster PC-Aktivität</p>
          </div>
        </div>
        ${renderHeatmap(source.hourly)}
      </div>
    </div>
  `;
}

/* =========================================================================
   6. EINSTELLUNGEN
   ========================================================================= */
export function renderSettingsView(state) {
  const { dashboard } = state;
  const s = dashboard.settings;

  const accents = [
    { id: 'opal', label: 'Opal', grad: 'linear-gradient(135deg,#a78bfa,#38bdf8)' },
    { id: 'cyan', label: 'Arctic', grad: 'linear-gradient(135deg,#7dd3fc,#2dd4bf)' },
    { id: 'emerald', label: 'Emerald', grad: 'linear-gradient(135deg,#6ee7b7,#22d3ee)' },
    { id: 'amber', label: 'Amber', grad: 'linear-gradient(135deg,#fde68a,#fb7185)' },
    { id: 'mono', label: 'Pearl', grad: 'linear-gradient(135deg,#ffffff,#8f8fa3)' }
  ];

  const excludedTags = (s.excludedApps || []).map(proc => `
    <span class="tag-pill">${escapeHtml(proc)}<button type="button" data-remove-excluded="${escapeHtml(proc)}" title="Entfernen">×</button></span>
  `).join('');

  return `
    <div class="page-header">
      <div>
        <div class="page-header__eyebrow">System &amp; Design</div>
        <h1 class="page-header__title">Einstellungen</h1>
        <p class="page-header__subtitle">Windows-Autostart, Tracking-Präferenzen, Datenschutz &amp; Opal-Design.</p>
      </div>
    </div>

    <div class="grid-2">
      <div class="glass-card">
        <div class="card-head"><h2 class="card-title">Windows &amp; Hintergrundbetrieb</h2></div>
        <div class="settings-group">
          <div class="setting-row">
            <div>
              <div class="setting-label">Mit Windows starten</div>
              <div class="setting-desc">OpalTrack startet automatisch nach dem Anmelden</div>
            </div>
            <button class="switch" role="switch" aria-checked="${s.autostart ? 'true' : 'false'}" data-setting-toggle="autostart">
              <span class="switch__thumb"></span>
            </button>
          </div>
          <div class="setting-row">
            <div>
              <div class="setting-label">Minimiert im System-Tray starten</div>
              <div class="setting-desc">Öffnet beim Autostart lautlos neben der Uhr</div>
            </div>
            <button class="switch" role="switch" aria-checked="${s.startMinimized ? 'true' : 'false'}" data-setting-toggle="startMinimized">
              <span class="switch__thumb"></span>
            </button>
          </div>
          <div class="setting-row">
            <div>
              <div class="setting-label">Beim Schließen weitertracken</div>
              <div class="setting-desc">Das X-Symbol minimiert OpalTrack in den Tray</div>
            </div>
            <button class="switch" role="switch" aria-checked="${s.closeToTray ? 'true' : 'false'}" data-setting-toggle="closeToTray">
              <span class="switch__thumb"></span>
            </button>
          </div>
          <div class="setting-row">
            <div>
              <div class="setting-label">Benachrichtigungen</div>
              <div class="setting-desc">Windows-Hinweis bei Limits &amp; fertigem Fokus-Timer</div>
            </div>
            <button class="switch" role="switch" aria-checked="${s.notificationsEnabled ? 'true' : 'false'}" data-setting-toggle="notificationsEnabled">
              <span class="switch__thumb"></span>
            </button>
          </div>
        </div>
      </div>

      <div class="glass-card">
        <div class="card-head"><h2 class="card-title">Tracking &amp; Datenschutz</h2></div>
        <div class="settings-group">
          <div class="setting-row">
            <div>
              <div class="setting-label">Inaktivitätserkennung (Idle)</div>
              <div class="setting-desc">Pausiert Tracking ohne Maus-/Tastatureingabe</div>
            </div>
            <select class="select select--inline" data-setting-number="idleThresholdSec">
              <option value="120" ${s.idleThresholdSec == 120 ? 'selected' : ''}>2 Min.</option>
              <option value="300" ${s.idleThresholdSec == 300 ? 'selected' : ''}>5 Min.</option>
              <option value="600" ${s.idleThresholdSec == 600 ? 'selected' : ''}>10 Min.</option>
              <option value="900" ${s.idleThresholdSec == 900 ? 'selected' : ''}>15 Min.</option>
            </select>
          </div>
          <div class="setting-row">
            <div>
              <div class="setting-label">Tägliches Bildschirmzeit-Ziel</div>
              <div class="setting-desc">Basis für den Fortschrittsbalken</div>
            </div>
            <select class="select select--inline" data-setting-number="dailyGoalSec">
              <option value="10800" ${s.dailyGoalSec == 10800 ? 'selected' : ''}>3 Std.</option>
              <option value="14400" ${s.dailyGoalSec == 14400 ? 'selected' : ''}>4 Std.</option>
              <option value="18000" ${s.dailyGoalSec == 18000 ? 'selected' : ''}>5 Std.</option>
              <option value="21600" ${s.dailyGoalSec == 21600 ? 'selected' : ''}>6 Std.</option>
              <option value="28800" ${s.dailyGoalSec == 28800 ? 'selected' : ''}>8 Std.</option>
              <option value="36000" ${s.dailyGoalSec == 36000 ? 'selected' : ''}>10 Std.</option>
            </select>
          </div>
          <div class="setting-row">
            <div>
              <div class="setting-label">Inkognito / Privat ignorieren</div>
              <div class="setting-desc">Private Browser-Fenster werden nicht gespeichert</div>
            </div>
            <button class="switch" role="switch" aria-checked="${s.ignoreIncognito ? 'true' : 'false'}" data-setting-toggle="ignoreIncognito">
              <span class="switch__thumb"></span>
            </button>
          </div>
          <div class="setting-row">
            <div>
              <div class="setting-label">Webseiten aus Fenstertitel erkennen</div>
              <div class="setting-desc">Fallback ohne installierte Browser-Extension</div>
            </div>
            <button class="switch" role="switch" aria-checked="${s.trackBrowserTitles !== false ? 'true' : 'false'}" data-setting-toggle="trackBrowserTitles">
              <span class="switch__thumb"></span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <div class="grid-2">
      <div class="glass-card">
        <div class="card-head"><h2 class="card-title">Opal Design &amp; Glas-Effekt</h2></div>
        <div class="field">
          <label class="field-label">Akzentfarbe</label>
          <div class="swatch-row">
            ${accents.map(a => `
              <button class="swatch ${s.accent === a.id ? 'is-active' : ''}" data-set-accent="${a.id}" type="button">
                <span class="swatch__dot" style="background: ${a.grad};"></span>${a.label}
              </button>
            `).join('')}
          </div>
        </div>
        <div class="field" style="margin-bottom: 0;">
          <label class="field-label">Liquid-Glass Intensität</label>
          <div class="segmented">
            <button class="segmented__btn ${s.glassIntensity === 'ultra' ? 'is-active' : ''}" data-set-glass="ultra">Ultra Glas</button>
            <button class="segmented__btn ${s.glassIntensity === 'high' ? 'is-active' : ''}" data-set-glass="high">Ausgewogen</button>
            <button class="segmented__btn ${s.glassIntensity === 'solid' ? 'is-active' : ''}" data-set-glass="solid">Dezent</button>
          </div>
        </div>
      </div>

      <div class="glass-card">
        <div class="card-head">
          <div>
            <h2 class="card-title">Browser-Extension (Optional)</h2>
            <p class="card-sub">Für 100% exakte Domains in Chrome, Edge, Brave &amp; Opera</p>
          </div>
          <span class="badge" style="color:${dashboard.extensionConnected ? 'var(--ok)' : 'var(--text-secondary)'};">
            ${dashboard.extensionConnected ? 'Verbunden' : 'Bereit'}
          </span>
        </div>
        <p style="font-size: 12.5px; color: var(--text-secondary); line-height: 1.55; margin-bottom: 12px;">
          1. Öffne <code>chrome://extensions</code> oder <code>edge://extensions</code><br/>
          2. Aktiviere oben rechts den <strong>Entwicklermodus</strong><br/>
          3. Klicke auf <strong>Entpackte Erweiterung laden</strong> und wähle den Extension-Ordner.
        </p>
        <button class="btn" id="openExtFolderBtn">${icon('folder', 15)} Extension-Ordner öffnen</button>
      </div>
    </div>

    <div class="glass-card" style="margin-bottom: 16px;">
      <div class="card-head">
        <div>
          <h2 class="card-title">Android Handy-Sync (WLAN)</h2>
          <p class="card-sub">Sieh deine PC-Bildschirmzeit, Apps, Webseiten &amp; Berichte live auf deinem Android-Handy</p>
        </div>
        <button class="switch" role="switch" aria-checked="${s.syncEnabled !== false ? 'true' : 'false'}" data-setting-toggle="syncEnabled">
          <span class="switch__thumb"></span>
        </button>
      </div>
      <div class="grid-2" style="margin-bottom: 8px;">
        <div style="padding: 13px 15px; border-radius: var(--r-sm); background: rgba(255,255,255,0.035); border: 1px solid rgba(255,255,255,0.08);">
          <div style="font-size: 11px; color: var(--text-muted); margin-bottom: 4px; text-transform: uppercase; letter-spacing: 0.05em;">PC-Adresse (im selben WLAN)</div>
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
            <code class="tnum" id="syncUrlText" style="font-size: 14px; font-weight: 600; color: var(--accent-2);">${escapeHtml(dashboard.syncInfo?.url || 'http://192.168.x.x:47322')}</code>
            <button class="btn btn--sm" data-copy-text="${escapeHtml(dashboard.syncInfo?.url || '')}" type="button">Kopieren</button>
          </div>
        </div>
        <div style="padding: 13px 15px; border-radius: var(--r-sm); background: rgba(255,255,255,0.035); border: 1px solid rgba(255,255,255,0.08);">
          <div style="font-size: 11px; color: var(--text-muted); margin-bottom: 4px; text-transform: uppercase; letter-spacing: 0.05em;">Verbindungs-PIN (6-stellig)</div>
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
            <code class="tnum" id="syncPinText" style="font-size: 16px; font-weight: 700; letter-spacing: 0.14em; color: var(--text-primary);">${escapeHtml(dashboard.syncInfo?.pin || s.syncPin || '------')}</code>
            <div style="display:flex; gap:6px;">
              <button class="btn btn--sm" data-copy-text="${escapeHtml(dashboard.syncInfo?.pin || s.syncPin || '')}" type="button">Kopieren</button>
              <button class="btn btn--sm" id="regenSyncPinBtn" type="button" title="Neuen PIN erzeugen">${icon('reset', 13)}</button>
            </div>
          </div>
        </div>
      </div>
      <div style="font-size: 12px; color: var(--text-muted);">
        Öffne die <strong>OpalTrack Android App</strong> (oder im Handy-Browser direkt die Adresse oben) und gib die PC-Adresse sowie den 6-stelligen PIN ein. Alle Daten bleiben 100 % lokal in deinem WLAN.
      </div>
    </div>

    <div class="glass-card" style="margin-bottom: 16px;">
      <div class="card-head">
        <div>
          <h2 class="card-title">Updates &amp; Version</h2>
          <p class="card-sub">Direkt aus der App aktualisieren – ohne manuell auf GitHub herunterzuladen</p>
        </div>
        <span class="badge">v${escapeHtml(dashboard.version || '1.4.0')}</span>
      </div>
      ${(() => {
        const u = state.update || {};
        if (u.downloading) {
          return `
            <div style="margin-bottom: 10px; font-size: 13px; color: var(--text-primary);">Lade Update herunter… <strong>${u.progress || 0}%</strong></div>
            <div class="progress"><div class="progress__fill" style="width: ${u.progress || 0}%;"></div></div>
          `;
        }
        if (u.downloadedPath) {
          return `
            <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px;">
              <div style="font-size: 13px; color: var(--ok);"><strong>Update v${escapeHtml(u.info?.latestVersion || '')} bereit!</strong> Ein Klick startet die Installation.</div>
              <button class="btn btn--primary" id="installUpdateBtn" type="button">Jetzt installieren &amp; neu starten</button>
            </div>
          `;
        }
        if (u.info?.available) {
          return `
            <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px;">
              <div style="font-size: 13px; color: var(--text-primary);">
                Neue Version verfügbar: <strong style="color: var(--accent-2);">v${escapeHtml(u.info.latestVersion)}</strong> (aktuell: v${escapeHtml(u.info.currentVersion)})
              </div>
              <div style="display:flex; gap:8px;">
                ${u.info.downloadUrl
                  ? `<button class="btn btn--primary" id="downloadUpdateBtn" type="button">${icon('download', 15)} Jetzt herunterladen &amp; installieren</button>`
                  : `<button class="btn btn--primary" id="openReleaseBtn" type="button">${icon('download', 15)} Release öffnen</button>`}
                <button class="btn" id="checkUpdateBtn" type="button">Erneut prüfen</button>
              </div>
            </div>
          `;
        }
        return `
          <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px;">
            <div style="font-size: 12.5px; color: ${u.error ? 'var(--danger)' : u.checked ? 'var(--ok)' : 'var(--text-secondary)'};">
              ${u.checking ? 'Prüfe auf neue Version…'
                : u.error ? `Fehler: ${escapeHtml(u.error)}`
                : u.checked ? `Du nutzt bereits die neueste Version (v${escapeHtml(dashboard.version || '1.4.0')}).`
                : 'Prüft automatisch über GitHub Releases auf neue OpalTrack-Updates.'}
            </div>
            <button class="btn btn--primary" id="checkUpdateBtn" type="button" ${u.checking ? 'disabled' : ''}>${u.checking ? 'Prüfe…' : 'Nach Updates suchen'}</button>
          </div>
        `;
      })()}
    </div>

    <div class="glass-card">
      <div class="card-head">
        <div>
          <h2 class="card-title">Ausgeschlossene Apps &amp; Daten</h2>
          <p class="card-sub">Prozesse, die nicht getrackt werden sollen (z. B. Systemdienste)</p>
        </div>
      </div>
      <div style="display:flex; gap:8px; margin-bottom:12px; max-width:360px;">
        <input class="input" id="excludeAppInput" type="text" placeholder="Prozessname (z. B. notepad)" />
        <button class="btn" id="addExcludedBtn" type="button">Hinzufügen</button>
      </div>
      <div class="chip-row" style="margin-bottom: 20px;">${excludedTags}</div>

      <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px; padding-top:16px; border-top:1px solid rgba(255,255,255,0.06);">
        <div style="font-size: 12px; color: var(--text-muted);">
          OpalTrack v${escapeHtml(dashboard.version || '1.0.0')} • 100% lokal gespeichert: <code>${escapeHtml(dashboard.dataFilePath || 'lokal')}</code>
        </div>
        <div style="display:flex; gap:8px;">
          <button class="btn" data-action="export-json">${icon('download', 14)} Backup (JSON)</button>
          <button class="btn btn--danger" id="resetDataBtn">${icon('trash', 14)} Daten zurücksetzen</button>
        </div>
      </div>
    </div>
  `;
}
