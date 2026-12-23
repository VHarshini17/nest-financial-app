/* ============================================================================
   NEST Reports Engine
   - Excel Multi-Worksheet Workbook Export (.xls SpreadsheetML XML — native in
     Microsoft Excel, LibreOffice Calc & Google Sheets with formulas & filters!)
   - Print-ready Professional PDF Report Builder (respects permissions!)
   - Strictly separates Expected vs Received income, Pending vs Actual expenses,
     never double-counts linked payments, excludes savings from ordinary expenses
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};

  function xmlEsc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function cell(val, type = 'String', style = '') {
    const st = style ? ` ss:StyleID="${style}"` : '';
    return `<Cell${st}><Data ss:Type="${type}">${xmlEsc(val)}</Data></Cell>`;
  }

  function formulaCell(formula, style = 'Currency') {
    return `<Cell ss:StyleID="${style}" ss:Formula="${xmlEsc(formula)}"><Data ss:Type="Number">0</Data></Cell>`;
  }

  function buildWorksheet(name, headers, rows, extraFooterRows = [], enableAutoFilter = true) {
    const colCount = headers.length;
    const headXml = `<Row ss:StyleID="Header">${headers.map(h => cell(h, 'String', 'Header')).join('')}</Row>`;
    const bodyXml = rows.map(r => `<Row>${r.join('')}</Row>`).join('');
    const footXml = extraFooterRows.map(r => `<Row>${r.join('')}</Row>`).join('');
    const filterXml = enableAutoFilter && rows.length
      ? `<AutoFilter x:Range="R1C1:R${rows.length + 1}C${colCount}" xmlns="urn:schemas-microsoft-com:office:excel"></AutoFilter>`
      : '';
    return `
      <Worksheet ss:Name="${xmlEsc(name.slice(0, 31))}">
        <Table>
          ${headers.map(() => `<Column ss:AutoFitWidth="1" ss:Width="135"/>`).join('')}
          ${headXml}
          ${bodyXml}
          ${footXml}
        </Table>
        ${filterXml}
      </Worksheet>`;
  }

  function collectReportData(month) {
    const canInc = NEST.auth.can('viewIncome');
    const canExp = NEST.auth.can('viewExpenses');
    const canBud = NEST.auth.can('viewBudgets');
    const canLoan = NEST.auth.can('viewLoans');
    const canSav = NEST.auth.can('viewSavings');
    const canInv = NEST.auth.can('viewInvestments');

    const hh = NEST.store.getHouseholdSettings();
    const members = NEST.store.getMembers();
    const memberName = (id) => (members.find(m => m.id === id)?.name) || 'Household';

    const income = canInc ? NEST.store.getVisibleIncome({ month }) : [];
    const receivedIncome = income.filter(i => i.status === 'received' || i.status === 'late');
    const expectedIncome = income.filter(i => i.status === 'expected' || i.status === 'not_received');
    const totalIncome = receivedIncome.reduce((s, i) => s + Number(i.amount), 0);
    const totalExpected = expectedIncome.reduce((s, i) => s + Number(i.amount), 0);

    const expenses = canExp ? NEST.store.getVisibleExpenses({ month }) : [];
    const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);

    const byCategory = {};
    const byMethod = {};
    expenses.forEach(e => {
      byCategory[e.category] = (byCategory[e.category] || 0) + Number(e.amount);
      byMethod[e.paymentMethod] = (byMethod[e.paymentMethod] || 0) + Number(e.amount);
    });

    const budgets = canBud ? NEST.store.getBudgets() : { overallMonthly: 0, categories: {} };
    const loans = canLoan ? NEST.store.getVisibleLoans() : [];
    const pendingBills = NEST.store.getVisibleRecurringPayments().filter(r => r.status === 'pending');

    const savingsGoals = canSav ? NEST.store.getVisibleSavingsGoals() : [];
    const savingsInMonth = [];
    savingsGoals.forEach(g => {
      g.contributions.filter(c => (c.date || '').slice(0, 7) === month).forEach(c => {
        savingsInMonth.push({ goalName: g.name, ...c });
      });
    });

    const investments = canInv ? NEST.store.getVisibleInvestments() : [];
    const invInvested = investments.reduce((s, i) => s + Number(i.investedAmount), 0);
    const invCurrent = investments.reduce((s, i) => s + Number(i.currentValue), 0);

    return {
      month, hh, members, memberName,
      canInc, canExp, canBud, canLoan, canSav, canInv,
      income, receivedIncome, expectedIncome, totalIncome, totalExpected,
      expenses, totalExpenses, surplus: totalIncome - totalExpenses,
      byCategory, byMethod, budgets, loans, pendingBills,
      savingsGoals, savingsInMonth,
      investments, invInvested, invCurrent
    };
  }

  function exportExcelWorkbook(month) {
    if (!NEST.auth.can('viewReports')) {
      NEST.ui.toast('You do not have permission to export reports.', 'rose');
      return;
    }
    const r = collectReportData(month);
    const curSym = NEST.ui.getCurrency().symbol;

    const summaryRows = [
      [cell('Household', 'String', 'Bold'), cell(r.hh.householdName)],
      [cell('Selected Month', 'String', 'Bold'), cell(NEST.ui.formatMonth(month))],
      [cell('Report Generated', 'String', 'Bold'), cell(new Date().toLocaleString('en-IN'))],
      [cell('Dataset Note', 'String', 'Bold'), cell(r.hh.isDemo ? 'Sample Demo Data' : 'Actual Household Records')],
      [cell(''), cell('')],
      [cell('Received Income (Actual)', 'String', 'Bold'), cell(r.canInc ? r.totalIncome : 'Restricted', r.canInc ? 'Number' : 'String', r.canInc ? 'Currency' : '')],
      [cell('Expected Income (Excluded from totals)', 'String'), cell(r.canInc ? r.totalExpected : 'Restricted', r.canInc ? 'Number' : 'String', r.canInc ? 'Currency' : '')],
      [cell('Actual Expenses (Linked once, no duplicates)', 'String', 'Bold'), cell(r.canExp ? r.totalExpenses : 'Restricted', r.canExp ? 'Number' : 'String', r.canExp ? 'Currency' : '')],
      [cell('Monthly Surplus / Deficit', 'String', 'Bold'), (r.canInc && r.canExp) ? cell(r.surplus, 'Number', 'CurrencyBold') : cell('Restricted')],
      [cell('Savings Contributions (Separate from expenses)', 'String'), cell(r.canSav ? r.savingsInMonth.reduce((s, c) => s + Number(c.amount), 0) : 'Restricted', r.canSav ? 'Number' : 'String', r.canSav ? 'Currency' : '')],
      [cell('Total Portfolio Recorded Value', 'String'), cell(r.canInv ? r.invCurrent : 'Restricted', r.canInv ? 'Number' : 'String', r.canInv ? 'Currency' : '')],
      [cell('Pending Bills (Not counted as paid)', 'String'), cell(r.pendingBills.reduce((s, b) => s + Number(b.amount), 0), 'Number', 'Currency')]
    ];

    const incRows = r.income.map(i => [
      cell(i.date),
      cell(i.source),
      cell(i.type === 'monthly' ? 'Monthly Recurring' : 'One-time Individual'),
      cell(r.memberName(i.memberId)),
      cell(i.status),
      cell(Number(i.amount), 'Number', 'Currency'),
      cell(i.note || '')
    ]);
    const incFoot = r.income.length ? [[
      cell('TOTAL RECORDED', 'String', 'Bold'), cell(''), cell(''), cell(''), cell(''),
      formulaCell(`=SUM(R2C6:R${r.income.length + 1}C6)`, 'CurrencyBold'), cell('Includes expected rows above; see Summary for actual received')
    ]] : [];

    const expRows = r.expenses.map(e => [
      cell(e.date),
      cell(e.description),
      cell(e.category),
      cell(r.memberName(e.paidBy)),
      cell(e.forType === 'household' ? 'Entire Household' : (e.forMembers || []).map(r.memberName).join(', ')),
      cell(e.paymentMethod),
      cell(e.linkedType ? `Linked (${e.linkedType})` : 'Direct'),
      cell(Number(e.amount), 'Number', 'Currency'),
      cell(e.note || '')
    ]);
    const expFoot = r.expenses.length ? [[
      cell('TOTAL EXPENSES', 'String', 'Bold'), cell(''), cell(''), cell(''), cell(''), cell(''), cell(''),
      formulaCell(`=SUM(R2C8:R${r.expenses.length + 1}C8)`, 'CurrencyBold'), cell('')
    ]] : [];

    const budRows = Object.entries(r.budgets.categories || {}).map(([cat, limit]) => {
      const spent = r.byCategory[cat] || 0;
      const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
      return [
        cell(cat),
        cell(Number(limit), 'Number', 'Currency'),
        cell(Number(spent), 'Number', 'Currency'),
        cell(Number(limit - spent), 'Number', 'Currency'),
        cell(`${pct}%`)
      ];
    });

    const loanRows = [];
    r.loans.forEach(l => {
      l.payments.forEach(p => {
        loanRows.push([
          cell(l.name),
          cell(l.lender),
          cell(p.dueDate),
          cell(p.paidDate || '—'),
          cell(p.status),
          cell(Number(p.amount), 'Number', 'Currency'),
          cell(Number(l.outstandingAmount), 'Number', 'Currency')
        ]);
      });
    });

    const savRows = r.savingsInMonth.map(c => [
      cell(c.date),
      cell(c.goalName),
      cell(r.memberName(c.memberId)),
      cell(Number(c.amount), 'Number', 'Currency'),
      cell(c.note || '')
    ]);

    const invRows = r.investments.map(i => [
      cell(i.name),
      cell(i.type),
      cell(i.ownershipType === 'joint' ? 'Joint Household' : r.memberName(i.ownerId)),
      cell(i.date),
      cell(Number(i.investedAmount), 'Number', 'Currency'),
      cell(Number(i.currentValue), 'Number', 'Currency'),
      cell(Number(i.currentValue - i.investedAmount), 'Number', 'Currency')
    ]);

    const workbookXml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:x="urn:schemas-microsoft-com:office:excel"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Default"><Font ss:FontName="Segoe UI" ss:Size="10" ss:Color="#354B59"/></Style>
    <Style ss:ID="Header">
      <Font ss:FontName="Segoe UI" ss:Size="10" ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#526D7D" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="Bold"><Font ss:FontName="Segoe UI" ss:Size="10" ss:Bold="1" ss:Color="#354B59"/></Style>
    <Style ss:ID="Currency"><NumberFormat ss:Format="&quot;${xmlEsc(curSym)}&quot;#,##0"/></Style>
    <Style ss:ID="CurrencyBold">
      <Font ss:FontName="Segoe UI" ss:Size="10" ss:Bold="1" ss:Color="#354B59"/>
      <NumberFormat ss:Format="&quot;${xmlEsc(curSym)}&quot;#,##0"/>
    </Style>
  </Styles>
  ${buildWorksheet('Summary', ['Metric', 'Value'], summaryRows, [], false)}
  ${buildWorksheet('Income', ['Date', 'Source', 'Type', 'Member', 'Status', 'Amount', 'Note'], incRows, incFoot)}
  ${buildWorksheet('Expenses', ['Date', 'Description', 'Category', 'Paid By', 'Expense For', 'Payment Method', 'Source', 'Amount', 'Note'], expRows, expFoot)}
  ${buildWorksheet('Budgets', ['Category', 'Planned Budget', 'Actual Spent', 'Remaining', 'Utilised'], budRows)}
  ${buildWorksheet('Loans', ['Loan Name', 'Lender', 'Due Date', 'Paid Date', 'Status', 'EMI Amount', 'Outstanding Balance'], loanRows)}
  ${buildWorksheet('Savings', ['Date', 'Goal', 'Contributing Member', 'Amount', 'Note'], savRows)}
  ${buildWorksheet('Investments', ['Name', 'Type', 'Owner', 'Investment Date', 'Invested Amount', 'Current Value', 'Change'], invRows)}
</Workbook>`;

    const blob = new Blob([workbookXml], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NEST-Financial-Report-${month}.xls`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    NEST.auth.logAudit(NEST.store.getActiveHouseholdId(), NEST.auth.getCurrentAccount()?.name || 'User', 'Downloaded Excel financial report', month);
    NEST.ui.toast(`Excel workbook downloaded for ${NEST.ui.formatMonth(month)}.`, 'sage');
  }

  function renderPrintableReportHtml(month) {
    const r = collectReportData(month);
    const ui = NEST.ui;
    const catItems = Object.entries(r.byCategory)
      .sort((a, b) => b[1] - a[1])
      .map(([label, value]) => ({ label, value, color: ui.CATEGORY_COLORS[label] || '#8299A8' }));
    const methodItems = Object.entries(r.byMethod)
      .sort((a, b) => b[1] - a[1])
      .map(([label, value]) => ({ label, value, color: ui.PAYMENT_METHOD_COLORS[label] || '#8299A8' }));

    const topCat = catItems[0];
    const savingsRate = r.totalIncome > 0 ? ((r.surplus / r.totalIncome) * 100).toFixed(1) : '0.0';

    return `
      <div class="report-paper" id="nest-report-paper">
        <div class="report-header">
          <div>
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px">
              <span style="color:#354B59;display:grid;place-items:center">${ui.icon('nestLogo')}</span>
              <span style="font-family:var(--font-serif);font-size:1.45rem;font-weight:700;letter-spacing:0.08em;color:#354B59">NEST</span>
            </div>
            <h2 style="font-size:1.25rem;margin-bottom:2px">Monthly Household Financial Report</h2>
            <p style="font-size:0.84rem;color:var(--text-secondary)">${ui.esc(r.hh.householdName)} · ${ui.esc(ui.formatMonth(month))}</p>
          </div>
          <div style="text-align:right;font-size:0.78rem;color:var(--text-tertiary)">
            <div>Generated ${ui.esc(new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }))}</div>
            <div>Prepared for ${ui.esc(NEST.auth.getCurrentAccount()?.name || 'Member')}</div>
            ${r.hh.isDemo ? `<div class="badge badge-blue" style="margin-top:6px">Sample Demo Data</div>` : ''}
          </div>
        </div>

        <div class="report-section">
          <div class="report-section-title">Executive Summary</div>
          <div class="grid-3" style="gap:12px">
            <div class="card-subtle">
              <div class="kv-label">Actual Received Income</div>
              <div class="kv-value" style="font-size:1.25rem;color:var(--sage)">${r.canInc ? ui.moneyPlain(r.totalIncome) : 'Restricted'}</div>
              ${r.canInc && r.totalExpected > 0 ? `<div style="font-size:0.72rem;color:var(--text-tertiary);margin-top:3px">+ ${ui.moneyPlain(r.totalExpected)} expected (not counted)</div>` : ''}
            </div>
            <div class="card-subtle">
              <div class="kv-label">Actual Expenses</div>
              <div class="kv-value" style="font-size:1.25rem">${r.canExp ? ui.moneyPlain(r.totalExpenses) : 'Restricted'}</div>
              <div style="font-size:0.72rem;color:var(--text-tertiary);margin-top:3px">${r.expenses.length} recorded transactions</div>
            </div>
            <div class="card-subtle">
              <div class="kv-label">Monthly Surplus / Deficit</div>
              <div class="kv-value" style="font-size:1.25rem;color:${r.surplus >= 0 ? 'var(--sage)' : 'var(--rose)'}">${(r.canInc && r.canExp) ? ui.moneyPlain(r.surplus, { showPlus: true }) : 'Restricted'}</div>
              <div style="font-size:0.72rem;color:var(--text-tertiary);margin-top:3px">Savings rate: ${(r.canInc && r.canExp) ? savingsRate + '%' : '—'}</div>
            </div>
          </div>
          ${topCat && r.canExp ? `<p style="font-size:0.84rem;color:var(--text-secondary);margin-top:12px;line-height:1.5">
            <strong>Observation:</strong> Highest spending category in ${ui.esc(ui.formatMonth(month))} was <strong>${ui.esc(topCat.label)}</strong> at <strong>${ui.moneyPlain(topCat.value)}</strong> (${((topCat.value / Math.max(r.totalExpenses, 1)) * 100).toFixed(1)}% of total expenses). Linked loan EMIs and recurring bills are counted once only. Savings contributions are excluded from ordinary expenses.
          </p>` : ''}
        </div>

        ${r.canInc ? `
        <div class="report-section">
          <div class="report-section-title">Income Breakdown</div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Date</th><th>Source</th><th>Member</th><th>Status</th><th class="num">Amount</th></tr></thead>
              <tbody>
                ${r.income.length ? r.income.map(i => `
                  <tr>
                    <td>${ui.formatDate(i.date)}</td>
                    <td>${ui.esc(i.source)}</td>
                    <td>${ui.esc(r.memberName(i.memberId))}</td>
                    <td><span class="badge ${i.status === 'received' ? 'badge-sage' : i.status === 'expected' ? 'badge-amber' : 'badge-rose'}">${ui.esc(i.status)}</span></td>
                    <td class="num">${ui.moneyPlain(i.amount)}</td>
                  </tr>
                `).join('') : `<tr><td colspan="5" style="text-align:center;color:var(--text-tertiary)">No income records for this month.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>` : ''}

        ${r.canExp ? `
        <div class="report-section">
          <div class="report-section-title">Category & Payment Method Analysis</div>
          <div class="grid-2" style="align-items:center">
            <div class="row" style="gap:16px">
              ${NEST.charts.buildStaticDonutSvg(catItems, 130)}
              <div style="flex:1;font-size:0.8rem">
                ${catItems.map(c => `<div class="row-between" style="padding:2px 0"><span><span class="legend-dot" style="display:inline-block;background:${c.color};margin-right:6px"></span>${ui.esc(c.label)}</span><strong>${ui.moneyPlain(c.value)}</strong></div>`).join('')}
              </div>
            </div>
            <div class="row" style="gap:16px">
              ${NEST.charts.buildStaticDonutSvg(methodItems, 130)}
              <div style="flex:1;font-size:0.8rem">
                ${methodItems.map(c => `<div class="row-between" style="padding:2px 0"><span><span class="legend-dot" style="display:inline-block;background:${c.color};margin-right:6px"></span>${ui.esc(c.label)}</span><strong>${ui.moneyPlain(c.value)}</strong></div>`).join('')}
              </div>
            </div>
          </div>
        </div>

        <div class="report-section">
          <div class="report-section-title">Budget Performance</div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Category</th><th class="num">Planned Budget</th><th class="num">Actual Spent</th><th class="num">Remaining</th><th class="num">Utilised</th></tr></thead>
              <tbody>
                ${Object.entries(r.budgets.categories || {}).map(([cat, lim]) => {
                  const sp = r.byCategory[cat] || 0;
                  const pct = lim > 0 ? (sp / lim) * 100 : 0;
                  return `<tr><td>${ui.esc(cat)}</td><td class="num">${ui.moneyPlain(lim)}</td><td class="num">${ui.moneyPlain(sp)}</td><td class="num" style="color:${lim - sp < 0 ? 'var(--rose)' : 'inherit'}">${ui.moneyPlain(lim - sp)}</td><td class="num">${pct.toFixed(0)}%</td></tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>` : ''}

        <div class="grid-2">
          ${r.canLoan ? `
          <div class="report-section">
            <div class="report-section-title">Loans & EMIs</div>
            ${r.loans.map(l => `
              <div style="padding:8px 0;border-bottom:1px solid #EEF2F4;font-size:0.83rem">
                <div class="row-between"><strong>${ui.esc(l.name)}</strong><span>${ui.moneyPlain(l.outstandingAmount)} left</span></div>
                <div style="font-size:0.75rem;color:var(--text-tertiary)">${ui.esc(l.lender)} · EMI ${ui.moneyPlain(l.emiAmount)}</div>
              </div>
            `).join('') || '<p style="font-size:0.82rem;color:var(--text-tertiary)">No active loans.</p>'}
          </div>` : ''}

          <div class="report-section">
            <div class="report-section-title">Pending Payments (Excluded from Expenses)</div>
            ${r.pendingBills.map(b => `
              <div style="padding:8px 0;border-bottom:1px solid #EEF2F4;font-size:0.83rem">
                <div class="row-between"><strong>${ui.esc(b.name)}</strong><span class="badge badge-amber">Pending</span></div>
                <div style="font-size:0.75rem;color:var(--text-tertiary)">Due ${ui.formatDate(b.nextDueDate)} · Est. ${ui.moneyPlain(b.amount)}</div>
              </div>
            `).join('') || '<p style="font-size:0.82rem;color:var(--text-tertiary)">No pending bills.</p>'}
          </div>
        </div>

        <div class="grid-2">
          ${r.canSav ? `
          <div class="report-section">
            <div class="report-section-title">Savings Contributions (Separate)</div>
            ${r.savingsInMonth.length ? r.savingsInMonth.map(c => `
              <div class="row-between" style="padding:6px 0;font-size:0.82rem;border-bottom:1px solid #EEF2F4">
                <span>${ui.esc(c.goalName)} <span style="color:var(--text-tertiary)">(${ui.esc(r.memberName(c.memberId))})</span></span>
                <strong>${ui.moneyPlain(c.amount)}</strong>
              </div>
            `).join('') : '<p style="font-size:0.82rem;color:var(--text-tertiary)">No contributions recorded this month.</p>'}
          </div>` : ''}

          ${r.canInv ? `
          <div class="report-section">
            <div class="report-section-title">Investment Summary</div>
            <div style="font-size:0.84rem;line-height:1.7">
              <div class="row-between"><span>Total Invested (Unique Holdings)</span><strong>${ui.moneyPlain(r.invInvested)}</strong></div>
              <div class="row-between"><span>Current Recorded Value</span><strong>${ui.moneyPlain(r.invCurrent)}</strong></div>
              <div class="row-between"><span>Overall Change</span><strong style="color:${r.invCurrent >= r.invInvested ? 'var(--sage)' : 'var(--rose)'}">${ui.moneyPlain(r.invCurrent - r.invInvested, { showPlus: true })}</strong></div>
            </div>
          </div>` : ''}
        </div>

        <div style="border-top:1px solid var(--border-subtle);padding-top:12px;margin-top:8px;font-size:0.72rem;color:var(--text-tertiary);display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px">
          <span>NEST — Plan today. Secure tomorrow. Together.</span>
          <span>Permissions applied for ${ui.esc(NEST.auth.getCurrentAccount()?.name || 'Member')}. Private records excluded when unauthorised.</span>
        </div>
      </div>
    `;
  }

  NEST.reports = {
    collectReportData,
    exportExcelWorkbook,
    renderPrintableReportHtml
  };
})();

