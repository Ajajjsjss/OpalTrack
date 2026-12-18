/**
 * OpalTrack — Daily Limits & Focus Session Alert Monitor
 */

const { CATEGORIES } = require('./categories');

class LimitsMonitor {
  constructor(store, onAlert) {
    this.store = store;
    this.onAlert = typeof onAlert === 'function' ? onAlert : () => {};
    this.focusActive = false;
    this.lastFocusAlertTs = 0;
  }

  setFocusActive(active) {
    this.focusActive = Boolean(active);
  }

  evaluate(todaySummary, currentTick) {
    if (!todaySummary || !this.store.data.settings.notificationsEnabled) return;
    const day = this.store.ensureDay(todaySummary.dateKey);
    const warnRatio = (this.store.data.settings.limitWarningPercent || 80) / 100;

    for (const limit of this.store.data.limits || []) {
      if (!limit.enabled || !limit.dailyLimitSec) continue;

      let usedSec = 0;
      if (limit.targetType === 'app') {
        const app = todaySummary.apps.find(a => a.id === limit.target);
        usedSec = app ? app.seconds : 0;
      } else if (limit.targetType === 'domain') {
        const dom = todaySummary.domains.find(d => d.domain === limit.target);
        usedSec = dom ? dom.seconds : 0;
      } else if (limit.targetType === 'category') {
        usedSec = todaySummary.categoryTotals[limit.target] || 0;
      }

      const warnKey = `${limit.id}:warn`;
      const hitKey = `${limit.id}:hit`;
      const label = limit.label || CATEGORIES[limit.target]?.label || limit.target;

      if (usedSec >= limit.dailyLimitSec && !day.notifiedLimits[hitKey]) {
        day.notifiedLimits[hitKey] = true;
        day.notifiedLimits[warnKey] = true;
        this.store.scheduleSave();
        this.onAlert({
          type: 'limit-reached',
          limitId: limit.id,
          title: `Limit erreicht: ${label}`,
          body: `Du hast dein Tageslimit von ${Math.round(limit.dailyLimitSec / 60)} Min. für ${label} erreicht.`
        });
      } else if (usedSec >= limit.dailyLimitSec * warnRatio && usedSec < limit.dailyLimitSec && !day.notifiedLimits[warnKey]) {
        day.notifiedLimits[warnKey] = true;
        this.store.scheduleSave();
        const remaining = Math.max(1, Math.round((limit.dailyLimitSec - usedSec) / 60));
        this.onAlert({
          type: 'limit-warning',
          limitId: limit.id,
          title: `Fast am Limit: ${label}`,
          body: `Noch ${remaining} Min. übrig für ${label} heute.`
        });
      }
    }

    // Gentle distraction nudge during active focus session
    if (this.focusActive && currentTick) {
      const cat = currentTick.category;
      if (['social', 'gaming', 'entertainment'].includes(cat)) {
        const now = Date.now();
        if (now - this.lastFocusAlertTs > 120000) {
          this.lastFocusAlertTs = now;
          const label = currentTick.domain || currentTick.proc;
          this.onAlert({
            type: 'focus-distraction',
            title: 'Fokus-Sitzung aktiv',
            body: `${label} zählt als Ablenkung. Bleib im Flow!`
          });
        }
      }
    }
  }
}

module.exports = { LimitsMonitor };
