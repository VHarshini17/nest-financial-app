/* ============================================================================
   NEST Dashboard
   Clean, calm monthly summary showing only the most important household info:
   - Total income for the selected month
   - Total expenses
   - Remaining balance / surplus
   - Simple expense overview (top categories)
   - Upcoming & pending payments
   - Recent transactions
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};
  NEST.pages = NEST.pages || {};

  NEST.pages.dashboard = function (container) {
    const ui = NEST.ui;
    const month = NEST.state.selectedMonth;
    const hh = NEST.store.getHouseholdSettings();
    const curMember = NEST.store.getMemberById(NEST.auth.getCurrentMemberId());
    const firstName = curMember ? curMember.name : (NEST.auth.getCurrentAccount()?.name?.split(' ')[0] || 'Welcome');

    const canInc = NEST.auth.can('viewIncome');
    const canExp = NEST.auth.can('viewExpenses');
    const canLoan = NEST.auth.can('viewLoans');

    const totals = NEST.store.getMonthlyTotals(month);
    const { totalIncome, totalExpenses, remainingBalance, expenseList } = totals;

    // Simple payment method overview
    const normalizeMethod = (pm) => {
      if (pm === 'Bank / Net Banking') return 'Bank / Net Banking / Bank Transfer';
      if (pm === 'Card (Debit / Credit)' || pm === 'Debit or Credit Card') return 'Debit / Credit Card';
      return pm || 'UPI';
    };
    const byMethod = {};
    expenseList.forEach(e => {
      const pm = normalizeMethod(e.paymentMethod);
      byMethod[pm] = (byMethod[pm] || 0) + Number(e.amount);
    });
    const methodRows = Object.entries(byMethod).sort((a, b) => b[1] - a[1]);

    // Upcoming & pending payments (recurring + loan EMIs)
    const { pending: pendingRec } = NEST.store.getRecurringSections(month);
    const pendingItems = [];
    pendingRec.forEach(rp => {
      pendingItems.push({
        kind: 'Recurring',
        title: rp.name,
        dueDate: rp.nextDueDate,
        amount: rp.amount,
        route: 'recurring'
      });
    });
    if (canLoan) {
      NEST.store.getVisibleLoans().forEach(l => {
        l.payments.filter(p => p.status === 'pending').forEach(p => {
          pendingItems.push({
            kind: 'Loan EMI',
            title: l.name,
            dueDate: p.dueDate,
            amount: p.amount,
            route: 'loans'
          });
        });
      });
    }
    pendingItems.sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));

    const recentTx = expenseList.slice(0, 5);

    container.innerHTML = `
      <div class="stack-lg">
        <section class="welcome-hero">
          <div class="welcome-hero-copy">
            <span class="welcome-kicker">${ui.icon('calendar')} ${ui.esc(ui.formatMonth(month))} · ${ui.esc(hh.householdName)}</span>
            <h1>Welcome back, ${ui.esc(firstName)}</h1>
            <p>Here is a clear summary of your household's monthly finances, pending bills, and recent activity.</p>
            <div class="row-wrap">
              ${NEST.auth.can('addExpenses') ? `<button class="btn btn-primary" data-quick-action="add-expense">${ui.icon('plus')} Add Expense</button>` : ''}
              ${NEST.auth.can('addIncome') ? `<button class="btn btn-gold" data-quick-action="add-income">${ui.icon('plus')} Add Income</button>` : ''}
              ${NEST.auth.can('viewReports') ? `<button class="btn btn-secondary" onclick="NEST.navigate('overview')">${ui.icon('overview')} Financial Overview & Reports</button>` : ''}
            </div>
          </div>
          <div class="welcome-hero-art">
            <img src="assets/brand/family-banner.jpg" alt="NEST family" style="height:82px;border-radius:12px" />
          </div>
        </section>

        <!-- 3 Core Financial Metrics -->
        <section class="grid-3">
          <div class="stat-card clickable-stat" onclick="NEST.navigate('income')" title="Open Income">
            <div class="stat-top"><span class="stat-label">Total Income</span><span class="stat-icon sage">${ui.icon('income')}</span></div>
            <div class="stat-value" style="color:var(--sage)">${canInc ? ui.money(totalIncome) : 'Restricted'}</div>
            <div class="stat-meta">${canInc ? `For ${ui.formatMonth(month)} · View breakdown →` : 'Permission required'}</div>
          </div>
          <div class="stat-card clickable-stat" onclick="NEST.navigate('expenses')" title="Open Expenses">
            <div class="stat-top"><span class="stat-label">Total Expenses</span><span class="stat-icon">${ui.icon('expense')}</span></div>
            <div class="stat-value">${canExp ? ui.money(totalExpenses) : 'Restricted'}</div>
            <div class="stat-meta">${canExp ? `${expenseList.length} transactions · View all →` : 'Permission required'}</div>
          </div>
          <div class="stat-card clickable-stat" onclick="NEST.navigate('overview')" title="Open Financial Overview">
            <div class="stat-top"><span class="stat-label">Remaining Balance / Surplus</span><span class="stat-icon ${remainingBalance >= 0 ? 'sage' : 'rose'}">${ui.icon('savings')}</span></div>
            <div class="stat-value" style="color:${remainingBalance >= 0 ? 'var(--sage)' : 'var(--rose)'}">
              ${(canInc && canExp) ? ui.money(remainingBalance, { showPlus: remainingBalance > 0 }) : 'Restricted'}
            </div>
            <div class="stat-meta">${(canInc && canExp) ? 'Total income minus expenses' : 'Requires income & expenses access'}</div>
          </div>
        </section>

        <!-- Simple Expense Overview & Upcoming Payments -->
        <section class="grid-2">
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Expense Overview</div>
                <div class="card-subtitle">Payment methods used in ${ui.formatMonth(month)}</div>
              </div>
              ${canExp ? `<button class="btn btn-ghost btn-sm" onclick="NEST.navigate('expenses')">Open Expenses</button>` : ''}
            </div>
            ${canExp ? (methodRows.length ? `
              <div class="stack-sm">
                ${methodRows.map(([pm, amt]) => {
                  const pct = totalExpenses > 0 ? (amt / totalExpenses) * 100 : 0;
                  return `
                    <div>
                      <div class="row-between" style="font-size:0.84rem;margin-bottom:5px">
                        <span class="row" style="gap:7px"><span class="legend-dot" style="background:${ui.PAYMENT_METHOD_COLORS[pm] || '#8A705C'}"></span>${ui.esc(pm)}</span>
                        <span><strong>${ui.money(amt)}</strong> <span style="color:var(--text-tertiary)">${pct.toFixed(0)}%</span></span>
                      </div>
                      <div class="progress"><div class="progress-fill" style="width:${pct.toFixed(1)}%;background:${ui.PAYMENT_METHOD_COLORS[pm] || '#382A24'}"></div></div>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : `<div class="empty-state" style="padding:24px"><p style="margin:0">No expenses recorded for ${ui.formatMonth(month)} yet.</p></div>`) : `<p style="font-size:0.85rem;color:var(--text-tertiary)">Expense view permission required.</p>`}
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Upcoming & Pending Payments</div>
                <div class="card-subtitle">Bills & EMIs awaiting confirmation</div>
              </div>
              <button class="btn btn-ghost btn-sm" onclick="NEST.navigate('recurring')">Manage</button>
            </div>
            ${pendingItems.length ? `
              <div class="stack-sm">
                ${pendingItems.slice(0, 5).map(p => `
                  <div class="row-between" style="padding:10px 12px;border-radius:10px;background:var(--bg-subtle);border:1px solid var(--border-subtle);gap:10px">
                    <div style="min-width:0">
                      <div style="font-size:0.86rem;font-weight:610">${ui.esc(p.title)}</div>
                      <div style="font-size:0.75rem;color:var(--text-tertiary)">${ui.esc(p.kind)} · Due ${ui.formatDate(p.dueDate)}</div>
                    </div>
                    <div class="row" style="gap:8px;flex-shrink:0">
                      <strong style="font-variant-numeric:tabular-nums">${ui.money(p.amount)}</strong>
                      <button class="btn btn-secondary btn-sm" onclick="NEST.navigate('${p.route}')">Open</button>
                    </div>
                  </div>
                `).join('')}
              </div>
            ` : `<div class="empty-state" style="padding:24px"><p style="margin:0">No pending payments due right now.</p></div>`}
          </div>
        </section>

        <!-- Recent Transactions -->
        <section class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Recent Transactions</div>
              <div class="card-subtitle">Latest recorded expenses for ${ui.formatMonth(month)}</div>
            </div>
            ${canExp ? `<button class="btn btn-ghost btn-sm" onclick="NEST.navigate('expenses')">View all transactions</button>` : ''}
          </div>
          ${canExp ? (recentTx.length ? `
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Description</th><th>Paid By</th><th>Method</th><th>Date</th><th class="num">Amount</th></tr></thead>
                <tbody>
                  ${recentTx.map(e => {
                    const payer = NEST.store.getMemberById(e.paidBy);
                    return `
                      <tr>
                        <td><strong>${ui.esc(e.description)}</strong></td>
                        <td>${ui.renderMemberChip(payer, 'xs')}</td>
                        <td style="font-size:0.8rem;color:var(--text-secondary)">${ui.esc(normalizeMethod(e.paymentMethod))}</td>
                        <td>${ui.formatDate(e.date)}</td>
                        <td class="num" style="font-weight:650">${ui.money(e.amount)}</td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          ` : `<div class="empty-state" style="padding:24px"><p style="margin:0">No recent transactions in ${ui.formatMonth(month)}.</p></div>`) : `<p style="font-size:0.85rem;color:var(--text-tertiary)">Expense view permission required.</p>`}
        </section>
      </div>
    `;

    const addExp = container.querySelector('[data-quick-action="add-expense"]');
    if (addExp) addExp.addEventListener('click', () => { NEST.navigate('expenses'); setTimeout(() => NEST.pages.openExpenseModal && NEST.pages.openExpenseModal(), 60); });
    const addInc = container.querySelector('[data-quick-action="add-income"]');
    if (addInc) addInc.addEventListener('click', () => { NEST.navigate('income'); setTimeout(() => NEST.pages.openIncomeModal && NEST.pages.openIncomeModal('monthly'), 60); });
  };
})();
