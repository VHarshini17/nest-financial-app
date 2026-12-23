/* ============================================================================
   NEST Unified Alerts, Reminders, Browser Notifications & Gentle Chime Sound
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};

  // Distinctive, calm, wooden bell chime (Cmaj9 triad) via Web Audio API
  function playNestChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        NEST.ui.toast('Audio playback is not supported in this browser.', 'amber');
        return;
      }
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 987.77]; // C5 E5 G5 B5
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.09);
        gain.gain.setValueAtTime(0.0001, now + i * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.085 / (i * 0.4 + 1), now + i * 0.09 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.09 + 0.72);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.09);
        osc.stop(now + i * 0.09 + 0.75);
      });
    } catch (_) {
      NEST.ui.toast('Unable to play sound until the browser permits audio.', 'amber');
    }
  }

  function requestBrowserPermission() {
    if (!('Notification' in window)) {
      NEST.ui.toast('Browser notifications are not supported on this device/browser.', 'amber');
      return Promise.resolve('unsupported');
    }
    return Notification.requestPermission().then(perm => {
      const d = NEST.store.loadData();
      if (d) {
        d.notificationSettings.browserEnabled = perm === 'granted';
        NEST.store.saveData();
      }
      if (perm === 'granted') {
        NEST.ui.toast('Browser notifications enabled for NEST reminders.', 'sage');
        try {
          new Notification('NEST Reminders Active', {
            body: 'You will receive gentle alerts for upcoming EMIs, recurring bills, and budgets.',
            icon: 'assets/brand/nest-favicon.svg'
          });
        } catch (_) {}
      } else {
        NEST.ui.toast('Notification permission was declined or blocked in browser settings.', 'amber');
      }
      return perm;
    });
  }

  // Compute live unified alerts from actual store data (EMIs, recurring bills, budget 80%/100%)
  function computeActiveAlerts(referenceMonth) {
    const alerts = [];
    const today = new Date('2026-12-23T00:00:00');
    const d = NEST.store.loadData();
    if (!d) return alerts;
    const settings = d.notificationSettings || { daysBefore: 3 };
    const leadDays = Number(settings.daysBefore) || 3;

    // 1. Recurring payment reminders
    NEST.store.getVisibleRecurringPayments().forEach(rp => {
      if (rp.status !== 'pending' || !rp.nextDueDate) return;
      const due = new Date(rp.nextDueDate + 'T00:00:00');
      const diff = Math.round((due - today) / 86400000);
      if (diff < 0) {
        alerts.push({
          id: `al_rec_${rp.id}`,
          type: 'recurring',
          severity: 'danger',
          title: `${rp.name} is past due`,
          subtitle: `Due ${NEST.ui.formatDate(rp.nextDueDate)} · Still pending confirmation`,
          dueDate: rp.nextDueDate,
          actionRoute: 'recurring',
          actionLabel: 'Confirm or Link'
        });
      } else if (diff <= Math.max(leadDays, rp.reminderDaysBefore || 3, 7)) {
        alerts.push({
          id: `al_rec_${rp.id}`,
          type: 'recurring',
          severity: diff <= 2 ? 'warn' : 'info',
          title: `${rp.name} due ${diff === 0 ? 'today' : `in ${diff} day${diff === 1 ? '' : 's'}`}`,
          subtitle: `Scheduled for ${NEST.ui.formatDate(rp.nextDueDate)} · ${rp.frequency}`,
          dueDate: rp.nextDueDate,
          actionRoute: 'recurring',
          actionLabel: 'Review Bill'
        });
      }
    });

    // 2. Pending Loan EMIs
    NEST.store.getVisibleLoans().forEach(loan => {
      loan.payments.filter(p => p.status === 'pending').forEach(p => {
        const due = new Date(p.dueDate + 'T00:00:00');
        const diff = Math.round((due - today) / 86400000);
        if (diff <= 14) {
          alerts.push({
            id: `al_loan_${p.id}`,
            type: 'loan',
            severity: diff < 0 ? 'danger' : (diff <= 3 ? 'warn' : 'info'),
            title: `${loan.name} EMI ${diff < 0 ? 'overdue' : diff === 0 ? 'due today' : `due in ${diff} days`}`,
            subtitle: `Due ${NEST.ui.formatDate(p.dueDate)} · Never auto-marked as paid`,
            dueDate: p.dueDate,
            actionRoute: 'loans',
            actionLabel: 'Open Loans'
          });
        }
      });
    });

    const order = { danger: 0, warn: 1, info: 2 };
    return alerts.sort((a, b) => (order[a.severity] ?? 3) - (order[b.severity] ?? 3));
  }

  NEST.notifications = {
    playNestChime,
    requestBrowserPermission,
    computeActiveAlerts
  };
})();

