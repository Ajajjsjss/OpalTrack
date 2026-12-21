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
  renderHeatmap,
  renderEquaPillChart,
  renderSemicircleGauge,
  renderBalanceDonut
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
  const { dashboard, selectedDate, selectedDateDay, focus } = state;
  const { yesterday, week, settings, categories, limits } = dashboard;
  const isToday = !selectedDate || selectedDate === dashboard.today.dateKey;
  const today = isToday ? dashboard.today : (selectedDateDay || dashboard.today);
  const activeKey = today.dateKey || dashboard.today.dateKey;

  const ySec = yesterday?.totalSec || 0;
  let deltaHtml = `<span class="delta-pill delta-pill--neutral">${isToday ? 'Neu' : 'Archiv'}</span>`;
  if (isToday && ySec > 0) {
    const diffPct = Math.round(((today.totalSec - ySec) / ySec) * 100);
    const cls = diffPct <= 0 ? 'delta-pill--good' : 'delta-pill--bad';
    deltaHtml = `<span class="delta-pill ${cls}">${diffPct > 0 ? '+' : ''}${diffPct}% vs gestern</span>`;
  }

  const weekTotalH = ((week?.totalSec || today.totalSec) / 3600).toFixed(1).replace('.0', '');
  const focusHrs = (today.productiveSec / 3600).toFixed(1).replace('.0', '');
  const totalSafe = Math.max(1, today.totalSec);
  const prodPct = Math.round((today.productiveSec / totalSafe) * 100);
  const lifePct = Math.max(0, 100 - prodPct);

  const activeDaysCount = (dashboard.availableDates || []).length || 1;
  const filledDots = Math.min(20, Math.max(1, Math.round((prodPct / 100) * 20)));
  const dotMatrix = Array.from({ length: 20 }, (_, i) => `<span class="dot-cell ${i < filledDots ? 'is-on' : ''}"></span>`).join('');

  const focusRatio = focus.totalSec > 0 ? (focus.totalSec - focus.remainingSec) / focus.totalSec : 0.65;
  const gaugeProgress = focus.running || focus.remainingSec < focus.totalSec ? focusRatio : 0.68;

  // Dynamic smart insight text
  const topApp = today.apps?.[0];
  const topDom = today.domains?.[0];
  let insightText = `Heute bist du zu ${prodPct}% produktiv. Starke Balance!`;
  const hitLimit = (limits || []).find(l => l.enabled && getLimitUsageSec(l, today) >= l.dailyLimitSec * 0.8);
  if (hitLimit) {
    insightText = `${hitLimit.label} nähert sich dem Tageslimit. Willst du eine Fokus-Runde starten?`;
  } else if (today.distractionSec > today.productiveSec && today.totalSec > 0) {
    insightText = `Heute viel Unterhaltung (${formatDuration(today.distractionSec, true)}). Zeit für einen kurzen Sprint?`;
  } else if (topApp && topDom) {
    insightText = `Top heute: ${topApp.name} (${formatDuration(topApp.seconds, true)}) & ${topDom.domain}.`;
  }

  const reminderItems = (today.apps || []).slice(0, 3).map((app, i) => {
    const cat = categories[app.category] || { label: 'App', color: '#7c6cf6', bg: 'rgba(124,108,246,0.16)' };
    return `
      <div class="reminder-row">
        <div style="display:flex;align-items:center;gap:12px;min-width:0;">
          <div style="width:36px;height:36px;border-radius:10px;background:${cat.bg};color:${cat.color};display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;flex-shrink:0;">
            ${escapeHtml(getInitials(app.name))}
          </div>
          <div style="min-width:0;">
            <div style="font-size:13.5px;font-weight:600;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(app.name)}</div>
            <div style="display:flex;align-items:center;gap:6px;margin-top:3px;">
              <span class="${i === 0 ? 'tag-orange' : 'tag-neutral'}">${escapeHtml(cat.label)}</span>
              <span class="tag-neutral">${formatDuration(app.seconds, true)}</span>
            </div>
          </div>
        </div>
        <span style="font-size:12px;color:var(--text-muted);font-variant-numeric:tabular-nums;">${app.sessions}×</span>
      </div>
    `;
  }).join('') || `<div class="empty-state" style="padding:18px;">Noch keine Aktivitäten erfasst.</div>`;

  const dateObj = new Date(activeKey + 'T12:00:00');
  const dateLabel = dateObj.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });

  return `
    ${dashboard.isDemo ? `
      <div class="status-banner" style="margin-bottom:14px;">
        ${icon('sparkle', 15)}
        <div><strong>Vorschau-Modus:</strong> Beispiel-Daten im neuen Equa-Design. Auf Windows misst OpalTrack automatisch live.</div>
      </div>
    ` : ''}

    <div class="page-header" style="margin-bottom:18px;">
      <div>
        <h1 class="page-header__title" style="font-size:29px;letter-spacing:-0.035em;">${isToday ? 'Hallo! Deine Übersicht' : escapeHtml(dateLabel)}</h1>
        <p class="page-header__subtitle">${isToday ? `Stand: ${escapeHtml(dateLabel)} • Gesamt heute: ${formatDuration(today.totalSec, true)}` : `Archivierte PC-Nutzung für ${escapeHtml(activeKey)}`}</p>
      </div>
      <div class="page-header__actions" style="flex-wrap:wrap;">
        <div class="date-bar">
          <button class="btn btn--sm btn--ghost" data-date-step="-1" title="Vorheriger Tag" type="button">◀</button>
          <input class="date-input" id="dashboardDateInput" type="date" value="${escapeHtml(activeKey)}" max="${escapeHtml(dashboard.today.dateKey)}" />
          <button class="btn btn--sm btn--ghost" data-date-step="1" title="Nächster Tag" type="button" ${isToday ? 'disabled style="opacity:0.35;cursor:default;"' : ''}>▶</button>
          ${!isToday ? `<button class="btn btn--sm btn--ghost" data-date-today="true" type="button">Heute</button>` : ''}
        </div>
        <button class="pill-cta-btn" data-nav="focus" type="button">+ Fokus starten</button>
      </div>
    </div>

    <div class="equa-grid">
      <div class="equa-left">
        <!-- Row 1: 4 Equa Mini Square KPI Cards -->
        <div class="equa-mini-row">
          <div class="equa-kpi" data-nav="apps" style="cursor:pointer;">
            <span class="equa-kpi-icon" style="background:var(--inv-bg);color:var(--inv-text);">${icon('grid', 16)}</span>
            <div>
              <div class="equa-kpi-num">${today.apps?.length || 0}<span class="equa-kpi-unit">Apps</span></div>
              <div class="equa-kpi-label">Heute genutzt</div>
            </div>
          </div>

          <div class="equa-kpi" data-nav="websites" style="cursor:pointer;">
            <span class="equa-kpi-icon" style="background:var(--accent);color:#ffffff;">${icon('globe', 16)}</span>
            <div>
              <div class="equa-kpi-num">${today.domains?.length || 0}<span class="equa-kpi-unit">Sites</span></div>
              <div class="equa-kpi-label">Webseiten</div>
            </div>
          </div>

          <div class="equa-kpi">
            <span class="equa-kpi-icon" style="background:var(--glass-bg-subtle);color:var(--text-primary);border:1px solid var(--glass-border);">${icon('clock', 16)}</span>
            <div>
              <div class="equa-kpi-num">${focusHrs}<span class="equa-kpi-unit">h</span></div>
              <div class="equa-kpi-label">Fokus-Stunden</div>
            </div>
          </div>

          <div class="equa-kpi">
            <div>
              <div class="equa-kpi-num" style="margin-top:0;">${activeDaysCount}<span class="equa-kpi-unit">${activeDaysCount === 1 ? 'Tag' : 'Tage'}</span></div>
              <div class="equa-kpi-label" style="white-space:nowrap;">${prodPct}% Fokus-Anteil</div>
            </div>
            <div class="dot-matrix">${dotMatrix}</div>
          </div>
        </div>

        <!-- Row 2: Equa Productivity Trends Card (Inset Stat + Full-Pill Bars) -->
        <div class="glass-card" style="padding:20px 22px;">
          <div class="card-head" style="margin-bottom:10px;">
            <div>
              <h2 class="card-title" style="font-size:16px;">Produktivitätstrends</h2>
              <p class="card-sub">Tägliche Bildschirmzeit der letzten 7 Tage</p>
            </div>
            <button class="btn btn--sm btn--ghost" data-action="export-csv">${icon('download', 14)} CSV</button>
          </div>
          <div class="trends-body">
            <div class="trends-inset">
              <div class="trends-inset-val">${weekTotalH}<span class="trends-inset-unit">h</span></div>
              <div class="trends-inset-sub">diese Woche erfasst</div>
              <div style="margin-top:6px;">${deltaHtml}</div>
            </div>
            ${renderEquaPillChart(week?.days || [])}
          </div>
        </div>

        <!-- Row 3: Inverted White Time Tracker Card + Top Apps (Reminders Style) -->
        <div class="equa-bottom-row">
          <div class="tracker-inverted">
            <div class="tracker-inv-head">
              <span class="tracker-inv-title">Fokus-Timer</span>
              <div class="tracker-inv-actions">
                <button class="circle-btn circle-btn--dark" id="dashFocusToggleBtn" type="button" title="${focus.running ? 'Pausieren' : 'Starten'}">
                  ${focus.running ? icon('pause', 13) : icon('play', 13)}
                </button>
                <button class="circle-btn circle-btn--orange" id="dashFocusResetBtn" type="button" title="Zurücksetzen">
                  ${icon('reset', 13)}
                </button>
              </div>
            </div>
            <div class="tracker-gauge-wrap">
              ${renderSemicircleGauge(gaugeProgress)}
              <div class="tracker-digits" id="dashFocusDigits">${formatMMSS(focus.remainingSec)}</div>
            </div>
          </div>

          <div class="glass-card" style="padding:18px 20px;">
            <div class="card-head" style="margin-bottom:12px;">
              <div>
                <h2 class="card-title" style="font-size:15.5px;">Top Apps</h2>
                <p class="card-sub">Meistgenutzte Programme ${isToday ? 'heute' : 'an diesem Tag'}</p>
              </div>
              <button class="btn btn--sm btn--ghost" data-nav="apps">Alle →</button>
            </div>
            <div style="display:flex;flex-direction:column;gap:9px;">
              ${reminderItems}
            </div>
          </div>
        </div>
      </div>

      <!-- Right Column: Balance Donut + Purple Insights Card -->
      <div class="equa-right">
        <div class="glass-card balance-card">
          ${renderBalanceDonut(prodPct)}
          <h3 style="font-size:16px;font-weight:700;margin-top:14px;color:var(--text-primary);">Fokus-Balance</h3>
          <div class="balance-legend">
            <div class="balance-row">
              <span class="balance-left"><span class="balance-square" style="background:#7c6cf6;"></span>Produktiv</span>
              <strong class="tnum">${prodPct}%</strong>
            </div>
            <div class="balance-row">
              <span class="balance-left"><span class="balance-square" style="background:#c7c0ff;"></span>Freizeit &amp; Sonst.</span>
              <strong class="tnum">${lifePct}%</strong>
            </div>
          </div>
        </div>

        <div class="insights-card">
          <div class="insights-badge">${icon('sparkle', 12)} Insights</div>
          <div class="insights-bubble">${escapeHtml(insightText)}</div>
          <div class="insights-actions">
            <button class="insights-btn-dark" data-nav="reports" type="button">Berichte ansehen</button>
            <button class="insights-btn-white" data-nav="focus" type="button">Fokus starten</button>
          </div>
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
      <div class="glass-card glass-card--hero" style="padding: 26px;">
        <div class="card-head">
          <div>
            <h2 class="card-title">Fokus-Timer</h2>
            <p class="card-sub">Warnt dich sanft bei Social Media, Gaming &amp; Streaming</p>
          </div>
          <span class="badge" style="color:${focus.running ? '#10b981' : 'var(--inv-muted)'}; background: rgba(128,128,145,0.14); border-color: transparent;">
            <span class="badge__dot" style="background:${focus.running ? '#10b981' : '#71717a'};"></span>
            ${focus.running ? 'Aktiv' : 'Bereit'}
          </span>
        </div>

        <div class="focus-stage">
          <div class="tracker-gauge-wrap" style="max-width: 240px; margin: 6px auto 12px;">
            ${renderSemicircleGauge(focus.running || focus.remainingSec < focus.totalSec ? progress : 0.68)}
            <div class="tracker-digits" id="focusTimerDigits" style="font-size: 40px; bottom: 4px;">${formatMMSS(focus.remainingSec)}</div>
          </div>

          <div class="focus-presets">
            ${presets.map(min => `
              <button class="chip ${Math.round(focus.totalSec / 60) === min && !focus.running ? 'is-active' : ''}" data-focus-preset="${min}">
                ${min} Min.
              </button>
            `).join('')}
          </div>

          <div style="width: 100%; max-width: 280px; margin-bottom: 18px;">
            <input class="input" id="focusLabelInput" type="text" placeholder="Woran arbeitest du?" value="${escapeHtml(focus.label)}" style="text-align:center;" />
          </div>

          <div class="focus-controls">
            <button class="circle-btn circle-btn--dark" id="focusToggleBtn" style="width:52px;height:52px;" title="${focus.running ? 'Pausieren' : 'Starten'}" type="button">
              ${focus.running ? icon('pause', 19) : icon('play', 19)}
            </button>
            <button class="circle-btn circle-btn--orange" id="focusResetBtn" style="width:52px;height:52px;" title="Zurücksetzen" type="button">
              ${icon('reset', 19)}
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
          <label class="field-label">Erscheinungsbild</label>
          <div class="segmented">
            <button class="segmented__btn ${(s.mode || 'dark') === 'dark' ? 'is-active' : ''}" data-set-mode="dark">Dunkel</button>
            <button class="segmented__btn ${s.mode === 'light' ? 'is-active' : ''}" data-set-mode="light">Hell</button>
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
        <div style="display:flex; align-items:center; gap:10px;">
          <span class="badge" style="color:${dashboard.syncInfo?.running ? 'var(--ok)' : 'var(--danger)'};">
            <span class="badge__dot" style="background:${dashboard.syncInfo?.running ? 'var(--ok)' : 'var(--danger)'};"></span>
            ${dashboard.syncInfo?.running ? `Port ${dashboard.syncInfo.port || 47322} aktiv` : (dashboard.syncInfo?.lastError ? 'Fehler' : 'Aus')}
          </span>
          <button class="switch" role="switch" aria-checked="${s.syncEnabled !== false ? 'true' : 'false'}" data-setting-toggle="syncEnabled">
            <span class="switch__thumb"></span>
          </button>
        </div>
      </div>
      ${dashboard.syncInfo?.lastError ? `
        <div class="status-banner" style="background:var(--danger-soft);border-color:rgba(251,113,133,0.3);margin-bottom:12px;">
          <span><strong>Server-Fehler:</strong> ${escapeHtml(dashboard.syncInfo.lastError)}</span>
        </div>
      ` : ''}
      <div class="grid-2" style="margin-bottom: 10px;">
        <div style="padding: 13px 15px; border-radius: 14px; background: var(--glass-bg-subtle); border: 1px solid var(--glass-border);">
          <div style="font-size: 11px; color: var(--text-muted); margin-bottom: 4px; text-transform: uppercase; letter-spacing: 0.05em;">PC-IP &amp; Port (im selben WLAN)</div>
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
            <code class="tnum" id="syncUrlText" style="font-size: 14px; font-weight: 600; color: var(--accent);">${escapeHtml(dashboard.syncInfo?.ip || '192.168.x.x')}:${escapeHtml(dashboard.syncInfo?.port || 47322)}</code>
            <button class="btn btn--sm" data-copy-text="${escapeHtml(dashboard.syncInfo?.ip || '')}" type="button">IP kopieren</button>
          </div>
          ${Array.isArray(dashboard.syncInfo?.ips) && dashboard.syncInfo.ips.length > 1 ? `
            <div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px;">
              ${dashboard.syncInfo.ips.map(entry => `
                <button class="tag-pill" style="cursor:pointer;" data-copy-text="${escapeHtml(entry.address)}" type="button" title="${escapeHtml(entry.interface)}">
                  ${escapeHtml(entry.address)} <span style="opacity:0.65;">(${escapeHtml(entry.interface.slice(0, 12))})</span>
                </button>
              `).join('')}
            </div>
          ` : ''}
        </div>
        <div style="padding: 13px 15px; border-radius: 14px; background: var(--glass-bg-subtle); border: 1px solid var(--glass-border);">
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
      <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px;">
        <div style="font-size: 12px; color: var(--text-muted);">
          Falls dein Handy den PC nicht findet, klicke rechts auf <strong>Firewall freigeben</strong> (erlaubt Port 47322).
        </div>
        <button class="btn btn--sm btn--primary" id="allowFirewallBtn" type="button">${icon('shield', 14)} Firewall freigeben (Port 47322)</button>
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
