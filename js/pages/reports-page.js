/* ============================================================================
   NEST Reports & Downloads Page
   - Select any month
   - Download Excel Multi-Worksheet Workbook (.xls SpreadsheetML)
   - Print / Save as PDF (dedicated clean print layout)
   - Strictly honours user permissions & pending vs actual rules
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};
  NEST.pages = NEST.pages || {};

  NEST.pages.reports = function (container) {
    const ui = NEST.ui;
    if (!NEST.auth.can('viewReports')) {
      container.innerHTML = ui.restrictedView('Reports & Downloads');
      return;
    }

    const months = NEST.store.getAvailableMonths();
    const selMonth = NEST.state.selectedMonth;

    container.innerHTML = `
      <div class="stack-lg">
        <div class="page-header no-print">
          <div>
            <h1>Reports & Downloads</h1>
            <p>Export complete, permission-aware monthly household reports as PDF or multi-sheet Excel workbook.</p>
          </div>
          <div class="page-actions">
            <select class="select" id="rep-month-select" style="width:auto;min-width:170px">
              ${months.map(m => `<option value="${m}" ${m === selMonth ? 'selected' : ''}>${ui.formatMonth(m)}</option>`).join('')}
            </select>
            <button class="btn btn-secondary" id="btn-export-excel">${ui.icon('download')} Download Excel</button>
            <button class="btn btn-primary" id="btn-export-pdf">${ui.icon('print')} Save / Print PDF</button>
          </div>
        </div>

        <div class="callout info no-print">
          ${ui.icon('shield')}
          <div>
            Reports include <strong>actual recorded transactions only</strong>, keep pending payments separate, exclude savings contributions from ordinary expenses, never double-count linked expenses, and omit any section you don't have permission to access.
            Excel exports include 7 separate tabs: <code>Summary</code>, <code>Income</code>, <code>Expenses</code>, <code>Budgets</code>, <code>Loans</code>, <code>Savings</code>, and <code>Investments</code>.
          </div>
        </div>

        <div id="rep-preview-wrap">
          ${NEST.reports.renderPrintableReportHtml(selMonth)}
        </div>
      </div>
    `;

    const sel = container.querySelector('#rep-month-select');
    sel.addEventListener('change', (e) => {
      NEST.state.selectedMonth = e.target.value;
      NEST.refresh();
    });

    container.querySelector('#btn-export-excel').addEventListener('click', () => {
      NEST.reports.exportExcelWorkbook(sel.value);
    });

    container.querySelector('#btn-export-pdf').addEventListener('click', () => {
      NEST.auth.logAudit(NEST.store.getActiveHouseholdId(), NEST.auth.getCurrentAccount()?.name || 'User', 'Printed / exported PDF financial report', sel.value);
      window.print();
    });
  };
})();

