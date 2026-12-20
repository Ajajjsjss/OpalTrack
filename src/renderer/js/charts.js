/**
 * OpalTrack — Ultra-crisp SVG Chart Library
 * Zero external dependencies, razor-sharp on HiDPI, native CSS token theming.
 */

export function formatDuration(seconds, compact = false) {
  const s = Math.max(0, Math.round(seconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (compact) {
    if (h > 0 && m > 0) return `${h}h ${m}m`;
    if (h > 0) return `${h}h`;
    return `${m}m`;
  }
  if (h > 0) return `${h} Std. ${m} Min.`;
  if (m > 0) return `${m} Min.`;
  return `${s} Sek.`;
}

export function renderScoreRing(score = 0, size = 44, stroke = 4) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;
  const color = clamped >= 75 ? '#34d399' : clamped >= 50 ? '#38bdf8' : clamped >= 35 ? '#fbbf24' : '#fb7185';
  const id = `ring-${Math.random().toString(36).slice(2, 7)}`;

  return `
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform: rotate(-90deg); flex-shrink: 0;">
      <defs>
        <linearGradient id="${id}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${color}" />
          <stop offset="100%" stop-color="var(--accent)" />
        </linearGradient>
      </defs>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="${stroke}" />
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="url(#${id})" stroke-width="${stroke}"
        stroke-linecap="round" stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"
        style="transition: stroke-dashoffset 0.7s cubic-bezier(0.22, 1, 0.36, 1);" />
    </svg>
  `;
}

export function renderHourlyBarChart(hourly = []) {
  const data = Array.from({ length: 24 }, (_, i) => Number(hourly[i] || 0));
  const maxVal = Math.max(600, ...data);
  const w = 680;
  const h = 192;
  const padL = 34;
  const padR = 10;
  const padT = 16;
  const padB = 26;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const barStep = plotW / 24;
  const barW = Math.max(10, barStep - 8);
  const currentHour = new Date().getHours();

  const gridLines = [0, 0.5, 1].map(ratio => {
    const y = padT + plotH - ratio * plotH;
    const mins = Math.round((maxVal * ratio) / 60);
    return `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.055)" stroke-dasharray="${ratio === 0 ? '' : '3 4'}" />
      <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#6c6c80" font-size="10">${mins}m</text>
    `;
  }).join('');

  const bars = data.map((sec, hour) => {
    const ratio = sec / maxVal;
    const bh = sec > 0 ? Math.max(5, ratio * plotH) : 2;
    const x = padL + hour * barStep + (barStep - barW) / 2;
    const y = padT + plotH - bh;
    const isNow = hour === currentHour;
    const fill = sec === 0 ? 'rgba(255,255,255,0.055)' : isNow ? 'url(#barGradActive)' : 'url(#barGrad)';
    const label = `${String(hour).padStart(2, '0')}:00`;
    const showLabel = hour % 3 === 0;
    const tip = `${label} Uhr • ${formatDuration(sec)}`;

    return `
      <g class="chart-bar-g" data-tip="${tip}">
        <rect x="${(x - 3).toFixed(1)}" y="${padT}" width="${(barW + 6).toFixed(1)}" height="${plotH}" fill="transparent" />
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="5" fill="${fill}"
          style="transition: opacity 0.15s ease, transform 0.2s ease;" />
        ${showLabel ? `<text x="${(x + barW / 2).toFixed(1)}" y="${h - 7}" text-anchor="middle" fill="${isNow ? '#f5f5f9' : '#6c6c80'}" font-size="10" font-weight="${isNow ? '600' : '400'}">${String(hour).padStart(2, '0')}</text>` : ''}
      </g>
    `;
  }).join('');

  return `
    <div class="chart-wrap">
      <svg viewBox="0 0 ${w} ${h}" style="display: block; width: 100%; height: auto; overflow: visible;">
        <defs>
          <linearGradient id="barGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.92" />
            <stop offset="100%" stop-color="var(--accent-2)" stop-opacity="0.35" />
          </linearGradient>
          <linearGradient id="barGradActive" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95" />
            <stop offset="45%" stop-color="var(--accent)" stop-opacity="1" />
            <stop offset="100%" stop-color="var(--accent-2)" stop-opacity="0.55" />
          </linearGradient>
        </defs>
        ${gridLines}
        ${bars}
      </svg>
    </div>
  `;
}

export function renderTrendBarChart(days = []) {
  if (!days.length) return `<div class="empty-state">Noch keine Verlaufsdaten vorhanden.</div>`;
  const maxVal = Math.max(3600, ...days.map(d => d.totalSec || 0));
  const w = 680;
  const h = 210;
  const padL = 38;
  const padR = 10;
  const padT = 18;
  const padB = 28;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;
  const step = plotW / days.length;
  const barW = Math.min(34, Math.max(6, step - (days.length > 14 ? 4 : 14)));
  const dayNames = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

  const grid = [0, 0.5, 1].map(r => {
    const y = padT + plotH - r * plotH;
    const hrs = ((maxVal * r) / 3600).toFixed(1).replace('.0', '');
    return `
      <line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,0.055)" stroke-dasharray="${r === 0 ? '' : '3 4'}" />
      <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#6c6c80" font-size="10">${hrs}h</text>
    `;
  }).join('');

  const bars = days.map((d, idx) => {
    const sec = d.totalSec || 0;
    const bh = sec > 0 ? Math.max(5, (sec / maxVal) * plotH) : 2;
    const x = padL + idx * step + (step - barW) / 2;
    const y = padT + plotH - bh;
    const dt = new Date(d.dateKey + 'T12:00:00');
    const isLast = idx === days.length - 1;
    const label = days.length <= 7
      ? dayNames[dt.getDay()]
      : (idx % 5 === 0 || isLast ? `${dt.getDate()}.${dt.getMonth() + 1}` : '');
    const tip = `${dt.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })} • ${formatDuration(sec)} • Score ${d.focusScore}`;

    return `
      <g class="chart-bar-g" data-tip="${tip}">
        <rect x="${x.toFixed(1)}" y="${padT}" width="${barW.toFixed(1)}" height="${plotH}" fill="transparent" />
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="${days.length > 14 ? 3 : 7}"
          fill="${isLast ? 'url(#trendGradHi)' : 'url(#trendGrad)'}" />
        ${label ? `<text x="${(x + barW / 2).toFixed(1)}" y="${h - 8}" text-anchor="middle" fill="${isLast ? '#f5f5f9' : '#6c6c80'}" font-size="10" font-weight="${isLast ? '600' : '400'}">${label}</text>` : ''}
      </g>
    `;
  }).join('');

  return `
    <div class="chart-wrap">
      <svg viewBox="0 0 ${w} ${h}" style="display: block; width: 100%; height: auto;">
        <defs>
          <linearGradient id="trendGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.88" />
            <stop offset="100%" stop-color="var(--accent-2)" stop-opacity="0.28" />
          </linearGradient>
          <linearGradient id="trendGradHi" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95" />
            <stop offset="40%" stop-color="var(--accent)" stop-opacity="1" />
            <stop offset="100%" stop-color="var(--accent-2)" stop-opacity="0.55" />
          </linearGradient>
        </defs>
        ${grid}
        ${bars}
      </svg>
    </div>
  `;
}

export function renderCategoryDonut(categoryTotals = {}, categories = {}) {
  const entries = Object.entries(categoryTotals)
    .filter(([, sec]) => sec > 0)
    .sort((a, b) => b[1] - a[1]);

  const total = entries.reduce((sum, [, s]) => sum + s, 0);
  if (total === 0) {
    return `<div class="empty-state">Noch keine Kategorien erfasst.</div>`;
  }

  const size = 166;
  const stroke = 20;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  let accOffset = 0;

  const arcs = entries.map(([catId, sec]) => {
    const cat = categories[catId] || { label: catId, color: '#94a3b8' };
    const frac = sec / total;
    const len = frac * circ;
    const dashArray = `${Math.max(2, len - 2).toFixed(2)} ${circ.toFixed(2)}`;
    const dashOffset = (-accOffset).toFixed(2);
    accOffset += len;
    const pct = Math.round(frac * 100);
    return `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${cat.color}" stroke-width="${stroke}"
      stroke-dasharray="${dashArray}" stroke-dashoffset="${dashOffset}"
      class="chart-bar-g" data-tip="${cat.label} • ${formatDuration(sec)} (${pct}%)" />`;
  }).join('');

  const legend = entries.slice(0, 6).map(([catId, sec]) => {
    const cat = categories[catId] || { label: catId, color: '#94a3b8' };
    const pct = Math.round((sec / total) * 100);
    return `
      <div class="donut-legend-row">
        <div class="donut-legend-left">
          <span class="donut-legend-dot" style="background: ${cat.color}; box-shadow: 0 0 8px ${cat.color}66;"></span>
          <span>${cat.label}</span>
        </div>
        <div class="tnum" style="color: var(--text-primary); font-weight: 500;">
          ${formatDuration(sec, true)} <span style="color: var(--text-muted); font-size: 11px;">(${pct}%)</span>
        </div>
      </div>
    `;
  }).join('');

  return `
    <div class="donut-layout">
      <div style="position: relative; width: ${size}px; height: ${size}px; flex-shrink: 0;">
        <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform: rotate(-90deg);">
          <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="${stroke}" />
          ${arcs}
        </svg>
        <div style="position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; pointer-events: none;">
          <div class="tnum" style="font-size: 19px; font-weight: 700; letter-spacing: -0.02em;">${formatDuration(total, true)}</div>
          <div style="font-size: 11px; color: var(--text-muted);">Gesamt</div>
        </div>
      </div>
      <div class="donut-legend">${legend}</div>
    </div>
  `;
}

export function renderFocusTimerRing(progressRatio = 0) {
  const size = 248;
  const stroke = 11;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, progressRatio));
  const offset = circ * (1 - clamped);

  return `
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <defs>
        <linearGradient id="focusGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#a78bfa" />
          <stop offset="50%" stop-color="var(--accent)" />
          <stop offset="100%" stop-color="var(--accent-2)" />
        </linearGradient>
      </defs>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(255,255,255,0.07)" stroke-width="${stroke}" />
      <circle id="focusRingCircle" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="url(#focusGrad)"
        stroke-width="${stroke}" stroke-linecap="round"
        stroke-dasharray="${circ.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}"
        style="transition: stroke-dashoffset 0.9s linear;" />
    </svg>
  `;
}

export function renderHeatmap(hourly = []) {
  const maxVal = Math.max(1, ...hourly);
  return `
    <div class="heatmap-grid">
      ${Array.from({ length: 24 }, (_, h) => {
        const val = hourly[h] || 0;
        const alpha = val === 0 ? 0.03 : 0.14 + (val / maxVal) * 0.72;
        const bg = val === 0 ? 'rgba(255,255,255,0.03)' : `rgba(139, 92, 246, ${alpha.toFixed(2)})`;
        const tip = `${String(h).padStart(2, '0')}:00 Uhr • ${formatDuration(val)}`;
        return `
          <div class="heat-cell chart-bar-g" data-tip="${tip}" style="background: ${bg}; color: ${alpha > 0.5 ? '#ffffff' : 'var(--text-muted)'};">
            <span style="font-weight: 600;">${String(h).padStart(2, '0')}</span>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

/**
 * Equa Signature Full-Pill Vertical Bar Chart
 * Matches the Dribbble reference: thick capsule bars in solid purple (#7c6cf6),
 * soft lavender (#c7c0ff), diagonal hatched stripes (for today / focus bar),
 * crisp white capsule for low/rest days, and a floating pill tooltip above peak bar.
 */
export function renderEquaPillChart(days = []) {
  const list = days.length ? days.slice(-7) : [];
  const maxVal = Math.max(1800, ...list.map(d => d.totalSec || 0));
  let peakIdx = 0;
  list.forEach((d, i) => { if ((d.totalSec || 0) > (list[peakIdx]?.totalSec || 0)) peakIdx = i; });

  const w = 440;
  const h = 166;
  const padX = 14;
  const padTop = 30;
  const padBot = 24;
  const plotW = w - padX * 2;
  const plotH = h - padTop - padBot;
  const step = plotW / Math.max(1, list.length);
  const bw = Math.min(46, Math.max(28, step - 12));
  const rx = bw / 2;
  const dayNames = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const patId = `hatch-${Math.random().toString(36).slice(2, 6)}`;

  const bars = list.map((d, i) => {
    const sec = d.totalSec || 0;
    const ratio = sec / maxVal;
    const bh = sec > 0 ? Math.max(bw, ratio * plotH) : Math.max(bw, 36);
    const x = padX + i * step + (step - bw) / 2;
    const y = padTop + plotH - bh;
    const dt = new Date(d.dateKey + 'T12:00:00');
    const lbl = dayNames[dt.getDay()];
    const isLast = i === list.length - 1;
    const isPeak = i === peakIdx && sec > 0;

    let fill = '#7c6cf6';
    if (isLast) fill = `url(#${patId})`;
    else if (sec === 0 || ratio < 0.35) fill = 'var(--inv-bg)';
    else if (i % 2 === 1 && !isPeak) fill = '#9f93ff';
    else if (!isPeak && ratio < 0.72) fill = 'rgba(124, 108, 246, 0.58)';

    const tip = `${dt.toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })} • ${formatDuration(sec, true)}`;

    let peakPill = '';
    if (isPeak) {
      const pw = 58;
      const px = x + bw / 2 - pw / 2;
      const py = Math.max(2, y - 26);
      peakPill = `
        <g>
          <rect x="${px.toFixed(1)}" y="${py.toFixed(1)}" width="${pw}" height="20" rx="10" fill="var(--inv-bg)" />
          <text x="${(x + bw / 2).toFixed(1)}" y="${(py + 13.5).toFixed(1)}" text-anchor="middle" fill="var(--inv-text)" font-size="10" font-weight="700">${formatDuration(sec, true)}</text>
          <circle cx="${(x + bw / 2).toFixed(1)}" cy="${(y + 1).toFixed(1)}" r="3.5" fill="var(--inv-bg)" stroke="#7c6cf6" stroke-width="2" />
        </g>
      `;
    }

    return `
      <g class="chart-bar-g" data-tip="${tip}">
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="${rx.toFixed(1)}"
          fill="${fill}" stroke="${isLast ? 'rgba(199,192,255,0.4)' : 'none'}" stroke-width="${isLast ? 1 : 0}" />
        <text x="${(x + bw / 2).toFixed(1)}" y="${h - 6}" text-anchor="middle" fill="${isLast ? 'var(--text-primary)' : '#7a7a88'}" font-size="11" font-weight="${isLast ? '700' : '500'}">${lbl}</text>
        ${peakPill}
      </g>
    `;
  }).join('');

  return `
    <div class="chart-wrap">
      <svg viewBox="0 0 ${w} ${h}" style="display: block; width: 100%; height: auto; overflow: visible;">
        <defs>
          <pattern id="${patId}" width="8" height="8" patternTransform="rotate(42 0 0)" patternUnits="userSpaceOnUse">
            <rect width="8" height="8" fill="rgba(124,108,246,0.12)" />
            <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(225,220,255,0.72)" stroke-width="2.6" />
          </pattern>
        </defs>
        ${bars}
      </svg>
    </div>
  `;
}

/**
 * Equa Signature Orange Semicircular Time Tracker Gauge
 */
export function renderSemicircleGauge(progressRatio = 0.65) {
  const clamped = Math.max(0.02, Math.min(1, progressRatio));
  const r = 74;
  const cx = 92;
  const cy = 88;
  const halfCirc = Math.PI * r;
  const dashOff = halfCirc * (1 - clamped);
  return `
    <svg viewBox="0 0 184 98" width="184" height="98" style="display:block;overflow:visible;">
      <path d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="var(--inv-track)" stroke-width="11" stroke-linecap="round" />
      <path id="equaGaugeArc" d="M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}" fill="none" stroke="var(--accent-orange)" stroke-width="11" stroke-linecap="round"
        stroke-dasharray="${halfCirc.toFixed(1)}" stroke-dashoffset="${dashOff.toFixed(1)}"
        style="transition: stroke-dashoffset 0.8s cubic-bezier(0.22,1,0.36,1);" />
    </svg>
  `;
}

/**
 * Equa Balance Thick Donut Ring (Productive vs Leisure)
 */
export function renderBalanceDonut(prodPct = 65) {
  const p = Math.max(0, Math.min(100, Math.round(prodPct)));
  const r = 56;
  const size = 148;
  const c = 2 * Math.PI * r;
  const pLen = (p / 100) * c;
  return `
    <div style="position:relative;width:${size}px;height:${size}px;margin:0 auto;">
      <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform:rotate(-90deg);">
        <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#c7c0ff" stroke-width="22" />
        <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#7c6cf6" stroke-width="22"
          stroke-dasharray="${pLen.toFixed(1)} ${c.toFixed(1)}" style="transition:stroke-dasharray 0.7s ease;" />
      </svg>
      <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;">
        <div style="font-size:13px;font-weight:700;color:var(--text-primary);">Balance</div>
        <div style="font-size:10.5px;color:var(--text-secondary);">Diese Woche</div>
      </div>
    </div>
  `;
}
