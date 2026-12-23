/* ============================================================================
   NEST Main Application Shell & Router
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};

  NEST.state = {
    route: 'dashboard',
    selectedMonth: '2026-12',
    privacyMasked: false
  };

  const NAV_GROUPS = [
    {
      label: 'OVERVIEW',
      items: [
        { route: 'dashboard', label: 'Dashboard', icon: 'home' },
        { route: 'overview', label: 'Financial Overview & Reports', icon: 'overview', perm: 'viewReports' }
      ]
    },
    {
      label: 'FINANCES',
      items: [
        { route: 'income', label: 'Income', icon: 'income', perm: 'viewIncome' },
        { route: 'expenses', label: 'Expenses', icon: 'expense', perm: 'viewExpenses' },
        { route: 'recurring', label: 'Recurring Payments', icon: 'recurring' },
        { route: 'loans', label: 'Loans', icon: 'loan', perm: 'viewLoans' },
        { route: 'savings', label: 'Savings Goals', icon: 'savings', perm: 'viewSavings' }
      ]
    },
    {
      label: 'HOUSEHOLD',
      items: [
        { route: 'family', label: 'Family Members', icon: 'family' }
      ]
    }
  ];

  const PAGE_META = {
    dashboard: { title: 'Dashboard', subtitle: 'Monthly summary & upcoming items' },
    income: { title: 'Income', subtitle: 'Monthly & daily household income' },
    expenses: { title: 'Expenses', subtitle: 'Transactions & smart bill linking' },
    recurring: { title: 'Recurring Payments', subtitle: 'Pending & completed scheduled bills' },
    loans: { title: 'Loans', subtitle: 'Balances, EMIs & payment history' },
    savings: { title: 'Savings Goals', subtitle: 'Household & individual goals' },
    overview: { title: 'Financial Overview & Reports', subtitle: 'Analytics, charts, PDF & Excel exports' },
    family: { title: 'Family Members', subtitle: 'Profiles, avatars & permissions' },
    alerts: { title: 'Alerts & Reminders', subtitle: 'Upcoming bills & EMI reminders' },
    settings: { title: 'Settings', subtitle: 'Profile, household & backups' }
  };

  function closeMobileDrawer() {
    const sb = document.querySelector('.sidebar');
    const bd = document.querySelector('.sidebar-backdrop');
    if (sb) sb.classList.remove('open');
    if (bd) bd.classList.remove('open');
  }

  function navigate(route) {
    if (route === 'reports') route = 'overview';
    if (route === 'permissions') {
      NEST.pages.familyTab = 'permissions';
      route = 'family';
    }
    NEST.state.route = route;
    closeMobileDrawer();
    window.scrollTo({ top: 0, behavior: 'instant' });
    renderShell();
  }

  function refresh() {
    renderShell();
  }

  function renderShell() {
    const root = document.getElementById('app');
    const sess = NEST.auth.getSession();
    if (!sess) {
      NEST.pages.auth(root, 'login');
      return;
    }

    const ui = NEST.ui;
    const hh = NEST.store.getHouseholdSettings();
    const curMember = NEST.store.getMemberById(sess.memberId);
    const months = NEST.store.getAvailableMonths();
    const alerts = NEST.notifications.computeActiveAlerts(NEST.state.selectedMonth);
    const dangerCount = alerts.filter(a => a.severity === 'danger').length;
    const pageMeta = PAGE_META[NEST.state.route] || PAGE_META.dashboard;
    const hhAccounts = NEST.auth.getHouseholdAccounts(sess.householdId);

    root.innerHTML = `
      <div class="app-shell">
        <div class="sidebar-backdrop" id="sidebar-backdrop"></div>
        <aside class="sidebar" id="sidebar" aria-label="Main navigation">
          <div class="sidebar-brand" onclick="NEST.navigate('dashboard')">
            <div class="sidebar-brand-mark">${ui.icon('nestLogo')}</div>
            <div class="sidebar-brand-text">
              <span class="sidebar-brand-name">NEST</span>
              <span class="sidebar-brand-sub">Household Finance</span>
            </div>
          </div>

          ${NAV_GROUPS.map(g => `
            <div class="nav-group">
              <div class="nav-group-label">${g.label}</div>
              ${g.items.map(it => {
                const locked = it.perm && !NEST.auth.can(it.perm);
                return `
                  <button type="button" class="nav-item ${NEST.state.route === it.route ? 'active' : ''}" onclick="NEST.navigate('${it.route}')">
                    <span class="nav-icon">${ui.icon(it.icon)}</span>
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${it.label}</span>
                    ${locked ? `<span class="nav-badge" title="Restricted" style="padding:0 5px">${ui.icon('lock')}</span>` : ''}
                  </button>
                `;
              }).join('')}
            </div>
          `).join('')}

          <div class="sidebar-footer">
            <button type="button" class="nav-item ${NEST.state.route === 'alerts' ? 'active' : ''}" onclick="NEST.navigate('alerts')">
              <span class="nav-icon">${ui.icon('bell')}</span>
              <span>Alerts & Reminders</span>
              ${alerts.length ? `<span class="nav-badge ${dangerCount ? 'danger' : 'warn'}">${alerts.length}</span>` : ''}
            </button>
            <button type="button" class="nav-item ${NEST.state.route === 'settings' ? 'active' : ''}" onclick="NEST.navigate('settings')">
              <span class="nav-icon">${ui.icon('settings')}</span>
              <span>Settings</span>
            </button>

            <div class="sidebar-user-card">
              ${ui.renderAvatar(curMember?.avatar || 'arjun', sess.name, 'sm')}
              <div class="sidebar-user-info">
                <div class="sidebar-user-name">${ui.esc(curMember?.name || sess.name)}</div>
                <div class="sidebar-user-role">${sess.isAdmin ? 'Household Admin' : ui.esc(curMember?.relationship || 'Member')}</div>
              </div>
              <button type="button" class="btn-icon-sm" id="btn-logout" title="Sign out">${ui.icon('logout')}</button>
            </div>
          </div>
        </aside>

        <div class="main-area">
          <header class="topbar">
            <div class="topbar-left">
              <button type="button" class="mobile-menu-btn" id="mobile-menu-btn" aria-label="Open menu">${ui.icon('menu')}</button>
              <div class="topbar-title-wrap">
                <div class="topbar-title">${ui.esc(pageMeta.title)}</div>
                <div class="topbar-subtitle">${ui.esc(hh.householdName)} · ${ui.esc(pageMeta.subtitle)}</div>
              </div>
            </div>

            <div class="topbar-right">
              ${hh.isDemo ? `<span class="demo-pill" title="Demonstration workspace with sample data"><span class="demo-dot"></span>Sample Data</span>` : ''}

              <div class="month-picker-wrap" aria-label="Select month">
                <button type="button" class="month-step-btn" id="month-prev" title="Previous month">${ui.icon('chevLeft')}</button>
                <select class="month-select" id="global-month-select">
                  ${months.map(m => `<option value="${m}" ${m === NEST.state.selectedMonth ? 'selected' : ''}>${ui.formatMonthShort(m)}</option>`).join('')}
                </select>
                <button type="button" class="month-step-btn" id="month-next" title="Next month">${ui.icon('chevRight')}</button>
              </div>

              <button type="button" class="btn-icon ${NEST.state.privacyMasked ? 'active' : ''}" id="btn-privacy-toggle"
                title="${NEST.state.privacyMasked ? 'Reveal financial figures' : 'Hide financial figures (privacy mask)'}"
                aria-label="Toggle privacy mask">
                ${ui.icon(NEST.state.privacyMasked ? 'eyeOff' : 'eye')}
              </button>

              <button type="button" class="btn-icon" onclick="NEST.navigate('alerts')" title="Alerts & Reminders" aria-label="Alerts & Reminders">
                ${ui.icon('bell')}
                ${alerts.length ? `<span class="icon-badge-dot" style="background:${dangerCount ? 'var(--rose)' : 'var(--amber)'}"></span>` : ''}
              </button>

              <div class="dropdown">
                <button type="button" id="profile-menu-btn" style="border:none;background:transparent;padding:0;border-radius:50%;display:grid;place-items:center" title="Switch account or settings">
                  ${ui.renderAvatar(curMember?.avatar || 'arjun', sess.name, 'sm')}
                </button>
                <div class="dropdown-menu" id="profile-dropdown" style="display:none">
                  <div class="dropdown-label">Signed in as</div>
                  <div style="padding:4px 10px 8px;font-size:0.82rem">
                    <strong>${ui.esc(sess.name)}</strong>
                    <div style="font-size:0.74rem;color:var(--text-tertiary)">${ui.esc(sess.email)}</div>
                  </div>
                  ${hhAccounts.length > 1 ? `
                    <div class="dropdown-sep"></div>
                    <div class="dropdown-label">Switch member view</div>
                    ${hhAccounts.map(a => {
                      const am = NEST.store.getMemberById(a.memberId);
                      return `<button type="button" class="dropdown-item" data-dd-switch="${a.id}">
                        ${ui.renderAvatar(am?.avatar || 'arjun', a.name, 'xs')}
                        <span>${ui.esc(am?.name || a.name)} ${a.isAdmin ? '<span style="color:var(--text-tertiary);font-size:0.74rem">(Admin)</span>' : ''}</span>
                      </button>`;
                    }).join('')}
                  ` : ''}
                  <div class="dropdown-sep"></div>
                  <button type="button" class="dropdown-item" onclick="NEST.navigate('settings')">${ui.icon('settings')}<span>Settings</span></button>
                  <button type="button" class="dropdown-item" id="dd-logout">${ui.icon('logout')}<span>Sign out</span></button>
                </div>
              </div>
            </div>
          </header>

          <main class="page-content" id="page-content"></main>
        </div>
      </div>
    `;

    // Wire shell controls
    document.getElementById('mobile-menu-btn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.add('open');
      document.getElementById('sidebar-backdrop').classList.add('open');
    });
    document.getElementById('sidebar-backdrop').addEventListener('click', closeMobileDrawer);

    document.getElementById('global-month-select').addEventListener('change', (e) => {
      NEST.state.selectedMonth = e.target.value;
      renderShell();
    });
    document.getElementById('month-prev').addEventListener('click', () => {
      NEST.state.selectedMonth = ui.shiftMonth(NEST.state.selectedMonth, -1);
      renderShell();
    });
    document.getElementById('month-next').addEventListener('click', () => {
      NEST.state.selectedMonth = ui.shiftMonth(NEST.state.selectedMonth, 1);
      renderShell();
    });

    document.getElementById('btn-privacy-toggle').addEventListener('click', () => {
      NEST.state.privacyMasked = !NEST.state.privacyMasked;
      ui.toast(NEST.state.privacyMasked ? 'Privacy mask enabled — figures hidden.' : 'Financial figures revealed.', 'default');
      renderShell();
    });

    const doLogout = async () => {
      await NEST.auth.logout();
      NEST.state.route = 'dashboard';
      boot();
    };
    document.getElementById('btn-logout').addEventListener('click', doLogout);
    document.getElementById('dd-logout').addEventListener('click', doLogout);

    const ddBtn = document.getElementById('profile-menu-btn');
    const ddMenu = document.getElementById('profile-dropdown');
    if (window._nestDropdownCloser) {
      document.removeEventListener('click', window._nestDropdownCloser);
    }
    window._nestDropdownCloser = (ev) => {
      if (ddMenu && !ddMenu.contains(ev.target) && !ddBtn.contains(ev.target)) {
        ddMenu.style.display = 'none';
      }
    };
    ddBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      ddMenu.style.display = ddMenu.style.display === 'none' ? 'block' : 'none';
    });
    document.addEventListener('click', window._nestDropdownCloser);

    ddMenu.querySelectorAll('[data-dd-switch]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const res = await NEST.auth.quickDemoLogin(btn.dataset.ddSwitch);
        if (res.ok) {
          ui.toast(`Switched to ${res.account.name}.`, 'sage');
          renderShell();
        }
      });
    });

    // Render active page
    const pageContent = document.getElementById('page-content');
    const renderer = NEST.pages[NEST.state.route] || NEST.pages.dashboard;
    renderer(pageContent);
  }

  function onSignedIn() {
    const hh = NEST.store.getHouseholdSettings();
    NEST.state.selectedMonth = hh.defaultMonth || '2026-12';
    NEST.state.route = 'dashboard';
    renderShell();
  }

  let authListenerBound = false;

  async function boot() {
    if (NEST.sb && !authListenerBound) {
      authListenerBound = true;
      NEST.sb.auth.onAuthStateChange((event) => {
        if (event === 'PASSWORD_RECOVERY') {
          NEST.auth.setRecoveryMode(true);
          NEST.pages.auth(document.getElementById('app'), 'login');
        }
      });
    }

    const sess = await NEST.auth.restoreSession();
    const root = document.getElementById('app');
    if (NEST.auth.isRecoveryMode()) {
      NEST.pages.auth(root, 'login');
      return;
    }
    if (sess) {
      renderShell();
    } else {
      NEST.pages.auth(root, 'login');
    }
  }

  NEST.navigate = navigate;
  NEST.refresh = refresh;
  NEST.onSignedIn = onSignedIn;
  NEST.boot = boot;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();

