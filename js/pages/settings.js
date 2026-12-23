/* ============================================================================
   NEST Alerts & Reminders Center + Notification, Profile & Household Settings
   - Distinctive gentle NEST chime preview
   - Browser notification permission request with honest fallback notice
   - Data export (JSON backup), Demo reset & Data deletion
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};
  NEST.pages = NEST.pages || {};

  NEST.pages.alerts = function (container) {
    const ui = NEST.ui;
    const d = NEST.store.loadData();
    const ns = d.notificationSettings || {};
    const live = NEST.notifications.computeActiveAlerts(NEST.state.selectedMonth);
    const history = d.notificationHistory || [];

    container.innerHTML = `
      <div class="stack-lg">
        <div class="page-header">
          <div>
            <h1>Alerts & Reminders</h1>
            <p>Unified reminders for loan EMIs, recurring bills, and 80% / 100% budget thresholds.</p>
          </div>
          <div class="page-actions">
            <button class="btn btn-secondary" id="btn-test-chime">${ui.icon('sound')} Preview NEST Chime</button>
            <button class="btn btn-primary" id="btn-enable-notif">${ui.icon('bell')} Enable Browser Alerts</button>
          </div>
        </div>

        <div class="callout info" style="font-size:0.82rem">
          ${ui.icon('info')}
          <span>Browser notifications appear only when your device and browser grant permission. NEST cannot guarantee alarm-style wake-ups when a browser tab is closed or muted by OS Do Not Disturb settings.</span>
        </div>

        <div class="grid-asym">
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Active Reminders (${live.length})</div>
                <div class="card-subtitle">Generated live from pending EMIs, recurring bills & budget usage</div>
              </div>
            </div>
            <div class="stack-sm">
              ${live.length ? live.map(a => `
                <div class="row-between" style="padding:12px 14px;border-radius:12px;background:var(--bg-subtle);border:1px solid ${a.severity === 'danger' ? 'var(--rose-border)' : a.severity === 'warn' ? 'var(--amber-border)' : 'var(--border-subtle)'};gap:12px;flex-wrap:wrap">
                  <div class="row" style="gap:10px;min-width:0">
                    <span class="stat-icon ${a.severity === 'danger' ? 'rose' : a.severity === 'warn' ? 'amber' : ''}" style="width:34px;height:34px">
                      ${ui.icon(a.type === 'budget' ? 'budget' : a.type === 'loan' ? 'loan' : 'calendar')}
                    </span>
                    <div>
                      <div style="font-weight:620;font-size:0.88rem">${ui.esc(a.title)}</div>
                      <div style="font-size:0.76rem;color:var(--text-tertiary)">${ui.esc(a.subtitle)}</div>
                    </div>
                  </div>
                  <button class="btn btn-secondary btn-sm" onclick="NEST.navigate('${a.actionRoute}')">${ui.esc(a.actionLabel)}</button>
                </div>
              `).join('') : `<div class="empty-state"><p style="margin:0">No active alerts right now — everything looks calm.</p></div>`}
            </div>
          </div>

          <div class="card">
            <div class="card-header"><div class="card-title">Reminder Preferences</div></div>
            <form id="notif-pref-form" class="stack-md">
              <div class="field">
                <label>Remind before due date (days)</label>
                <input name="daysBefore" type="number" min="0" max="14" class="input" value="${ns.daysBefore ?? 3}" />
              </div>
              <div class="field">
                <label>Preferred notification time</label>
                <input name="timeOfDay" type="time" class="input" value="${ns.timeOfDay || '09:00'}" />
              </div>
              <label class="row-between" style="cursor:pointer">
                <span style="font-size:0.86rem">Repeat if payment remains unpaid</span>
                <span class="switch"><input type="checkbox" name="repeatUnpaid" ${ns.repeatUnpaid ? 'checked' : ''} /><span class="switch-track"></span></span>
              </label>
              <label class="row-between" style="cursor:pointer">
                <span style="font-size:0.86rem">Play gentle NEST chime sound</span>
                <span class="switch"><input type="checkbox" name="soundEnabled" ${ns.soundEnabled !== false ? 'checked' : ''} /><span class="switch-track"></span></span>
              </label>
              <button type="submit" class="btn btn-primary">Save Preferences</button>
            </form>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div class="card-title">Notification History</div>
          </div>
          <div class="stack-sm">
            ${history.length ? history.map(h => `
              <div class="row-between" style="padding:10px 0;border-bottom:1px solid #EEF2F4">
                <div>
                  <div style="font-size:0.86rem;font-weight:580">${ui.esc(h.title)}</div>
                  <div style="font-size:0.76rem;color:var(--text-tertiary)">${ui.esc(h.body)}</div>
                </div>
                <span style="font-size:0.74rem;color:var(--text-tertiary);white-space:nowrap">${ui.esc(new Date(h.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }))}</span>
              </div>
            `).join('') : `<p style="font-size:0.84rem;color:var(--text-tertiary)">No past notifications recorded.</p>`}
          </div>
        </div>
      </div>
    `;

    container.querySelector('#btn-test-chime').addEventListener('click', () => NEST.notifications.playNestChime());
    container.querySelector('#btn-enable-notif').addEventListener('click', () => NEST.notifications.requestBrowserPermission());
    container.querySelector('#notif-pref-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      d.notificationSettings = {
        ...ns,
        daysBefore: Number(fd.get('daysBefore')) || 0,
        timeOfDay: fd.get('timeOfDay') || '09:00',
        repeatUnpaid: fd.get('repeatUnpaid') === 'on',
        soundEnabled: fd.get('soundEnabled') === 'on'
      };
      NEST.store.saveData();
      ui.toast('Notification preferences saved.', 'sage');
    });
  };

  NEST.pages.settings = function (container) {
    const ui = NEST.ui;
    const acc = NEST.auth.getCurrentAccount();
    const hh = NEST.store.getHouseholdSettings();
    const isAdmin = NEST.auth.isAdmin();

    container.innerHTML = `
      <div class="stack-lg">
        <div class="page-header">
          <div>
            <h1>Settings</h1>
            <p>Manage your profile, security, household preferences, backups and data privacy.</p>
          </div>
        </div>

        <div class="grid-2">
          <div class="card">
            <div class="card-header"><div class="card-title">Profile & Security</div></div>
            <div class="row" style="gap:14px;margin-bottom:18px">
              ${ui.renderAvatar(NEST.store.getMemberById(acc?.memberId)?.avatar || 'arjun', acc?.name, 'lg')}
              <div>
                <div style="font-weight:680;font-size:1.05rem">${ui.esc(acc?.name)}</div>
                <div style="font-size:0.82rem;color:var(--text-tertiary)">${ui.esc(acc?.email)}</div>
                <span class="badge badge-blue" style="margin-top:4px">${isAdmin ? 'Household Administrator' : 'Household Member'}</span>
              </div>
            </div>

            <label class="row-between" style="padding:12px 14px;border-radius:12px;background:var(--bg-subtle);border:1px solid var(--border-subtle);cursor:pointer;margin-bottom:16px">
              <div>
                <div style="font-size:0.86rem;font-weight:600">Two-step verification (MFA demo)</div>
                <div style="font-size:0.74rem;color:var(--text-tertiary)">Prompts for 6-digit code (<code>246810</code>) on password sign-in</div>
              </div>
              <span class="switch"><input type="checkbox" id="mfa-toggle" ${acc?.mfaEnabled ? 'checked' : ''} /><span class="switch-track"></span></span>
            </label>

            <form id="pw-form" class="stack-sm">
              <div class="field">
                <label>Current password</label>
                <input name="cur" type="password" class="input" required />
              </div>
              <div class="field">
                <label>New password</label>
                <input name="next" type="password" class="input" minlength="6" placeholder="Min. 6 characters" required />
              </div>
              <button type="submit" class="btn btn-secondary">Update Password</button>
            </form>
          </div>

          <div class="card">
            <div class="card-header"><div class="card-title">Household Settings</div></div>
            <form id="hh-form" class="stack-md">
              <div class="field">
                <label>Household name</label>
                <input name="householdName" class="input" value="${ui.esc(hh.householdName)}" ${isAdmin ? '' : 'disabled'} required />
              </div>
              <div class="field">
                <label>Display currency</label>
                <select name="currency" class="select" ${isAdmin ? '' : 'disabled'}>
                  ${Object.entries(ui.CURRENCIES).map(([code, meta]) => `<option value="${code}" ${hh.currency === code ? 'selected' : ''}>${ui.esc(meta.name)}</option>`).join('')}
                </select>
              </div>
              ${isAdmin ? `<button type="submit" class="btn btn-primary">Save Household Settings</button>` : `<p style="font-size:0.8rem;color:var(--text-tertiary)">Only the Household Administrator can change household settings.</p>`}
            </form>

            <div style="border-top:1px solid var(--border-subtle);margin-top:20px;padding-top:16px">
              <div style="font-size:0.84rem;font-weight:650;margin-bottom:8px">Backup, Export & Data Controls</div>
              <div class="row-wrap" style="gap:8px">
                <button class="btn btn-secondary btn-sm" id="btn-backup-json">${ui.icon('download')} Export JSON Backup</button>
                ${hh.isDemo && isAdmin ? `<button class="btn btn-secondary btn-sm" id="btn-reset-demo">Reset Sample Data</button>` : ''}
                ${isAdmin ? `<button class="btn btn-danger btn-sm" id="btn-delete-hh">${ui.icon('trash')} Delete Household Data</button>` : ''}
              </div>
              <p style="font-size:0.74rem;color:var(--text-tertiary);margin-top:10px;line-height:1.45">
                NEST keeps records strictly separated per household. No security claim is made without independent production security testing; see <code>docs/schema.sql</code> for the recommended PostgreSQL RLS backend.
              </p>
            </div>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#mfa-toggle').addEventListener('change', (e) => {
      NEST.auth.updateAccountMfa(acc.id, e.target.checked);
      ui.toast(e.target.checked ? 'MFA demo enabled for password login.' : 'MFA disabled.', 'sage');
    });

    container.querySelector('#pw-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await NEST.auth.updatePassword(acc.id, e.target.cur.value, e.target.next.value);
      if (!res.ok) { ui.toast(res.error, 'rose'); return; }
      e.target.reset();
      ui.toast('Password updated securely.', 'sage');
    });

    const hhForm = container.querySelector('#hh-form');
    if (isAdmin) {
      hhForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        NEST.store.updateHouseholdSettings({ householdName: fd.get('householdName').trim(), currency: fd.get('currency') });
        ui.toast('Household settings saved.', 'sage');
        NEST.refresh();
      });
    }

    container.querySelector('#btn-backup-json').addEventListener('click', () => {
      const json = NEST.store.exportAllHouseholdJson();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `NEST-Backup-${hh.householdId}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      ui.toast('JSON backup downloaded.', 'sage');
    });

    const resetBtn = container.querySelector('#btn-reset-demo');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        ui.confirmDialog({
          title: 'Reset Sample Demo Data?',
          message: 'Restore the original Sharma Family demonstration dataset?',
          confirmLabel: 'Reset Demo',
          onConfirm: () => {
            NEST.store.resetDemoHousehold();
            ui.toast('Sample household restored.', 'sage');
            NEST.refresh();
          }
        });
      });
    }

    const delBtn = container.querySelector('#btn-delete-hh');
    if (delBtn) {
      delBtn.addEventListener('click', () => {
        ui.confirmDialog({
          title: 'Delete Household Data?',
          message: 'This permanently deletes local financial records for this household and signs you out. Export a backup first if needed.',
          confirmLabel: 'Delete Permanently',
          tone: 'danger',
          onConfirm: () => {
            NEST.store.deleteHouseholdData();
            NEST.auth.logout();
            NEST.boot();
          }
        });
      });
    }
  };
})();

