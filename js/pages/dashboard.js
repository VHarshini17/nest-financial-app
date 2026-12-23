/* ============================================================================
   NEST Homepage / Landing Dashboard
   STRICT PRIVACY DESIGN: Does NOT show exact household income, expense totals,
   bank details, or sensitive financial figures directly on the homepage.
   Calm, navigation-focused hub with reminders, activity & quick actions.
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};
  NEST.pages = NEST.pages || {};

  NEST.pages.dashboard = function (container) {
    const ui = NEST.ui;
    const month = NEST.state.selectedMonth;
    const hh = NEST.store.getHouseholdSettings();
    const curMember = NEST.store.getMemberById(NEST.auth.getCurrentMemberId());
    const members = NEST.store.getMembers();
    const data = NEST.store.loadData();

    const firstName = curMember ? curMember.name : (NEST.auth.getCurrentAccount()?.name?.split(' ')[0] || 'Welcome');
    const alerts = NEST.notifications.computeActiveAlerts(month);
    const pendingRec = NEST.store.getVisibleRecurringPayments().filter(r => r.status === 'pending');
    const pendingEmis = NEST.store.getVisibleLoans().reduce((sum, l) => sum + l.payments.filter(p => p.status === 'pending').length, 0);
    const incomeCount = NEST.auth.can('viewIncome') ? NEST.store.getVisibleIncome({ month }).length : null;
    const expenseCount = NEST.auth.can('viewExpenses') ? NEST.store.getVisibleExpenses({ month }).length : null;
    const goalCount = NEST.auth.can('viewSavings') ? NEST.store.getVisibleSavingsGoals().length : null;
    const invCount = NEST.auth.can('viewInvestments') ? NEST.store.getVisibleInvestments().length : null;

    const activity = (data.activityLog || []).slice(0, 6);

    const quickCards = [
      { route: 'income', icon: 'income', title: 'Income', desc: 'Track recurring salaries & one-time inflows separately from expected entries.', meta: incomeCount !== null ? `${incomeCount} records in ${ui.formatMonthShort(month)}` : 'Restricted access', allowed: NEST.auth.can('viewIncome') },
      { route: 'expenses', icon: 'expense', title: 'Expenses', desc: 'Log household spending, who paid, who it is for, and smart-link bills.', meta: expenseCount !== null ? `${expenseCount} transactions` : 'Restricted access', allowed: NEST.auth.can('viewExpenses') },
      { route: 'budgets', icon: 'budget', title: 'Budgets', desc: 'Monitor overall, category and member-wise spending limits with alerts.', meta: NEST.auth.can('viewBudgets') ? 'View utilisation status' : 'Restricted access', allowed: NEST.auth.can('viewBudgets') },
      { route: 'recurring', icon: 'recurring', title: 'Recurring Payments', desc: 'Manage bills, utilities & subscriptions — confirm paid only when cleared.', meta: `${pendingRec.length} pending confirmation`, allowed: true },
      { route: 'loans', icon: 'loan', title: 'Loans & EMIs', desc: 'Track outstanding balances, repayment history and upcoming EMI dates.', meta: NEST.auth.can('viewLoans') ? `${pendingEmis} pending EMI${pendingEmis === 1 ? '' : 's'}` : 'Restricted access', allowed: NEST.auth.can('viewLoans') },
      { route: 'savings', icon: 'savings', title: 'Savings Goals', desc: 'Track household and personal goals separately from ordinary expenses.', meta: goalCount !== null ? `${goalCount} active goals` : 'Restricted access', allowed: NEST.auth.can('viewSavings') },
      { route: 'investments', icon: 'invest', title: 'Investments', desc: 'Manual tracking for mutual funds, FDs, stocks, gold & property.', meta: invCount !== null ? `${invCount} tracked holdings` : 'Restricted access', allowed: NEST.auth.can('viewInvestments') },
      { route: 'overview', icon: 'overview', title: 'Financial Overview', desc: 'Explore interactive charts, category analysis, trends and period comparisons.', meta: NEST.auth.can('viewReports') ? 'Open statistical dashboard' : 'Restricted access', allowed: NEST.auth.can('viewReports') }
    ];

    container.innerHTML = `
      <div class="stack-lg">
        <section class="welcome-hero">
          <div class="welcome-hero-copy">
            <span class="welcome-kicker">${ui.icon('calendar')} ${ui.esc(ui.formatMonth(month))} · ${ui.esc(hh.householdName)}</span>
            <h1>Welcome home, ${ui.esc(firstName)}</h1>
            <p>
              Your calm space to organise household finances together. Exact totals and sensitive figures are intentionally kept off this homepage — open any section when you need details.
            </p>
            <div class="row-wrap">
              ${NEST.auth.can('addExpenses') ? `<button class="btn btn-primary" data-quick-action="add-expense">${ui.icon('plus')} Add Expense</button>` : ''}
              ${NEST.auth.can('addIncome') ? `<button class="btn btn-secondary" data-quick-action="add-income">${ui.icon('plus')} Record Income</button>` : ''}
              ${NEST.auth.can('viewReports') ? `<button class="btn btn-secondary" onclick="NEST.navigate('overview')">${ui.icon('overview')} Open Financial Overview</button>` : ''}
            </div>
          </div>
          <div class="welcome-hero-art">
            <button type="button" class="welcome-family-strip" onclick="NEST.navigate('family')" style="cursor:pointer" title="View Family Members">
              <div class="avatar-stack">
                ${members.slice(0, 5).map(m => ui.renderAvatar(m.avatar, m.name, 'sm')).join('')}
              </div>
              <div style="text-align:left">
                <div style="font-size:0.8rem;font-weight:650;color:var(--text-primary)">${members.length} Family Members</div>
                <div style="font-size:0.7rem;color:var(--text-tertiary)">Manage profiles & access</div>
              </div>
            </button>
            <div style="display:flex;align-items:center;gap:8px;font-size:0.76rem;color:var(--text-tertiary)">
              ${ui.icon('shield')}
              <span>${NEST.state.privacyMasked ? 'Privacy mask is ON across all pages' : 'Privacy mask available in the top bar'}</span>
            </div>
          </div>
        </section>

        ${hh.isDemo ? `
          <div class="callout info">
            ${ui.icon('info')}
            <div>
              <strong>Demonstration Workspace:</strong> You are exploring NEST with clearly labelled sample data for the Sharma Family (Jul–Dec 2026). Use the profile switcher in the sidebar or top bar to test permissions as <strong>Arjun (Admin)</strong>, <strong>Meera (Spouse)</strong>, or <strong>Vihaan (Limited)</strong>.
            </div>
          </div>
        ` : ''}

        <section>
          <div class="row-between" style="margin-bottom:12px">
            <h3 style="font-size:1.02rem">Quick Navigation</h3>
            <span style="font-size:0.78rem;color:var(--text-tertiary)">Financial figures stay private until opened</span>
          </div>
          <div class="grid-4">
            ${quickCards.map(c => `
              <button type="button" class="quick-nav-card" onclick="NEST.navigate('${c.route}')" style="${c.allowed ? '' : 'opacity:0.68'}">
                <div class="quick-nav-top">
                  <div class="quick-nav-icon">${ui.icon(c.icon)}</div>
                  ${c.allowed ? '' : `<span class="badge">${ui.icon('lock')}</span>`}
                </div>
                <div>
                  <h4>${ui.esc(c.title)}</h4>
                  <p style="margin-top:4px">${ui.esc(c.desc)}</p>
                </div>
                <div class="quick-nav-meta">
                  <span>${ui.esc(c.meta)}</span>
                  ${ui.icon('arrowRight')}
                </div>
              </button>
            `).join('')}
          </div>
        </section>

        <section class="grid-asym">
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Upcoming Reminders & Alerts</div>
                <div class="card-subtitle">Bills, EMIs and budget notifications without exposing amounts</div>
              </div>
              <button class="btn btn-ghost btn-sm" onclick="NEST.navigate('alerts')">View all</button>
            </div>
            ${alerts.length ? `
              <div class="stack-sm">
                ${alerts.slice(0, 5).map(a => `
                  <div class="row-between" style="padding:11px 13px;border-radius:12px;background:var(--bg-subtle);border:1px solid ${a.severity === 'danger' ? 'var(--rose-border)' : a.severity === 'warn' ? 'var(--amber-border)' : 'var(--border-subtle)'}">
                    <div class="row" style="min-width:0">
                      <span class="stat-icon ${a.severity === 'danger' ? 'rose' : a.severity === 'warn' ? 'amber' : ''}" style="width:32px;height:32px">
                        ${ui.icon(a.type === 'budget' ? 'budget' : a.type === 'loan' ? 'loan' : 'calendar')}
                      </span>
                      <div style="min-width:0">
                        <div style="font-size:0.86rem;font-weight:610;color:var(--text-primary)">${ui.esc(a.title)}</div>
                        <div style="font-size:0.75rem;color:var(--text-tertiary)">${ui.esc(a.subtitle)}</div>
                      </div>
                    </div>
                    <button class="btn btn-secondary btn-sm" onclick="NEST.navigate('${a.actionRoute}')">${ui.esc(a.actionLabel)}</button>
                  </div>
                `).join('')}
              </div>
            ` : `
              <div class="empty-state" style="padding:26px">
                <p style="margin:0">You're all caught up — no urgent reminders for ${ui.formatMonth(month)}.</p>
              </div>
            `}
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Recent Activity</div>
                <div class="card-subtitle">Privacy-safe household updates</div>
              </div>
              <span class="badge badge-blue">No amounts shown</span>
            </div>
            ${activity.length ? activity.map(act => {
              const m = NEST.store.getMemberById(act.memberId);
              return `
                <div class="activity-item">
                  ${m ? ui.renderAvatar(m.avatar, m.name, 'sm') : `<span class="household-mark" style="width:32px;height:32px">${ui.icon('nestLogo')}</span>`}
                  <div class="activity-body">
                    <div class="activity-title">${ui.esc(act.text)}</div>
                    <div class="activity-meta">${ui.esc(act.meta)}</div>
                  </div>
                </div>
              `;
            }).join('') : `<p style="font-size:0.84rem;color:var(--text-tertiary)">Activity updates will appear here as you manage your household.</p>`}
          </div>
        </section>

        <section class="family-banner-card">
          <div style="max-width:560px">
            <h4 style="margin-bottom:4px">Built for calm, shared planning</h4>
            <p style="font-size:0.84rem;color:var(--text-secondary)">
              Every income and expense record links to the right family member while keeping private records protected through per-section permissions.
            </p>
            <div class="row-wrap" style="margin-top:10px">
              <button class="btn btn-secondary btn-sm" onclick="NEST.navigate('family')">Manage Family Members</button>
              <button class="btn btn-ghost btn-sm" onclick="NEST.navigate('permissions')">Access & Permissions</button>
            </div>
          </div>
          <img src="assets/brand/family-banner.jpg" alt="NEST family illustration" />
        </section>
      </div>
    `;

    const addExp = container.querySelector('[data-quick-action="add-expense"]');
    if (addExp) addExp.addEventListener('click', () => { NEST.navigate('expenses'); setTimeout(() => NEST.pages.openExpenseModal && NEST.pages.openExpenseModal(), 60); });
    const addInc = container.querySelector('[data-quick-action="add-income"]');
    if (addInc) addInc.addEventListener('click', () => { NEST.navigate('income'); setTimeout(() => NEST.pages.openIncomeModal && NEST.pages.openIncomeModal('individual'), 60); });
  };
})();

