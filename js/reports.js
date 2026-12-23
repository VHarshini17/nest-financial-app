/* ============================================================================
   NEST Reports Engine (Updated — Excludes Budgets & Investments)
   - Excel Multi-Worksheet Workbook Export (.xls SpreadsheetML XML)
     Worksheets: Summary, Income, Expenses, Loans, Savings
   - Print-ready Professional PDF Report Builder (respects permissions!)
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
          ${headers.map(() => `<Column ss:AutoFitWidth="1" ss:Width="140"/>`).join('')}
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
    const canLoan = NEST.auth.can('viewLoans');
    const canSav = NEST.auth.can('viewSavings');

    const hh = NEST.store.getHouseholdSettings();
    const members = NEST.store.getMembers();
    const memberName = (id) => (members.find(m => m.id === id)?.name) || 'Household';

    const income = canInc ? NEST.store.getVisibleIncome({ month }) : [];
    const totalIncome = income.reduce((s, i) => s + (Number(i.amount) || 0), 0);

    const expenses = canExp ? NEST.store.getVisibleExpenses({ month }) : [];
    const totalExpenses = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);

    const byCategory = {};
    const byMethod = {};
    expenses.forEach(e => {
      byCategory[e.category] = (byCategory[e.category] || 0) + Number(e.amount);
      byMethod[e.paymentMethod] = (byMethod[e.paymentMethod] || 0) + Number(e.amount);
    });

    const loans = canLoan ? NEST.store.getVisibleLoans() : [];
    const { pending: pendingBills, completed: completedBills } = NEST.store.getRecurringSections(month);

    const savingsGoals = canSav ? NEST.store.getVisibleSavingsGoals() : [];
    const savingsInMonth = [];
    savingsGoals.forEach(g => {
      g.contributions.filter(c => (c.date || '').slice(0, 7) === month).forEach(c => {
        savingsInMonth.push({ goalName: g.name, ...c });
      });
    });

    return {
      month, hh, members, memberName,
      canInc, canExp, canLoan, canSav,
      income, totalIncome,
      expenses, totalExpenses,
      remainingBalance: totalIncome - totalExpenses,
      byCategory, byMethod, loans, pendingBills, completedBills,
      savingsGoals, savingsInMonth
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
      [cell(''), cell('')],
      [cell('Total Income', 'String', 'Bold'), cell(r.canInc ? r.totalIncome : 'Restricted', r.canInc ? 'Number' : 'String', r.canInc ? 'CurrencyBold' : '')],
      [cell('Total Expenses', 'String', 'Bold'), cell(r.canExp ? r.totalExpenses : 'Restricted', r.canExp ? 'Number' : 'String', r.canExp ? 'CurrencyBold' : '')],
      [cell('Remaining Balance / Surplus', 'String', 'Bold'), (r.canInc && r.canExp) ? cell(r.remainingBalance, 'Number', 'CurrencyBold') : cell('Restricted')],
      [cell('Savings Contributions (Separate from expenses)', 'String'), cell(r.canSav ? r.savingsInMonth.reduce((s, c) => s + Number(c.amount), 0) : 'Restricted', r.canSav ? 'Number' : 'String', r.canSav ? 'Currency' : '')]
    ];

    const incRows = r.income.map(i => [
      cell(i.type === 'monthly' ? (i.month || (i.date || '').slice(0, 7)) : i.date),
      cell(i.source),
      cell(i.type === 'monthly' ? 'Monthly Income' : 'Daily / Individual'),
      cell(r.memberName(i.memberId)),
      cell(Number(i.amount), 'Number', 'Currency'),
      cell(i.note || '')
    ]);
    const incFoot = r.income.length ? [[
      cell('TOTAL INCOME', 'String', 'Bold'), cell(''), cell(''), cell(''),
      formulaCell(`=SUM(R2C5:R${r.income.length + 1}C5)`, 'CurrencyBold'), cell('')
    ]] : [];

    const expRows = r.expenses.map(e => [
      cell(e.date),
      cell(e.description),
      cell(e.category),
      cell(r.memberName(e.paidBy)),
      cell(e.forType === 'household' ? 'Entire Household' : (e.forMembers || []).map(r.memberName).join(', ')),
      cell(e.paymentMethod),
      cell(Number(e.amount), 'Number', 'Currency'),
      cell(e.note || '')
    ]);
    const expFoot = r.expenses.length ? [[
      cell('TOTAL EXPENSES', 'String', 'Bold'), cell(''), cell(''), cell(''), cell(''), cell(''),
      formulaCell(`=SUM(R2C7:R${r.expenses.length + 1}C7)`, 'CurrencyBold'), cell('')
    ]] : [];

    const loanRows = [];
    r.loans.forEach(l => {
      l.payments.forEach(p => {
        loanRows.push([
          cell(l.name),
          cell(l.lender),
          cell(p.dueDate),
          cell(p.paidDate || '—'),
          cell(p.status === 'paid' ? 'Completed' : 'Pending'),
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

    const workbookXml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:x="urn:schemas-microsoft-com:office:excel"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Default"><Font ss:FontName="Segoe UI" ss:Size="10" ss:Color="#2C221E"/></Style>
    <Style ss:ID="Header">
      <Font ss:FontName="Segoe UI" ss:Size="10" ss:Bold="1" ss:Color="#FAF7F2"/>
      <Interior ss:Color="#2A1F1A" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="Bold"><Font ss:FontName="Segoe UI" ss:Size="10" ss:Bold="1" ss:Color="#2C221E"/></Style>
    <Style ss:ID="Currency"><NumberFormat ss:Format="&quot;${xmlEsc(curSym)}&quot;#,##0"/></Style>
    <Style ss:ID="CurrencyBold">
      <Font ss:FontName="Segoe UI" ss:Size="10" ss:Bold="1" ss:Color="#2C221E"/>
      <NumberFormat ss:Format="&quot;${xmlEsc(curSym)}&quot;#,##0"/>
    </Style>
  </Styles>
  ${buildWorksheet('Summary', ['Metric', 'Value'], summaryRows, [], false)}
  ${buildWorksheet('Income', ['Date / Month', 'Source', 'Type', 'Contributor', 'Amount', 'Note'], incRows, incFoot)}
  ${buildWorksheet('Expenses', ['Date', 'Description', 'Category', 'Paid By', 'Expense For', 'Payment Method', 'Amount', 'Note'], expRows, expFoot)}
  ${buildWorksheet('Loans', ['Loan Name', 'Lender', 'Due Date', 'Paid Date', 'Status', 'EMI Amount', 'Outstanding Balance'], loanRows)}
  ${buildWorksheet('Savings', ['Date', 'Goal', 'Contributor', 'Amount', 'Note'], savRows)}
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
      .map(([label, value]) => ({ label, value, color: ui.CATEGORY_COLORS[label] || '#8A705C' }));
    const methodItems = Object.entries(r.byMethod)
      .sort((a, b) => b[1] - a[1])
      .map(([label, value]) => ({ label, value, color: ui.PAYMENT_METHOD_COLORS[label] || '#8A705C' }));

    return `
      <div class="report-paper" id="nest-report-paper">
        <div class="report-header">
          <div>
            <div style="display:flex;align-items:center;gap:10px;margin-bottom:6px">
              <span style="color:#2A1F1A;display:grid;place-items:center">${ui.icon('nestLogo')}</span>
              <span style="font-family:var(--font-serif);font-size:1.45rem;font-weight:700;letter-spacing:0.08em;color:#2A1F1A">NEST</span>
            </div>
            <h2 style="font-size:1.25rem;margin-bottom:2px">Monthly Household Financial Report</h2>
            <p style="font-size:0.84rem;color:var(--text-secondary)">${ui.esc(r.hh.householdName)} · ${ui.esc(ui.formatMonth(month))}</p>
          </div>
          <div style="text-align:right;font-size:0.78rem;color:var(--text-tertiary)">
            <div>Generated ${ui.esc(new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }))}</div>
            <div>Prepared for ${ui.esc(NEST.auth.getCurrentAccount()?.name || 'Member')}</div>
          </div>
        </div>

        <div class="report-section">
          <div class="report-section-title">Monthly Financial Summary</div>
          <div class="grid-3" style="gap:12px">
            <div class="card-subtle">
              <div class="kv-label">Total Income</div>
              <div class="kv-value" style="font-size:1.25rem;color:var(--sage)">${r.canInc ? ui.moneyPlain(r.totalIncome) : 'Restricted'}</div>
              <div style="font-size:0.72rem;color:var(--text-tertiary);margin-top:3px">${r.income.length} income entr${r.income.length === 1 ? 'y' : 'ies'}</div>
            </div>
            <div class="card-subtle">
              <div class="kv-label">Total Expenses</div>
              <div class="kv-value" style="font-size:1.25rem">${r.canExp ? ui.moneyPlain(r.totalExpenses) : 'Restricted'}</div>
              <div style="font-size:0.72rem;color:var(--text-tertiary);margin-top:3px">${r.expenses.length} expense transactions</div>
            </div>
            <div class="card-subtle">
              <div class="kv-label">Remaining Balance / Surplus</div>
              <div class="kv-value" style="font-size:1.25rem;color:${r.remainingBalance >= 0 ? 'var(--sage)' : 'var(--rose)'}">${(r.canInc && r.canExp) ? ui.moneyPlain(r.remainingBalance, { showPlus: r.remainingBalance > 0 }) : 'Restricted'}</div>
              <div style="font-size:0.72rem;color:var(--text-tertiary);margin-top:3px">Income minus expenses</div>
            </div>
          </div>
        </div>

        ${r.canInc ? `
        <div class="report-section">
          <div class="report-section-title">Income Breakdown</div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Date / Month</th><th>Source</th><th>Type</th><th>Contributor</th><th class="num">Amount</th></tr></thead>
              <tbody>
                ${r.income.length ? r.income.map(i => `
                  <tr>
                    <td>${i.type === 'monthly' ? ui.formatMonth(i.month || (i.date || '').slice(0, 7)) : ui.formatDate(i.date)}</td>
                    <td>${ui.esc(i.source)}</td>
                    <td>${i.type === 'monthly' ? 'Monthly' : 'Daily / Individual'}</td>
                    <td>${ui.esc(r.memberName(i.memberId))}</td>
                    <td class="num" style="font-weight:650">${ui.moneyPlain(i.amount)}</td>
                  </tr>
                `).join('') : `<tr><td colspan="5" style="text-align:center;color:var(--text-tertiary)">No income records for this month.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>` : ''}

        ${r.canExp ? `
        <div class="report-section">
          <div class="report-section-title">Expense & Payment Method Charts</div>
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
          <div class="report-section-title">Expense Transaction History</div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Paid By</th><th>Method</th><th class="num">Amount</th></tr></thead>
              <tbody>
                ${r.expenses.length ? r.expenses.map(e => `
                  <tr>
                    <td>${ui.formatDate(e.date)}</td>
                    <td>${ui.esc(e.description)}</td>
                    <td>${ui.esc(e.category)}</td>
                    <td>${ui.esc(r.memberName(e.paidBy))}</td>
                    <td>${ui.esc(e.paymentMethod)}</td>
                    <td class="num">${ui.moneyPlain(e.amount)}</td>
                  </tr>
                `).join('') : `<tr><td colspan="6" style="text-align:center;color:var(--text-tertiary)">No expenses recorded for this month.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>` : ''}

        <div class="grid-2">
          ${r.canLoan ? `
          <div class="report-section">
            <div class="report-section-title">Loans & EMIs</div>
            ${r.loans.map(l => `
              <div style="padding:8px 0;border-bottom:1px solid var(--border-subtle);font-size:0.83rem">
                <div class="row-between"><strong>${ui.esc(l.name)}</strong><span>${ui.moneyPlain(l.outstandingAmount)} left</span></div>
                <div style="font-size:0.75rem;color:var(--text-tertiary)">${ui.esc(l.lender)} · EMI ${ui.moneyPlain(l.emiAmount)}</div>
              </div>
            `).join('') || '<p style="font-size:0.82rem;color:var(--text-tertiary)">No active loans.</p>'}
          </div>` : ''}

          <div class="report-section">
            <div class="report-section-title">Payment History & Pending Bills</div>
            ${r.completedBills.map(b => `
              <div style="padding:6px 0;border-bottom:1px solid var(--border-subtle);font-size:0.82rem">
                <div class="row-between"><strong>${ui.esc(b.name)}</strong><span class="badge badge-sage">Completed</span></div>
              </div>
            `).join('')}
            ${r.pendingBills.map(b => `
              <div style="padding:6px 0;border-bottom:1px solid var(--border-subtle);font-size:0.82rem">
                <div class="row-between"><strong>${ui.esc(b.name)}</strong><span class="badge badge-amber">Pending · ${ui.moneyPlain(b.amount)}</span></div>
              </div>
            `).join('')}
            ${!r.completedBills.length && !r.pendingBills.length ? '<p style="font-size:0.82rem;color:var(--text-tertiary)">No scheduled bills.</p>' : ''}
          </div>
        </div>

        <div style="border-top:1px solid var(--border-subtle);padding-top:12px;margin-top:8px;font-size:0.72rem;color:var(--text-tertiary);display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px">
          <span>NEST — Household Finance Management</span>
          <span>Permissions applied for ${ui.esc(NEST.auth.getCurrentAccount()?.name || 'Member')}.</span>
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
