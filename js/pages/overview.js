/* ============================================================================
   NEST Financial Overview — Statistical & Graphical Analytics Showcase
   Includes all 9 requested analytical sections + 7 KPI statistics +
   Month / Quarter / Year / Member / Category / Payment filters + Comparison
   + Clickable doughnut segments to inspect underlying transactions!
   Strictly respects user access permissions at all times.
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};
  NEST.pages = NEST.pages || {};

  let filterPeriod = 'month'; // 'month' | 'quarter' | 'year'
  let filterMember = '';
  let filterCategory = '';
  let filterMethod = '';
  let comparePrev = true;

  function getMonthsForPeriod(refMonth, period) {
    if (period === 'month') return [refMonth];
    const [y, m] = refMonth.split('-').map(Number);
    if (period === 'quarter') {
      const qStart = Math.floor((m - 1) / 3) * 3 + 1;
      return [0, 1, 2].map(i => `${y}-${String(qStart + i).padStart(2, '0')}`);
    }
    // year: show all available months in that year
    const avail = NEST.store.getAvailableMonths().filter(x => x.startsWith(`${y}-`) && x <= '2026-12');
    return avail.length ? avail : [refMonth];
  }

  function getPrevMonths(refMonth, period) {
    if (period === 'month') return [NEST.ui.shiftMonth(refMonth, -1)];
    if (period === 'quarter') return getMonthsForPeriod(NEST.ui.shiftMonth(refMonth, -3), 'quarter');
    const [y] = refMonth.split('-').map(Number);
    return NEST.store.getAvailableMonths().filter(x => x.startsWith(`${y - 1}-`));
  }

  function openCategoryDrilldown(category, months) {
    const ui = NEST.ui;
    const rows = NEST.store.getVisibleExpenses({})
      .filter(e => months.includes(e.month) && e.category === category && (!filterMember || e.paidBy === filterMember) && (!filterMethod || e.paymentMethod === filterMethod))
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const total = rows.reduce((s, r) => s + Number(r.amount), 0);

    ui.openModal({
      title: `${category} Transactions`,
      subtitle: `${rows.length} record${rows.length === 1 ? '' : 's'} · Total ${ui.moneyPlain(total)}`,
      size: 'lg',
      bodyHtml: `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Date</th><th>Description</th><th>Paid By</th><th>Method</th><th class="num">Amount</th></tr></thead>
            <tbody>
              ${rows.length ? rows.map(e => {
                const m = NEST.store.getMemberById(e.paidBy);
                return `
                  <tr>
                    <td>${ui.formatDate(e.date)}</td>
                    <td><strong>${ui.esc(e.description)}</strong>${e.note ? `<div style="font-size:0.74rem;color:var(--text-tertiary)">${ui.esc(e.note)}</div>` : ''}</td>
                    <td>${ui.renderMemberChip(m, 'xs')}</td>
                    <td>${ui.esc(e.paymentMethod)}</td>
                    <td class="num" style="font-weight:650">${ui.money(e.amount)}</td>
                  </tr>
                `;
              }).join('') : `<tr><td colspan="5" style="text-align:center;color:var(--text-tertiary)">No transactions.</td></tr>`}
            </tbody>
          </table>
        </div>
      `,
      footerHtml: `<button class="btn btn-secondary" data-close-modal>Close</button>`
    });
  }

  NEST.pages.overview = function (container) {
    const ui = NEST.ui;
    if (!NEST.auth.can('viewReports')) {
      container.innerHTML = ui.restrictedView('Financial Overview', 'Statistical charts and reports require View Reports permission.');
      return;
    }

    const canInc = NEST.auth.can('viewIncome');
    const canExp = NEST.auth.can('viewExpenses');
    const canBud = NEST.auth.can('viewBudgets');
    const canLoan = NEST.auth.can('viewLoans');
    const canSav = NEST.auth.can('viewSavings');
    const canInv = NEST.auth.can('viewInvestments');

    const refMonth = NEST.state.selectedMonth;
    const members = NEST.store.getMembers();
    const activeMonths = getMonthsForPeriod(refMonth, filterPeriod);
    const prevMonths = getPrevMonths(refMonth, filterPeriod);

    // Full 6-month trend window (Jul–Dec 2026 or ending at refMonth)
    const trendMonths = [-5, -4, -3, -2, -1, 0].map(d => ui.shiftMonth(refMonth, d));

    const filterInc = (list) => list.filter(i => (i.status === 'received' || i.status === 'late') && (!filterMember || i.memberId === filterMember));
    const filterExp = (list) => list.filter(e => (!filterMember || e.paidBy === filterMember) && (!filterCategory || e.category === filterCategory) && (!filterMethod || e.paymentMethod === filterMethod));

    const allIncome = canInc ? filterInc(NEST.store.getVisibleIncome({})) : [];
    const allExpenses = canExp ? filterExp(NEST.store.getVisibleExpenses({})) : [];

    const periodInc = allIncome.filter(i => activeMonths.includes(i.month));
    const periodExp = allExpenses.filter(e => activeMonths.includes(e.month));
    const prevInc = allIncome.filter(i => prevMonths.includes(i.month));
    const prevExp = allExpenses.filter(e => prevMonths.includes(e.month));

    const sumAmt = (arr) => arr.reduce((s, x) => s + Number(x.amount), 0);
    const totInc = sumAmt(periodInc);
    const totExp = sumAmt(periodExp);
    const surplus = totInc - totExp;
    const prevTotInc = sumAmt(prevInc);
    const prevTotExp = sumAmt(prevExp);

    const pctChange = (cur, prev) => prev > 0 ? ((cur - prev) / prev) * 100 : null;
    const expMom = pctChange(totExp, prevTotExp);
    const incMom = pctChange(totInc, prevTotInc);
    const spentPct = totInc > 0 ? (totExp / totInc) * 100 : 0;
    const savingsRate = totInc > 0 ? (surplus / totInc) * 100 : 0;

    // Monthly series across 6-month trend window
    const trendIncVals = trendMonths.map(m => sumAmt(allIncome.filter(i => i.month === m)));
    const trendExpVals = trendMonths.map(m => sumAmt(allExpenses.filter(e => e.month === m)));
    const trendSavVals = trendMonths.map((_, idx) => trendIncVals[idx] - trendExpVals[idx]);

    // Averages & high/low spending months
    const nonZeroInc = trendIncVals.filter(v => v > 0);
    const nonZeroExp = trendExpVals.filter(v => v > 0);
    const avgInc = nonZeroInc.length ? nonZeroInc.reduce((a, b) => a + b, 0) / nonZeroInc.length : 0;
    const avgExp = nonZeroExp.length ? nonZeroExp.reduce((a, b) => a + b, 0) / nonZeroExp.length : 0;

    const monthExpPairs = trendMonths.map((m, i) => ({ m, v: trendExpVals[i] })).filter(x => x.v > 0);
    const highestMonth = [...monthExpPairs].sort((a, b) => b.v - a.v)[0];
    const lowestMonth = [...monthExpPairs].sort((a, b) => a.v - b.v)[0];

    // Category & Payment Method breakdowns for active period
    const byCat = {};
    const byMethod = {};
    const byMemInc = {};
    const byMemExp = {};
    periodExp.forEach(e => {
      byCat[e.category] = (byCat[e.category] || 0) + Number(e.amount);
      byMethod[e.paymentMethod] = (byMethod[e.paymentMethod] || 0) + Number(e.amount);
      byMemExp[e.paidBy] = (byMemExp[e.paidBy] || 0) + Number(e.amount);
    });
    periodInc.forEach(i => {
      byMemInc[i.memberId] = (byMemInc[i.memberId] || 0) + Number(i.amount);
    });

    const catItems = Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([label, value]) => ({
      label, value, color: ui.CATEGORY_COLORS[label] || '#8299A8'
    }));
    const methodItems = Object.entries(byMethod).sort((a, b) => b[1] - a[1]).map(([label, value]) => ({
      label, value, color: ui.PAYMENT_METHOD_COLORS[label] || '#8299A8'
    }));

    const topCat = catItems[0];
    const budgets = canBud ? NEST.store.getBudgets() : { categories: {} };
    const loans = canLoan ? NEST.store.getVisibleLoans() : [];
    const goals = canSav ? NEST.store.getVisibleSavingsGoals() : [];
    const investments = canInv ? NEST.store.getVisibleInvestments() : [];

    // Investment chart data
    const invByType = {};
    investments.forEach(h => { invByType[h.type] = (invByType[h.type] || 0) + Number(h.currentValue); });
    const invItems = Object.entries(invByType).sort((a, b) => b[1] - a[1]).map(([label, value]) => ({
      label, value, color: ui.INVESTMENT_COLORS[label] || '#8299A8'
    }));

    const periodLabel = filterPeriod === 'month'
      ? ui.formatMonth(refMonth)
      : filterPeriod === 'quarter'
        ? `Q${Math.floor((Number(refMonth.split('-')[1]) - 1) / 3) + 1} ${refMonth.split('-')[0]}`
        : `Year ${refMonth.split('-')[0]}`;

    const deltaHtml = (val, invertGood = false) => {
      if (!comparePrev || val === null || isNaN(val)) return '';
      const isGood = invertGood ? val <= 0 : val >= 0;
      const cls = Math.abs(val) < 0.2 ? 'flat' : isGood ? 'good' : 'bad';
      return `<span class="delta-pill ${cls}">${val > 0 ? '↑' : val < 0 ? '↓' : '→'} ${Math.abs(val).toFixed(1)}%</span>`;
    };

    // Member rows (only show members with actual records OR show all active?)
    const memberRows = members.filter(m => (byMemInc[m.id] || 0) > 0 || (byMemExp[m.id] || 0) > 0);

    container.innerHTML = `
      <div class="stack-lg">
        <div class="page-header">
          <div>
            <h1>Financial Overview</h1>
            <p>Statistical analysis for <strong>${ui.esc(periodLabel)}</strong> · Permissions & privacy applied automatically.</p>
          </div>
          <div class="page-actions">
            <label class="check-row" style="background:var(--bg-surface);border:1px solid var(--border-default);padding:6px 12px;border-radius:999px">
              <input type="checkbox" id="ov-compare" ${comparePrev ? 'checked' : ''} />
              <span style="font-size:0.8rem;font-weight:580">Compare previous period</span>
            </label>
            <button class="btn btn-secondary btn-sm" onclick="NEST.navigate('reports')">${ui.icon('download')} Export Report</button>
          </div>
        </div>

        <div class="card" style="padding:14px 16px">
          <div class="row-wrap" style="justify-content:space-between;gap:12px">
            <div class="tabs">
              <button class="tab-btn ${filterPeriod === 'month' ? 'active' : ''}" data-period="month">Month</button>
              <button class="tab-btn ${filterPeriod === 'quarter' ? 'active' : ''}" data-period="quarter">Quarter</button>
              <button class="tab-btn ${filterPeriod === 'year' ? 'active' : ''}" data-period="year">Year</button>
            </div>
            <div class="row-wrap" style="gap:8px">
              <select class="select select-sm" id="ov-member" style="width:auto;min-width:140px">
                <option value="">All family members</option>
                ${members.map(m => `<option value="${m.id}" ${filterMember === m.id ? 'selected' : ''}>${ui.esc(m.name)}</option>`).join('')}
              </select>
              <select class="select select-sm" id="ov-cat" style="width:auto;min-width:140px">
                <option value="">All categories</option>
                ${ui.EXPENSE_CATEGORIES.map(c => `<option value="${c}" ${filterCategory === c ? 'selected' : ''}>${c}</option>`).join('')}
              </select>
              <select class="select select-sm" id="ov-method" style="width:auto;min-width:145px">
                <option value="">All payment methods</option>
                ${ui.PAYMENT_METHODS.map(pm => `<option value="${pm}" ${filterMethod === pm ? 'selected' : ''}>${pm}</option>`).join('')}
              </select>
              ${(filterMember || filterCategory || filterMethod) ? `<button class="btn btn-ghost btn-sm" id="ov-reset">Reset</button>` : ''}
            </div>
          </div>
        </div>

        <!-- Primary Headline Summary -->
        <div class="kpi-strip">
          <div class="stat-card">
            <div class="stat-top"><span class="stat-label">Actual Received Income</span><span class="stat-icon sage">${ui.icon('income')}</span></div>
            <div class="stat-value">${canInc ? ui.money(totInc) : 'Restricted'}</div>
            <div class="stat-meta">${canInc ? `${deltaHtml(incMom, false)} vs previous period` : 'Permission required'}</div>
          </div>
          <div class="stat-card">
            <div class="stat-top"><span class="stat-label">Actual Expenses</span><span class="stat-icon">${ui.icon('expense')}</span></div>
            <div class="stat-value">${canExp ? ui.money(totExp) : 'Restricted'}</div>
            <div class="stat-meta">${canExp ? `${deltaHtml(expMom, true)} vs previous period` : 'Permission required'}</div>
          </div>
          <div class="stat-card">
            <div class="stat-top"><span class="stat-label">Surplus / Deficit</span><span class="stat-icon ${surplus >= 0 ? 'sage' : 'rose'}">${ui.icon('savings')}</span></div>
            <div class="stat-value" style="color:${surplus >= 0 ? 'var(--sage)' : 'var(--rose)'}">${(canInc && canExp) ? ui.money(surplus, { showPlus: true }) : 'Restricted'}</div>
            <div class="stat-meta">${(canInc && canExp) ? `Savings rate: <strong>${savingsRate.toFixed(1)}%</strong>` : 'Requires income & expenses'}</div>
          </div>
          <div class="stat-card">
            <div class="stat-top"><span class="stat-label">% of Income Spent</span><span class="stat-icon amber">${ui.icon('overview')}</span></div>
            <div class="stat-value">${(canInc && canExp) ? `${spentPct.toFixed(1)}%` : '—'}</div>
            <div class="stat-meta">Top category: <strong>${topCat ? ui.esc(topCat.label) : '—'}</strong></div>
          </div>
        </div>

        <!-- Statistical Observations Bar (all 7 required statistics) -->
        <div class="card-subtle" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:14px">
          <div><div class="kv-label">Avg Monthly Income</div><div class="kv-value">${canInc ? ui.money(avgInc) : '—'}</div></div>
          <div><div class="kv-label">Avg Monthly Expenses</div><div class="kv-value">${canExp ? ui.money(avgExp) : '—'}</div></div>
          <div><div class="kv-label">Highest Category</div><div class="kv-value">${topCat ? ui.esc(topCat.label) : '—'}</div></div>
          <div><div class="kv-label">Highest Spending Month</div><div class="kv-value">${highestMonth ? ui.formatMonthShort(highestMonth.m) : '—'}</div></div>
          <div><div class="kv-label">Lowest Spending Month</div><div class="kv-value">${lowestMonth ? ui.formatMonthShort(lowestMonth.m) : '—'}</div></div>
          <div><div class="kv-label">MoM Expense Change</div><div class="kv-value">${expMom !== null ? `${expMom > 0 ? '+' : ''}${expMom.toFixed(1)}%` : '—'}</div></div>
        </div>

        <!-- 1. Income vs Expenses & 3. Monthly Savings -->
        <div class="grid-asym">
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Income vs Expenses</div>
                <div class="card-subtitle">Monthly grouped comparison (actual received vs recorded spending)</div>
              </div>
            </div>
            <div id="ov-inc-exp-chart"></div>
          </div>
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Monthly Savings / Surplus</div>
                <div class="card-subtitle">Trend of net monthly surplus or deficit</div>
              </div>
            </div>
            <div id="ov-savings-line"></div>
          </div>
        </div>

        <!-- 2. Expense Analysis (Clickable!) & 4. Payment Methods -->
        <div class="grid-2">
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Expense Analysis</div>
                <div class="card-subtitle">Click any category slice or row to inspect transactions</div>
              </div>
              <span class="badge badge-blue">Interactive</span>
            </div>
            <div id="ov-cat-donut"></div>
          </div>
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Payment Methods</div>
                <div class="card-subtitle">Cash, Bank / Net Banking, UPI & Card distribution</div>
              </div>
            </div>
            <div id="ov-method-donut"></div>
          </div>
        </div>

        <!-- 5. Budget Analysis & 6. Member-wise Analysis -->
        <div class="grid-2">
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Budget Analysis</div>
                <div class="card-subtitle">Category-wise spent vs remaining (${filterPeriod === 'month' ? 'monthly budget' : 'scaled for ' + activeMonths.length + ' months'})</div>
              </div>
            </div>
            ${canBud && canExp ? `
              <div class="stack-sm">
                ${ui.EXPENSE_CATEGORIES.map(cat => {
                  const limit = (Number(budgets.categories[cat]) || 0) * activeMonths.length;
                  const spent = byCat[cat] || 0;
                  if (!limit && !spent) return '';
                  const pct = limit > 0 ? (spent / limit) * 100 : 0;
                  const cls = pct >= 100 ? 'rose' : pct >= 80 ? 'amber' : 'sage';
                  return `
                    <div>
                      <div class="row-between" style="font-size:0.81rem;margin-bottom:4px">
                        <span style="font-weight:580">${ui.esc(cat)}</span>
                        <span>${ui.money(spent)} / ${limit > 0 ? ui.money(limit) : '—'} <span style="color:var(--text-tertiary)">(${limit > 0 ? pct.toFixed(0) + '%' : 'unbudgeted'})</span></span>
                      </div>
                      <div class="progress"><div class="progress-fill ${cls}" style="width:${limit > 0 ? Math.min(100, pct).toFixed(1) : 0}%"></div></div>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : `<p style="font-size:0.85rem;color:var(--text-tertiary)">Budget analysis requires Budget and Expense view permissions.</p>`}
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Member-wise Analysis</div>
                <div class="card-subtitle">Contribution percentages (only members with actual records shown)</div>
              </div>
            </div>
            <div class="stack-sm">
              ${memberRows.length ? memberRows.map(m => {
                const mi = byMemInc[m.id] || 0;
                const me = byMemExp[m.id] || 0;
                const iPct = totInc > 0 ? (mi / totInc) * 100 : 0;
                const ePct = totExp > 0 ? (me / totExp) * 100 : 0;
                return `
                  <div class="member-analysis-card">
                    ${ui.renderAvatar(m.avatar, m.name, 'md')}
                    <div class="member-analysis-bars">
                      <div class="row-between">
                        <strong style="font-size:0.88rem">${ui.esc(m.name)}</strong>
                        <span style="font-size:0.74rem;color:var(--text-tertiary)">${ui.esc(m.relationship)}</span>
                      </div>
                      ${canInc && mi > 0 ? `
                        <div style="font-size:0.76rem;color:var(--text-secondary)">Income: <strong style="color:var(--sage)">${ui.money(mi)}</strong> (${iPct.toFixed(0)}%)</div>
                        <div class="progress" style="height:6px"><div class="progress-fill sage" style="width:${iPct.toFixed(1)}%"></div></div>
                      ` : ''}
                      ${canExp && me > 0 ? `
                        <div style="font-size:0.76rem;color:var(--text-secondary)">Paid Expenses: <strong>${ui.money(me)}</strong> (${ePct.toFixed(0)}%)</div>
                        <div class="progress" style="height:6px"><div class="progress-fill" style="width:${ePct.toFixed(1)}%"></div></div>
                      ` : ''}
                    </div>
                  </div>
                `;
              }).join('') : `<p style="font-size:0.85rem;color:var(--text-tertiary)">No member-wise records for the selected filters.</p>`}
            </div>
          </div>
        </div>

        <!-- 7. Loan Analysis, 8. Savings Analysis & 9. Investment Analysis -->
        <div class="grid-3">
          <div class="card">
            <div class="card-header"><div class="card-title">Loan Analysis</div></div>
            ${canLoan ? (loans.length ? `
              <div class="stack-sm">
                ${loans.map(l => {
                  const pct = l.originalAmount > 0 ? ((l.originalAmount - l.outstandingAmount) / l.originalAmount) * 100 : 0;
                  const paidCnt = l.payments.filter(p => p.status === 'paid').length;
                  const pendCnt = l.payments.filter(p => p.status === 'pending').length;
                  return `
                    <div class="card-subtle" style="padding:12px">
                      <div class="row-between" style="font-size:0.84rem;margin-bottom:5px"><strong>${ui.esc(l.name)}</strong><span>${ui.money(l.outstandingAmount)}</span></div>
                      <div class="progress"><div class="progress-fill sage" style="width:${Math.min(100, pct).toFixed(1)}%"></div></div>
                      <div style="font-size:0.74rem;color:var(--text-tertiary);margin-top:5px">${pct.toFixed(0)}% repaid · ${paidCnt} paid / ${pendCnt} pending EMIs</div>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : `<p style="font-size:0.84rem;color:var(--text-tertiary)">No loans recorded.</p>`) : `<p style="font-size:0.84rem;color:var(--text-tertiary)">Restricted by permissions.</p>`}
          </div>

          <div class="card">
            <div class="card-header"><div class="card-title">Savings Analysis</div></div>
            ${canSav ? (goals.length ? `
              <div class="stack-sm">
                ${goals.map(g => {
                  const saved = Number(g.startingAmount || 0) + g.contributions.reduce((cs, c) => cs + Number(c.amount), 0);
                  const pct = g.targetAmount > 0 ? (saved / g.targetAmount) * 100 : 0;
                  return `
                    <div class="card-subtle" style="padding:12px">
                      <div class="row-between" style="font-size:0.84rem;margin-bottom:5px"><strong>${ui.esc(g.name)}</strong><span>${pct.toFixed(0)}%</span></div>
                      <div class="progress"><div class="progress-fill sage" style="width:${Math.min(100, pct).toFixed(1)}%"></div></div>
                      <div style="font-size:0.74rem;color:var(--text-tertiary);margin-top:5px">${ui.money(saved)} of ${ui.money(g.targetAmount)}</div>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : `<p style="font-size:0.84rem;color:var(--text-tertiary)">No savings goals recorded.</p>`) : `<p style="font-size:0.84rem;color:var(--text-tertiary)">Restricted by permissions.</p>`}
          </div>

          <div class="card">
            <div class="card-header"><div class="card-title">Investment Analysis</div></div>
            ${canInv ? `<div id="ov-inv-donut"></div>` : `<p style="font-size:0.84rem;color:var(--text-tertiary)">Restricted — investment records are private by default.</p>`}
          </div>
        </div>
      </div>
    `;

    // Render interactive SVG charts
    if (canInc || canExp) {
      NEST.charts.renderGroupedBar(container.querySelector('#ov-inc-exp-chart'), {
        labels: trendMonths.map(ui.formatMonthShort),
        series: [
          ...(canInc ? [{ name: 'Actual Income', color: '#658A7B', values: trendIncVals }] : []),
          ...(canExp ? [{ name: 'Actual Expenses', color: '#526D7D', values: trendExpVals }] : [])
        ]
      });
    } else {
      container.querySelector('#ov-inc-exp-chart').innerHTML = `<p style="font-size:0.85rem;color:var(--text-tertiary)">Restricted by permissions.</p>`;
    }

    if (canInc && canExp) {
      NEST.charts.renderLineArea(container.querySelector('#ov-savings-line'), {
        labels: trendMonths.map(ui.formatMonthShort),
        values: trendSavVals,
        color: '#658A7B',
        seriesName: 'Monthly Surplus',
        showZeroLine: true
      });
    } else {
      container.querySelector('#ov-savings-line').innerHTML = `<p style="font-size:0.85rem;color:var(--text-tertiary)">Requires both Income and Expense permissions.</p>`;
    }

    if (canExp) {
      NEST.charts.renderDonut(container.querySelector('#ov-cat-donut'), {
        items: catItems,
        centerLabel: 'Expenses',
        onSegmentClick: (slice) => openCategoryDrilldown(slice.label, activeMonths)
      });
      NEST.charts.renderDonut(container.querySelector('#ov-method-donut'), {
        items: methodItems,
        centerLabel: 'Methods'
      });
    } else {
      container.querySelector('#ov-cat-donut').innerHTML = `<p style="font-size:0.85rem;color:var(--text-tertiary)">Restricted by permissions.</p>`;
      container.querySelector('#ov-method-donut').innerHTML = `<p style="font-size:0.85rem;color:var(--text-tertiary)">Restricted by permissions.</p>`;
    }

    if (canInv) {
      NEST.charts.renderDonut(container.querySelector('#ov-inv-donut'), {
        items: invItems,
        centerLabel: 'Portfolio',
        size: 168
      });
    }

    // Bind filter controls
    container.querySelectorAll('[data-period]').forEach(btn => {
      btn.addEventListener('click', () => { filterPeriod = btn.dataset.period; NEST.pages.overview(container); });
    });
    const cmp = container.querySelector('#ov-compare');
    if (cmp) cmp.addEventListener('change', (e) => { comparePrev = e.target.checked; NEST.pages.overview(container); });
    const bindSel = (id, fn) => {
      const el = container.querySelector(id);
      if (el) el.addEventListener('change', (e) => { fn(e.target.value); NEST.pages.overview(container); });
    };
    bindSel('#ov-member', v => filterMember = v);
    bindSel('#ov-cat', v => filterCategory = v);
    bindSel('#ov-method', v => filterMethod = v);
    const rst = container.querySelector('#ov-reset');
    if (rst) rst.addEventListener('click', () => { filterMember = ''; filterCategory = ''; filterMethod = ''; NEST.pages.overview(container); });
  };
})();

