/* ============================================================================
   NEST Financial Overview & Reports (Combined Section)
   - Accurate Income vs Expenses, Category Breakdown, Monthly Savings/Surplus,
     Payment Methods, and Member-wise Contributions
   - Month / Period comparison + Member / Category / Payment Method filters
   - Built-in PDF Print & Multi-sheet Excel Downloads (NO Budgets or Investments)
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};
  NEST.pages = NEST.pages || {};

  let filterPeriod = 'month';
  let filterMember = '';
  let filterCategory = '';
  let filterMethod = '';
  let comparePrev = true;
  let showReportPreview = false;

  function getMonthsForPeriod(refMonth, period) {
    if (period === 'month') return [refMonth];
    const [y, m] = refMonth.split('-').map(Number);
    if (period === 'quarter') {
      const qStart = Math.floor((m - 1) / 3) * 3 + 1;
      return [0, 1, 2].map(i => `${y}-${String(qStart + i).padStart(2, '0')}`);
    }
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
      title: `${category} Expenses`,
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
      container.innerHTML = ui.restrictedView('Financial Overview & Reports', 'Analytics and downloadable reports require View Financial Overview & Reports permission.');
      return;
    }

    const canInc = NEST.auth.can('viewIncome');
    const canExp = NEST.auth.can('viewExpenses');

    const refMonth = NEST.state.selectedMonth;
    const members = NEST.store.getMembers();
    const activeMonths = getMonthsForPeriod(refMonth, filterPeriod);
    const prevMonths = getPrevMonths(refMonth, filterPeriod);
    const trendMonths = [-5, -4, -3, -2, -1, 0].map(d => ui.shiftMonth(refMonth, d));

    const filterInc = (list) => list.filter(i => !filterMember || i.memberId === filterMember);
    const filterExp = (list) => list.filter(e => (!filterMember || e.paidBy === filterMember) && (!filterCategory || e.category === filterCategory) && (!filterMethod || e.paymentMethod === filterMethod));

    const allIncome = canInc ? filterInc(NEST.store.getVisibleIncome({})) : [];
    const allExpenses = canExp ? filterExp(NEST.store.getVisibleExpenses({})) : [];

    const incMonthOf = (i) => i.month || (i.date ? i.date.slice(0, 7) : '');
    const periodInc = allIncome.filter(i => activeMonths.includes(incMonthOf(i)));
    const periodExp = allExpenses.filter(e => activeMonths.includes(e.month));
    const prevInc = allIncome.filter(i => prevMonths.includes(incMonthOf(i)));
    const prevExp = allExpenses.filter(e => prevMonths.includes(e.month));

    const sumAmt = (arr) => arr.reduce((s, x) => s + (Number(x.amount) || 0), 0);
    const totInc = sumAmt(periodInc);
    const totExp = sumAmt(periodExp);
    const remaining = totInc - totExp;
    const prevTotInc = sumAmt(prevInc);
    const prevTotExp = sumAmt(prevExp);

    const pctChange = (cur, prev) => prev > 0 ? ((cur - prev) / prev) * 100 : null;
    const incMom = pctChange(totInc, prevTotInc);
    const expMom = pctChange(totExp, prevTotExp);

    const trendIncVals = trendMonths.map(m => sumAmt(allIncome.filter(i => incMonthOf(i) === m)));
    const trendExpVals = trendMonths.map(m => sumAmt(allExpenses.filter(e => e.month === m)));
    const trendSavVals = trendMonths.map((_, idx) => trendIncVals[idx] - trendExpVals[idx]);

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
      label, value, color: ui.CATEGORY_COLORS[label] || '#8A705C'
    }));
    const methodItems = Object.entries(byMethod).sort((a, b) => b[1] - a[1]).map(([label, value]) => ({
      label, value, color: ui.PAYMENT_METHOD_COLORS[label] || '#8A705C'
    }));

    const memberRows = members.filter(m => (byMemInc[m.id] || 0) > 0 || (byMemExp[m.id] || 0) > 0);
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

    container.innerHTML = `
      <div class="stack-lg">
        <div class="page-header no-print">
          <div>
            <h1>Financial Overview & Reports</h1>
            <p>Analytics and downloadable PDF / Excel reports for <strong>${ui.esc(periodLabel)}</strong>.</p>
          </div>
          <div class="page-actions">
            <button class="btn btn-secondary btn-sm" id="ov-toggle-preview">${ui.icon('eye')} ${showReportPreview ? 'Hide' : 'Preview'} PDF Report</button>
            <button class="btn btn-secondary btn-sm" id="ov-export-excel">${ui.icon('download')} Download Excel</button>
            <button class="btn btn-gold btn-sm" id="ov-export-pdf">${ui.icon('print')} Download / Print PDF</button>
          </div>
        </div>

        <!-- Filters -->
        <div class="card no-print" style="padding:14px 16px">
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
              <label class="check-row" style="padding:4px 8px">
                <input type="checkbox" id="ov-compare" ${comparePrev ? 'checked' : ''} />
                <span style="font-size:0.8rem">Compare period</span>
              </label>
              ${(filterMember || filterCategory || filterMethod) ? `<button class="btn btn-ghost btn-sm" id="ov-reset">Reset</button>` : ''}
            </div>
          </div>
        </div>

        <!-- 3 Clear Headline Summary Cards -->
        <div class="grid-3 no-print">
          <div class="stat-card">
            <div class="stat-top"><span class="stat-label">Total Income</span><span class="stat-icon sage">${ui.icon('income')}</span></div>
            <div class="stat-value" style="color:var(--sage)">${canInc ? ui.money(totInc) : 'Restricted'}</div>
            <div class="stat-meta">${canInc ? `${deltaHtml(incMom, false)} vs previous period` : 'Permission required'}</div>
          </div>
          <div class="stat-card">
            <div class="stat-top"><span class="stat-label">Total Expenses</span><span class="stat-icon">${ui.icon('expense')}</span></div>
            <div class="stat-value">${canExp ? ui.money(totExp) : 'Restricted'}</div>
            <div class="stat-meta">${canExp ? `${deltaHtml(expMom, true)} vs previous period` : 'Permission required'}</div>
          </div>
          <div class="stat-card">
            <div class="stat-top"><span class="stat-label">Remaining Balance / Surplus</span><span class="stat-icon ${remaining >= 0 ? 'sage' : 'rose'}">${ui.icon('savings')}</span></div>
            <div class="stat-value" style="color:${remaining >= 0 ? 'var(--sage)' : 'var(--rose)'}">${(canInc && canExp) ? ui.money(remaining, { showPlus: remaining > 0 }) : 'Restricted'}</div>
            <div class="stat-meta">${(canInc && canExp) ? `Total income minus expenses` : 'Requires income & expenses'}</div>
          </div>
        </div>

        <!-- Charts: Income vs Expenses & Monthly Savings -->
        <div class="grid-asym no-print">
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Income vs Expenses</div>
                <div class="card-subtitle">Monthly comparison across the last 6 months</div>
              </div>
            </div>
            <div id="ov-inc-exp-chart"></div>
          </div>
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Monthly Savings / Surplus</div>
                <div class="card-subtitle">Income minus expenses over time</div>
              </div>
            </div>
            <div id="ov-savings-line"></div>
          </div>
        </div>

        <!-- Charts: Expense Category Breakdown & Payment Methods -->
        <div class="grid-2 no-print">
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Expense Category Breakdown</div>
                <div class="card-subtitle">Click any slice or category to view transactions</div>
              </div>
            </div>
            <div id="ov-cat-donut"></div>
          </div>
          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Payment Method Breakdown</div>
                <div class="card-subtitle">Cash, Bank Transfer, UPI & Debit/Credit Card</div>
              </div>
            </div>
            <div id="ov-method-donut"></div>
          </div>
        </div>

        <!-- Member-wise Contributions -->
        <div class="card no-print">
          <div class="card-header">
            <div>
              <div class="card-title">Member-wise Contributions</div>
              <div class="card-subtitle">Subject to household permissions</div>
            </div>
          </div>
          ${memberRows.length ? `
            <div class="grid-2" style="gap:12px">
              ${memberRows.map(m => {
                const mi = byMemInc[m.id] || 0;
                const me = byMemExp[m.id] || 0;
                const iPct = totInc > 0 ? (mi / totInc) * 100 : 0;
                const ePct = totExp > 0 ? (me / totExp) * 100 : 0;
                return `
                  <div class="member-analysis-card">
                    ${ui.renderAvatar(m.avatar, m.name, 'md')}
                    <div class="member-analysis-bars">
                      <div class="row-between">
                        <strong style="font-size:0.9rem">${ui.esc(m.name)}</strong>
                        <span style="font-size:0.74rem;color:var(--text-tertiary)">${ui.esc(m.relationship)}</span>
                      </div>
                      ${canInc && mi > 0 ? `
                        <div style="font-size:0.78rem;color:var(--text-secondary)">Income: <strong style="color:var(--sage)">${ui.money(mi)}</strong> (${iPct.toFixed(0)}%)</div>
                        <div class="progress" style="height:6px"><div class="progress-fill sage" style="width:${iPct.toFixed(1)}%"></div></div>
                      ` : ''}
                      ${canExp && me > 0 ? `
                        <div style="font-size:0.78rem;color:var(--text-secondary)">Expenses Paid: <strong>${ui.money(me)}</strong> (${ePct.toFixed(0)}%)</div>
                        <div class="progress" style="height:6px"><div class="progress-fill" style="width:${ePct.toFixed(1)}%"></div></div>
                      ` : ''}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : `<p style="font-size:0.85rem;color:var(--text-tertiary)">No member-wise records for the selected filters.</p>`}
        </div>

        <!-- Printable PDF Report Container (always available for window.print(), visible when toggled) -->
        <div id="ov-report-wrap" style="${showReportPreview ? '' : 'display:none'}" class="print-visible-always">
          ${NEST.reports.renderPrintableReportHtml(refMonth)}
        </div>
      </div>
    `;

    // Render SVG charts
    if (canInc || canExp) {
      NEST.charts.renderGroupedBar(container.querySelector('#ov-inc-exp-chart'), {
        labels: trendMonths.map(ui.formatMonthShort),
        series: [
          ...(canInc ? [{ name: 'Income', color: '#49715B', values: trendIncVals }] : []),
          ...(canExp ? [{ name: 'Expenses', color: '#382A24', values: trendExpVals }] : [])
        ]
      });
    } else {
      container.querySelector('#ov-inc-exp-chart').innerHTML = `<p style="font-size:0.85rem;color:var(--text-tertiary)">Restricted by permissions.</p>`;
    }

    if (canInc && canExp) {
      NEST.charts.renderLineArea(container.querySelector('#ov-savings-line'), {
        labels: trendMonths.map(ui.formatMonthShort),
        values: trendSavVals,
        color: '#C5A059',
        seriesName: 'Monthly Surplus',
        showZeroLine: true
      });
    } else {
      container.querySelector('#ov-savings-line').innerHTML = `<p style="font-size:0.85rem;color:var(--text-tertiary)">Requires Income and Expense permissions.</p>`;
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

    // Wire filters & export buttons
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

    container.querySelector('#ov-toggle-preview').addEventListener('click', () => {
      showReportPreview = !showReportPreview;
      NEST.pages.overview(container);
    });
    container.querySelector('#ov-export-excel').addEventListener('click', () => {
      NEST.reports.exportExcelWorkbook(refMonth);
    });
    container.querySelector('#ov-export-pdf').addEventListener('click', () => {
      const wrap = container.querySelector('#ov-report-wrap');
      if (wrap) wrap.style.display = 'block';
      NEST.auth.logAudit(NEST.store.getActiveHouseholdId(), NEST.auth.getCurrentAccount()?.name || 'User', 'Printed / exported PDF financial report', refMonth);
      window.print();
    });
  };
})();
