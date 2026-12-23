/* ============================================================================
   NEST Loan & EMI Management
   - Never auto-marks an EMI as paid when due date passes!
   - Confirm actual payment date, amount & optional principal breakdown
   - Automatically adds to Expenses (or links existing expense to avoid duplicates)
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};
  NEST.pages = NEST.pages || {};

  function openAddLoanModal() {
    const ui = NEST.ui;
    const members = NEST.store.getMembers();
    ui.openModal({
      title: 'Add Existing Loan',
      subtitle: 'Track loan balances and EMI schedules manually.',
      size: 'lg',
      bodyHtml: `
        <form id="loan-form" class="form-grid">
          <div class="field">
            <label>Loan name</label>
            <input name="name" class="input" placeholder="e.g. Home Loan, Education Loan" required />
          </div>
          <div class="field">
            <label>Lender</label>
            <input name="lender" class="input" placeholder="e.g. HDFC Bank, SBI" required />
          </div>
          <div class="field">
            <label>Original amount (${ui.getCurrency().symbol})</label>
            <input name="originalAmount" type="number" min="1" class="input" required />
          </div>
          <div class="field">
            <label>Outstanding amount (${ui.getCurrency().symbol})</label>
            <input name="outstandingAmount" type="number" min="0" class="input" required />
          </div>
          <div class="field">
            <label>EMI amount (${ui.getCurrency().symbol})</label>
            <input name="emiAmount" type="number" min="1" class="input" required />
          </div>
          <div class="field">
            <label>EMI due day of month</label>
            <input name="dueDay" type="number" min="1" max="28" class="input" value="5" required />
          </div>
          <div class="field">
            <label>Interest rate (% p.a., optional)</label>
            <input name="interestRate" type="number" min="0" step="0.01" class="input" placeholder="8.65" />
          </div>
          <div class="field">
            <label>Responsible member</label>
            <select name="memberId" class="select">
              ${members.map(m => `<option value="${m.id}" ${m.id === NEST.auth.getCurrentMemberId() ? 'selected' : ''}>${ui.esc(m.name)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>Start date</label>
            <input name="startDate" type="date" class="input" value="2026-01-05" required />
          </div>
          <div class="field">
            <label>End date</label>
            <input name="endDate" type="date" class="input" value="2031-01-05" required />
          </div>
          <div class="field span-2">
            <label class="check-row">
              <input type="checkbox" name="isPrivate" />
              <span>Keep private (visible only to you and Household Admin)</span>
            </label>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="loan-form" class="btn btn-primary">Add Loan</button>
      `,
      onMount: (el) => {
        el.querySelector('#loan-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const day = String(Math.min(28, Number(fd.get('dueDay')) || 5)).padStart(2, '0');
          const dueDate = `${NEST.state.selectedMonth}-${day}`;
          const emi = Number(fd.get('emiAmount'));
          const d = NEST.store.loadData();
          d.loans.unshift({
            id: ui.uid('loan'),
            name: fd.get('name').trim(),
            lender: fd.get('lender').trim(),
            originalAmount: Number(fd.get('originalAmount')),
            outstandingAmount: Number(fd.get('outstandingAmount')),
            emiAmount: emi,
            dueDay: Number(day),
            interestRate: fd.get('interestRate') ? Number(fd.get('interestRate')) : null,
            startDate: fd.get('startDate'),
            endDate: fd.get('endDate'),
            memberId: fd.get('memberId'),
            isPrivate: fd.get('isPrivate') === 'on',
            payments: [{
              id: ui.uid('lp'),
              month: NEST.state.selectedMonth,
              dueDate,
              paidDate: '',
              amount: emi,
              principalPortion: null,
              interestPortion: null,
              status: 'pending',
              expenseId: null,
              note: 'Pending confirmation'
            }]
          });
          NEST.store.pushActivity(`Loan added (${fd.get('name').trim()})`, 'Loans', fd.get('memberId'));
          NEST.store.saveData();
          ui.closeModal();
          ui.toast('Loan added to household tracker.', 'sage');
          NEST.refresh();
        });
      }
    });
  }

  function openMarkEmiPaidModal(loan, payment) {
    const ui = NEST.ui;
    const unlinkedExpenses = NEST.store.getVisibleExpenses({ month: payment.month }).filter(e => !e.linkedType);
    ui.openModal({
      title: `Confirm EMI Payment`,
      subtitle: `${loan.name} · Due ${ui.formatDate(payment.dueDate)}`,
      bodyHtml: `
        <form id="emi-pay-form" class="form-grid">
          <div class="field">
            <label>Actual payment date</label>
            <input name="paidDate" type="date" class="input" value="2026-12-23" required />
          </div>
          <div class="field">
            <label>Amount paid (${ui.getCurrency().symbol})</label>
            <input name="amount" type="number" min="1" step="0.01" class="input" value="${payment.amount}" required />
          </div>
          <div class="field">
            <label>Principal portion (optional)</label>
            <input name="principalPortion" type="number" min="0" step="0.01" class="input" value="${payment.principalPortion != null ? payment.principalPortion : ''}" placeholder="Reduces outstanding balance" />
          </div>
          <div class="field">
            <label>Payment method</label>
            <select name="paymentMethod" class="select">
              ${ui.PAYMENT_METHODS.map(pm => `<option value="${pm}" ${pm === 'Bank / Net Banking' ? 'selected' : ''}>${pm}</option>`).join('')}
            </select>
          </div>
          ${unlinkedExpenses.length ? `
            <div class="field span-2">
              <label>Link to an existing expense instead? (Prevents duplicates)</label>
              <select name="existingExpenseId" class="select">
                <option value="">No — create a new expense automatically</option>
                ${unlinkedExpenses.map(e => `<option value="${e.id}">${ui.esc(e.description)} · ${ui.moneyPlain(e.amount)} (${ui.formatDate(e.date)})</option>`).join('')}
              </select>
            </div>
          ` : ''}
        </form>
        <div class="callout info" style="margin-top:14px;font-size:0.8rem">
          ${ui.icon('info')}
          <span>Confirming adds this EMI to Expenses once (or links your existing entry). Principal breakdown updates the outstanding balance.</span>
        </div>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="emi-pay-form" class="btn btn-primary">${ui.icon('check')} Confirm as Paid</button>
      `,
      onMount: (el) => {
        el.querySelector('#emi-pay-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const res = NEST.store.confirmLoanEmiPayment(loan.id, payment.id, {
            paidDate: fd.get('paidDate'),
            amount: fd.get('amount'),
            principalPortion: fd.get('principalPortion'),
            paymentMethod: fd.get('paymentMethod'),
            existingExpenseId: fd.get('existingExpenseId') || null
          });
          if (!res.ok) { ui.toast(res.error, 'rose'); return; }
          ui.closeModal();
          ui.toast(fd.get('existingExpenseId') ? 'EMI linked to existing expense (no duplicate created).' : 'EMI confirmed and added to Expenses.', 'sage');
          NEST.refresh();
        });
      }
    });
  }

  NEST.pages.loans = function (container) {
    const ui = NEST.ui;
    if (!NEST.auth.can('viewLoans')) {
      container.innerHTML = ui.restrictedView('Loans');
      return;
    }

    const loans = NEST.store.getVisibleLoans();
    const totalOut = loans.reduce((s, l) => s + Number(l.outstandingAmount), 0);
    const totalOrig = loans.reduce((s, l) => s + Number(l.originalAmount), 0);
    const totalEmi = loans.reduce((s, l) => s + Number(l.emiAmount), 0);
    const paidPct = totalOrig > 0 ? ((totalOrig - totalOut) / totalOrig) * 100 : 0;

    container.innerHTML = `
      <div class="stack-lg">
        <div class="page-header">
          <div>
            <h1>Loan Management</h1>
            <p>EMIs stay <strong>pending</strong> past their due date until you confirm payment.</p>
          </div>
          ${NEST.auth.can('manageRecurring') || NEST.auth.isAdmin() ? `<button class="btn btn-primary" id="btn-add-loan">${ui.icon('plus')} Add Loan</button>` : ''}
        </div>

        <div class="grid-3">
          <div class="stat-card">
            <div class="stat-top"><span class="stat-label">Total Outstanding Balance</span><span class="stat-icon">${ui.icon('loan')}</span></div>
            <div class="stat-value">${ui.money(totalOut)}</div>
            <div class="stat-meta">Repaid ${paidPct.toFixed(1)}% of ${ui.money(totalOrig)}</div>
          </div>
          <div class="stat-card">
            <div class="stat-top"><span class="stat-label">Monthly EMI Commitment</span><span class="stat-icon amber">${ui.icon('calendar')}</span></div>
            <div class="stat-value">${ui.money(totalEmi)}</div>
            <div class="stat-meta">Across ${loans.length} active loan${loans.length === 1 ? '' : 's'}</div>
          </div>
          <div class="stat-card">
            <div class="stat-top"><span class="stat-label">Pending Confirmation</span><span class="stat-icon rose">${ui.icon('alert')}</span></div>
            <div class="stat-value">${loans.reduce((s, l) => s + l.payments.filter(p => p.status === 'pending').length, 0)}</div>
            <div class="stat-meta">Never auto-marked as paid</div>
          </div>
        </div>

        <div class="stack-md">
          ${loans.length ? loans.map(loan => {
            const m = NEST.store.getMemberById(loan.memberId);
            const pct = loan.originalAmount > 0 ? Math.min(100, ((loan.originalAmount - loan.outstandingAmount) / loan.originalAmount) * 100) : 0;
            const pending = loan.payments.filter(p => p.status === 'pending');
            const history = [...loan.payments].sort((a, b) => (b.dueDate || '').localeCompare(a.dueDate || ''));
            return `
              <div class="card">
                <div class="row-between row-wrap" style="margin-bottom:14px">
                  <div class="row" style="gap:12px">
                    ${ui.renderAvatar(m?.avatar, m?.name, 'md')}
                    <div>
                      <h3 style="font-size:1.08rem">${ui.esc(loan.name)} ${loan.isPrivate ? `<span class="badge">${ui.icon('lock')} Private</span>` : ''}</h3>
                      <div style="font-size:0.8rem;color:var(--text-tertiary)">${ui.esc(loan.lender)} · ${loan.interestRate ? `${loan.interestRate}% p.a.` : 'Rate N/A'} · Due ${loan.dueDay}th monthly · ${ui.esc(m?.name || '')}</div>
                    </div>
                  </div>
                  <div style="text-align:right">
                    <div class="kv-label">Outstanding Balance</div>
                    <div style="font-size:1.25rem;font-weight:700;color:var(--text-primary)">${ui.money(loan.outstandingAmount)}</div>
                  </div>
                </div>

                <div style="margin-bottom:14px">
                  <div class="row-between" style="font-size:0.78rem;color:var(--text-secondary);margin-bottom:5px">
                    <span>Repayment Progress</span>
                    <strong>${pct.toFixed(1)}% repaid</strong>
                  </div>
                  <div class="progress lg"><div class="progress-fill sage" style="width:${pct.toFixed(1)}%"></div></div>
                </div>

                <div class="grid-4" style="gap:10px;margin-bottom:16px">
                  <div class="card-subtle" style="padding:10px 12px"><div class="kv-label">Original</div><div class="kv-value">${ui.money(loan.originalAmount)}</div></div>
                  <div class="card-subtle" style="padding:10px 12px"><div class="kv-label">EMI</div><div class="kv-value">${ui.money(loan.emiAmount)}</div></div>
                  <div class="card-subtle" style="padding:10px 12px"><div class="kv-label">Start Date</div><div class="kv-value" style="font-size:0.84rem">${ui.formatDate(loan.startDate)}</div></div>
                  <div class="card-subtle" style="padding:10px 12px"><div class="kv-label">End Date</div><div class="kv-value" style="font-size:0.84rem">${ui.formatDate(loan.endDate)}</div></div>
                </div>

                <div class="stack-md">
                  <div>
                    <div class="row-between" style="margin-bottom:8px">
                      <span style="font-size:0.78rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--amber)">Pending EMIs (${pending.length})</span>
                    </div>
                    ${pending.length ? `
                      <div class="table-wrap">
                        <table class="data-table">
                          <thead><tr><th>Due Date</th><th class="num">EMI Amount</th><th>Status</th><th class="num">Action</th></tr></thead>
                          <tbody>
                            ${pending.map(p => {
                              const isOverdue = p.dueDate < '2026-12-23';
                              return `
                                <tr>
                                  <td>${ui.formatDate(p.dueDate)}</td>
                                  <td class="num" style="font-weight:620">${ui.money(p.amount)}</td>
                                  <td>${isOverdue ? `<span class="badge badge-rose">Overdue · Pending</span>` : `<span class="badge badge-amber">Pending</span>`}</td>
                                  <td class="num"><button class="btn btn-gold btn-sm" data-pay-emi="${loan.id}|${p.id}">${ui.icon('check')} Mark as Paid</button></td>
                                </tr>
                              `;
                            }).join('')}
                          </tbody>
                        </table>
                      </div>
                    ` : `<p style="font-size:0.82rem;color:var(--text-tertiary)">No pending EMIs.</p>`}
                  </div>

                  <div>
                    <div class="row-between" style="margin-bottom:8px">
                      <span style="font-size:0.78rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--sage)">Completed EMI History (${history.filter(p => p.status === 'paid').length})</span>
                    </div>
                    ${history.filter(p => p.status === 'paid').length ? `
                      <div class="table-wrap">
                        <table class="data-table">
                          <thead><tr><th>Due Date</th><th>Paid Date</th><th class="num">EMI Paid</th><th class="num">Principal</th><th>Status</th></tr></thead>
                          <tbody>
                            ${history.filter(p => p.status === 'paid').map(p => `
                              <tr>
                                <td>${ui.formatDate(p.dueDate)}</td>
                                <td>${ui.formatDate(p.paidDate)}</td>
                                <td class="num" style="font-weight:620">${ui.money(p.amount)}</td>
                                <td class="num">${p.principalPortion != null ? ui.money(p.principalPortion) : '—'}</td>
                                <td><span class="badge badge-sage">Paid${p.expenseId ? ' · In Expenses' : ''}</span></td>
                              </tr>
                            `).join('')}
                          </tbody>
                        </table>
                      </div>
                    ` : `<p style="font-size:0.82rem;color:var(--text-tertiary)">No completed EMI records yet.</p>`}
                  </div>
                </div>
              </div>
            `;
          }).join('') : `<div class="card"><div class="empty-state"><p style="margin:0">No loans added yet. Track your existing loans and EMIs manually.</p></div></div>`}
        </div>
      </div>
    `;

    const addBtn = container.querySelector('#btn-add-loan');
    if (addBtn) addBtn.addEventListener('click', openAddLoanModal);

    container.querySelectorAll('[data-pay-emi]').forEach(btn => {
      btn.addEventListener('click', () => {
        const [loanId, payId] = btn.dataset.payEmi.split('|');
        const loan = loans.find(l => l.id === loanId);
        const payment = loan?.payments.find(p => p.id === payId);
        if (loan && payment) openMarkEmiPaidModal(loan, payment);
      });
    });
  };
})();

