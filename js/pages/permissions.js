/* ============================================================================
   NEST Access & Permissions
   - Per-member, per-section permission toggles enforced at the data layer!
   - Manage member login access (create/suspend) independently from membership
   - Quick demo session switcher to verify real permission gating
   - Audit log of privileged actions
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};
  NEST.pages = NEST.pages || {};

  function openCreateLoginModal(member) {
    const ui = NEST.ui;
    ui.openModal({
      title: `Create Login for ${member.name}`,
      subtitle: 'Grant optional sign-in access. Permissions remain configurable below.',
      size: 'sm',
      bodyHtml: `
        <form id="create-login-form" class="stack-sm">
          <div class="field">
            <label>Email address</label>
            <input name="email" type="email" class="input" placeholder="${member.name.toLowerCase()}@nest-demo.local" required />
          </div>
          <div class="field">
            <label>Temporary password</label>
            <input name="password" type="password" class="input" minlength="6" value="nest1234" required />
            <span class="field-hint">Stored as a salted SHA-256 hash. Ask the member to change it on first sign in.</span>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="create-login-form" class="btn btn-primary">Enable Login Access</button>
      `,
      onMount: (el) => {
        el.querySelector('#create-login-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const res = await NEST.auth.createMemberLogin(member, fd.get('email'), fd.get('password'));
          if (!res.ok) { ui.toast(res.error, 'rose'); return; }
          member.hasLogin = true;
          member.loginStatus = 'active';
          member.email = fd.get('email').trim();
          NEST.store.saveData();
          ui.closeModal();
          ui.toast(`Login enabled for ${member.name}.`, 'sage');
          NEST.refresh();
        });
      }
    });
  }

  NEST.pages.permissions = function (container) {
    const ui = NEST.ui;
    const members = NEST.store.getMembers();
    const isAdmin = NEST.auth.isAdmin();
    const hhId = NEST.store.getActiveHouseholdId();
    const auditLogs = NEST.auth.getAuditLogs(hhId).slice(0, 12);
    const permKeys = NEST.auth.PERMISSION_KEYS;
    const nonAdminMembers = members.filter(m => !m.isAdmin);
    const demoAccounts = NEST.auth.getHouseholdAccounts(hhId);

    container.innerHTML = `
      <div class="stack-lg">
        <div class="page-header">
          <div>
            <h1>Access & Permissions</h1>
            <p>Control who can view, add, or edit each section. Private records stay hidden even from household members.</p>
          </div>
          ${isAdmin ? `<span class="badge badge-dark">${ui.icon('shield')} Household Administrator</span>` : `<span class="badge">${ui.icon('lock')} Read-only view</span>`}
        </div>

        <div class="callout info">
          ${ui.icon('shield')}
          <div>
            <strong>Security Architecture Note:</strong> Permissions are enforced in <code>NEST.store</code> selectors before data reaches charts, tables, or reports — never just hidden in buttons.
            In this offline-ready browser build, household isolation uses scoped local storage and salted SHA-256 hashes; for production deployment with true server-side authorisation and encryption at rest, use the companion PostgreSQL Row-Level Security schema in <code>docs/schema.sql</code>.
          </div>
        </div>

        ${demoAccounts.length > 1 ? `
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Preview as Household Member</div>
                <div class="card-subtitle">Switch active session to experience real permission gating across pages, charts & reports</div>
              </div>
            </div>
            <div class="demo-user-pills">
              ${demoAccounts.map(acc => {
                const m = NEST.store.getMemberById(acc.memberId);
                const isCur = acc.id === NEST.auth.getCurrentAccount()?.id;
                return `
                  <button type="button" class="demo-user-pill" data-switch-acc="${acc.id}" style="${isCur ? 'border-color:var(--blue-deep);background:#E3ECF1' : ''}">
                    <img src="${ui.avatarSrc(m?.avatar || 'arjun')}" alt="${ui.esc(acc.name)}" />
                    <span>${ui.esc(m?.name || acc.name)} <span style="color:var(--text-tertiary);font-weight:400">${acc.isAdmin ? '(Admin)' : '(Member)'}${isCur ? ' · Active' : ''}</span></span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>
        ` : ''}

        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Login Account Status</div>
              <div class="card-subtitle">Family membership does not automatically grant login access</div>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Family Member</th><th>Role</th><th>Login Status</th><th class="num">Action</th></tr></thead>
              <tbody>
                ${members.map(m => `
                  <tr>
                    <td>${ui.renderMemberChip(m, 'sm', m.email || 'Tracking only')}</td>
                    <td><span class="badge ${m.isAdmin ? 'badge-dark' : ''}">${m.isAdmin ? 'Household Admin' : ui.esc(m.relationship)}</span></td>
                    <td>
                      <span class="badge ${m.loginStatus === 'active' ? 'badge-sage' : m.loginStatus === 'suspended' ? 'badge-rose' : ''}">
                        ${m.loginStatus === 'active' ? 'Active' : m.loginStatus === 'suspended' ? 'Suspended' : 'No login'}
                      </span>
                    </td>
                    <td class="num">
                      ${!isAdmin || m.isAdmin ? '<span style="font-size:0.78rem;color:var(--text-tertiary)">—</span>' : (
                        !m.hasLogin
                          ? `<button class="btn btn-secondary btn-sm" data-create-login="${m.id}">Create Login</button>`
                          : `<button class="btn btn-ghost btn-sm" data-toggle-login="${m.id}">${m.loginStatus === 'active' ? 'Suspend' : 'Reactivate'}</button>`
                      )}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Section Permission Matrix</div>
              <div class="card-subtitle">Household Administrators always retain full control. Toggle permissions for individual members below.</div>
            </div>
          </div>
          ${nonAdminMembers.length ? `
            <div class="table-wrap">
              <table class="data-table perm-table">
                <thead>
                  <tr>
                    <th>Permission</th>
                    ${nonAdminMembers.map(m => `
                      <th>
                        <div style="display:flex;flex-direction:column;align-items:center;gap:4px">
                          ${ui.renderAvatar(m.avatar, m.name, 'sm')}
                          <span>${ui.esc(m.name)}</span>
                        </div>
                      </th>
                    `).join('')}
                  </tr>
                </thead>
                <tbody>
                  ${permKeys.map(pk => `
                    <tr>
                      <td>
                        <div style="font-weight:580">${ui.esc(pk.label)}</div>
                        <div style="font-size:0.72rem;color:var(--text-tertiary)">${ui.esc(pk.group)}</div>
                      </td>
                      ${nonAdminMembers.map(m => {
                        const checked = !!(m.permissions && m.permissions[pk.key]);
                        return `
                          <td>
                            <label class="switch" title="${ui.esc(pk.label)} for ${ui.esc(m.name)}">
                              <input type="checkbox" data-perm="${m.id}|${pk.key}" ${checked ? 'checked' : ''} ${isAdmin ? '' : 'disabled'} />
                              <span class="switch-track"></span>
                            </label>
                          </td>
                        `;
                      }).join('')}
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : `<p style="font-size:0.86rem;color:var(--text-tertiary)">Add additional family members to configure per-member permissions.</p>`}
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Audit Log (Privileged Actions)</div>
              <div class="card-subtitle">Recent sign-ins, permission changes, report downloads & settings updates</div>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Details</th></tr></thead>
              <tbody>
                ${auditLogs.length ? auditLogs.map(a => `
                  <tr>
                    <td style="white-space:nowrap;font-size:0.78rem;color:var(--text-tertiary)">${ui.esc(new Date(a.at).toLocaleString('en-IN'))}</td>
                    <td><strong>${ui.esc(a.actor)}</strong></td>
                    <td>${ui.esc(a.action)}</td>
                    <td style="font-size:0.8rem;color:var(--text-secondary)">${ui.esc(a.target || '—')}</td>
                  </tr>
                `).join('') : `<tr><td colspan="4" style="text-align:center;color:var(--text-tertiary)">No audit events recorded yet.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-switch-acc]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const res = await NEST.auth.quickDemoLogin(btn.dataset.switchAcc);
        if (res.ok) {
          ui.toast(`Switched session to ${res.account.name}.`, 'sage');
          NEST.refresh();
        }
      });
    });

    container.querySelectorAll('[data-create-login]').forEach(btn => {
      btn.addEventListener('click', () => {
        const m = NEST.store.getMemberById(btn.dataset.createLogin);
        if (m) openCreateLoginModal(m);
      });
    });

    container.querySelectorAll('[data-toggle-login]').forEach(btn => {
      btn.addEventListener('click', () => {
        const m = NEST.store.getMemberById(btn.dataset.toggleLogin);
        if (!m) return;
        const next = m.loginStatus === 'active' ? 'suspended' : 'active';
        m.loginStatus = next;
        NEST.auth.updateMemberLoginStatus(m.id, next);
        NEST.store.saveData();
        ui.toast(`${m.name}'s login ${next}.`, 'sage');
        NEST.refresh();
      });
    });

    container.querySelectorAll('[data-perm]').forEach(chk => {
      chk.addEventListener('change', (e) => {
        const [mid, key] = e.target.dataset.perm.split('|');
        const m = NEST.store.getMemberById(mid);
        if (!m) return;
        m.permissions = m.permissions || {};
        m.permissions[key] = e.target.checked;
        NEST.store.saveData();
        NEST.auth.logAudit(hhId, NEST.auth.getCurrentAccount()?.name || 'Admin', `Updated ${key} permission to ${e.target.checked}`, m.name);
        ui.toast(`Permission updated for ${m.name}.`, 'sage');
      });
    });
  };
})();

