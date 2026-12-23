/* ============================================================================
   NEST Expense Management
   - No expense categories (uses Payment Methods only: Cash, Bank Transfer, UPI, Card)
   - Main view: Total Expenses, Member-wise Paid Summary (with original avatars),
     and Payment Method Breakdown
   - Separate View Transaction History view with Month, Member & Method filters
   - Smart Matching: Detects matching pending recurring payments or EMIs
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};
  NEST.pages = NEST.pages || {};

  let viewMode = 'summary'; // 'summary' | 'history'
  let historyMonthFilter = null; // null = follow selectedMonth, '' = all months
  let filterMember = '';
  let filterMethod = '';
  let searchQuery = '';

  function normalizeMethod(pm) {
    if (pm === 'Bank / Net Banking') return 'Bank / Net Banking / Bank Transfer';
    if (pm === 'Card (Debit / Credit)' || pm === 'Debit or Credit Card') return 'Debit / Credit Card';
    return pm || 'UPI';
  }

  function openExpenseModal(editEntry = null) {
    const ui = NEST.ui;
    const members = NEST.store.getMembers();
    const isEdit = !!editEntry;
    let forType = editEntry?.forType || 'household';
    let forMembers = new Set(editEntry?.forMembers || []);
    const curMethod = normalizeMethod(editEntry?.paymentMethod || 'UPI');

    ui.openModal({
      title: isEdit ? 'Edit Expense' : 'Add Expense',
      subtitle: 'Do not enter bank account numbers, card numbers, passwords or UPI PINs.',
      size: 'lg',
      bodyHtml: `
        <form id="expense-form" class="form-grid">
          <div class="field span-2">
            <label>Description</label>
            <input name="description" class="input" placeholder="e.g. Monthly Groceries, Electricity Bill, School Fees" value="${ui.esc(editEntry?.description || '')}" required />
          </div>
          <div class="field">
            <label>Amount (${ui.getCurrency().symbol})</label>
            <input name="amount" type="number" min="1" step="0.01" class="input" placeholder="2450" value="${editEntry?.amount || ''}" required />
          </div>
          <div class="field">
            <label>Date</label>
            <input name="date" type="date" class="input" value="${editEntry?.date || (NEST.state.selectedMonth + '-23')}" required />
          </div>
          <div class="field span-2">
            <label>Payment method</label>
            <select name="paymentMethod" class="select" required>
              ${ui.PAYMENT_METHODS.map(pm => `<option value="${pm}" ${curMethod === pm ? 'selected' : ''}>${pm}</option>`).join('')}
            </select>
          </div>
          <div class="field span-2">
            <label>Who paid?</label>
            <div class="chip-group" id="paid-by-group">
              ${members.map(m => {
                const active = (editEntry?.paidBy || NEST.auth.getCurrentMemberId() || members[0]?.id) === m.id;
                return `<button type="button" class="select-chip ${active ? 'active' : ''}" data-paid-by="${m.id}">
                  ${ui.renderAvatar(m.avatar, m.name, 'xs')}<span>${ui.esc(m.name)}</span>
                </button>`;
              }).join('')}
            </div>
            <input type="hidden" name="paidBy" value="${editEntry?.paidBy || NEST.auth.getCurrentMemberId() || members[0]?.id || ''}" />
          </div>
          <div class="field span-2">
            <label>Who is this expense for?</label>
            <div class="chip-group" style="margin-bottom:8px">
              <button type="button" class="select-chip ${forType === 'household' ? 'active' : ''}" data-for-type="household">${ui.icon('family')} Entire household</button>
              <button type="button" class="select-chip ${forType === 'single' ? 'active' : ''}" data-for-type="single">One family member</button>
              <button type="button" class="select-chip ${forType === 'multiple' ? 'active' : ''}" data-for-type="multiple">Multiple family members</button>
            </div>
            <div id="for-members-wrap" style="display:${forType === 'household' ? 'none' : 'flex'}" class="chip-group">
              ${members.map(m => `
                <button type="button" class="select-chip ${forMembers.has(m.id) ? 'active' : ''}" data-for-member="${m.id}">
                  ${ui.renderAvatar(m.avatar, m.name, 'xs')}<span>${ui.esc(m.name)}</span>
                </button>
              `).join('')}
            </div>
          </div>
          <div class="field span-2">
            <label>Optional note</label>
            <textarea name="note" class="textarea" placeholder="Receipt details or context...">${ui.esc(editEntry?.note || '')}</textarea>
          </div>
          <div class="field span-2">
            <label class="check-row">
              <input type="checkbox" name="isPrivate" ${editEntry?.isPrivate ? 'checked' : ''} />
              <span>Keep private (visible only to you and Household Administrator)</span>
            </label>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="expense-form" class="btn btn-gold">${isEdit ? 'Save Changes' : 'Save Expense'}</button>
      `,
      onMount: (el) => {
        const paidInput = el.querySelector('input[name="paidBy"]');
        el.querySelectorAll('[data-paid-by]').forEach(btn => {
          btn.addEventListener('click', () => {
            el.querySelectorAll('[data-paid-by]').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            paidInput.value = btn.dataset.paidBy;
          });
        });

        const wrap = el.querySelector('#for-members-wrap');
        el.querySelectorAll('[data-for-type]').forEach(btn => {
          btn.addEventListener('click', () => {
            forType = btn.dataset.forType;
            el.querySelectorAll('[data-for-type]').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            wrap.style.display = forType === 'household' ? 'none' : 'flex';
            if (forType === 'single' && forMembers.size > 1) {
              const first = Array.from(forMembers)[0];
              forMembers = new Set([first]);
              wrap.querySelectorAll('[data-for-member]').forEach(mb => mb.classList.toggle('active', mb.dataset.forMember === first));
            }
          });
        });

        wrap.querySelectorAll('[data-for-member]').forEach(btn => {
          btn.addEventListener('click', () => {
            const id = btn.dataset.forMember;
            if (forType === 'single') {
              forMembers = new Set([id]);
              wrap.querySelectorAll('[data-for-member]').forEach(mb => mb.classList.toggle('active', mb.dataset.forMember === id));
            } else {
              if (forMembers.has(id)) forMembers.delete(id);
              else forMembers.add(id);
              btn.classList.toggle('active', forMembers.has(id));
            }
          });
        });

        el.querySelector('#expense-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          if (forType !== 'household' && forMembers.size === 0) {
            ui.toast('Please select at least one family member in "Who is this expense for?".', 'amber');
            return;
          }
          const payload = {
            description: fd.get('description').trim(),
            amount: Number(fd.get('amount')),
            category: editEntry?.category || '',
            date: fd.get('date'),
            month: (fd.get('date') || '').slice(0, 7),
            paidBy: fd.get('paidBy'),
            forType,
            forMembers: forType === 'household' ? [] : Array.from(forMembers),
            paymentMethod: fd.get('paymentMethod'),
            note: fd.get('note').trim(),
            isPrivate: fd.get('isPrivate') === 'on'
          };

          const d = NEST.store.loadData();
          if (isEdit) {
            Object.assign(editEntry, payload);
            NEST.store.pushActivity(`Expense updated (${payload.description})`, 'Expenses', payload.paidBy);
            NEST.store.saveData();
            ui.closeModal();
            ui.toast('Expense updated.', 'sage');
            NEST.refresh();
            return;
          }

          const newExp = { id: ui.uid('ex'), linkedType: null, linkedId: null, ...payload };
          d.expenses.unshift(newExp);
          const payer = NEST.store.getMemberById(payload.paidBy);
          NEST.store.pushActivity(`Expense recorded by ${payer?.name || 'member'}`, 'Expenses', payload.paidBy);
          NEST.store.saveData();

          const matches = NEST.store.findPossibleScheduledMatches(payload);
          ui.closeModal();
          if (matches.length) {
            showMatchLinkModal(newExp, matches);
          } else {
            ui.toast('Expense recorded.', 'sage');
            NEST.refresh();
          }
        });
      }
    });
  }

  NEST.pages.openExpenseModal = openExpenseModal;

  function showMatchLinkModal(expense, matches) {
    const ui = NEST.ui;
    ui.openModal({
      title: 'Possible Scheduled Payment Match',
      subtitle: 'Link this expense to a pending bill or EMI to avoid creating a duplicate entry.',
      bodyHtml: `
        <div class="callout info" style="margin-bottom:14px">
          ${ui.icon('link')}
          <div>
            <strong>${ui.esc(expense.description)}</strong> (${ui.money(expense.amount)} on ${ui.formatDate(expense.date)}) looks similar to the pending scheduled payment${matches.length > 1 ? 's' : ''} below.
          </div>
        </div>
        <div class="stack-sm">
          ${matches.slice(0, 3).map((m, idx) => `
            <div class="row-between" style="padding:12px 14px;border-radius:12px;border:1px solid var(--border-default);background:var(--bg-subtle);gap:12px">
              <div>
                <div style="font-weight:650">${ui.esc(m.title)}</div>
                <div style="font-size:0.78rem;color:var(--text-secondary)">
                  Due ${ui.formatDate(m.dueDate)} · Expected ${ui.money(m.amount)}
                </div>
                <div class="row-wrap" style="margin-top:6px;gap:5px">
                  ${m.reasons.map(r => `<span class="badge badge-blue">${ui.esc(r)}</span>`).join('')}
                </div>
              </div>
              <button type="button" class="btn btn-gold btn-sm" data-confirm-link="${idx}">${ui.icon('link')} Link & Mark Paid</button>
            </div>
          `).join('')}
        </div>
      `,
      footerHtml: `<button type="button" class="btn btn-secondary" id="skip-link">Keep as Separate Expense</button>`,
      onMount: (el) => {
        el.querySelector('#skip-link').addEventListener('click', () => {
          ui.closeModal();
          ui.toast('Expense saved as a separate entry.', 'sage');
          NEST.refresh();
        });
        el.querySelectorAll('[data-confirm-link]').forEach(btn => {
          btn.addEventListener('click', () => {
            const match = matches[Number(btn.dataset.confirmLink)];
            if (match.kind === 'recurring') {
              NEST.store.confirmRecurringPayment(match.id, {
                paidDate: expense.date,
                amount: expense.amount,
                paymentMethod: expense.paymentMethod,
                existingExpenseId: expense.id
              });
            } else {
              NEST.store.confirmLoanEmiPayment(match.id, match.paymentId, {
                paidDate: expense.date,
                amount: expense.amount,
                principalPortion: '',
                paymentMethod: expense.paymentMethod,
                existingExpenseId: expense.id
              });
            }
            ui.closeModal();
            ui.toast(`Linked to "${match.title}" and marked paid with no duplicate!`, 'sage');
            NEST.refresh();
          });
        });
      }
    });
  }

  NEST.pages.showMatchLinkModal = showMatchLinkModal;

  NEST.pages.expenses = function (container) {
    const ui = NEST.ui;
    if (!NEST.auth.can('viewExpenses')) {
      container.innerHTML = ui.restrictedView('Expenses');
      return;
    }

    const month = NEST.state.selectedMonth;
    const months = NEST.store.getAvailableMonths();
    const members = NEST.store.getMembers();
    const canAdd = NEST.auth.can('addExpenses');
    const canEdit = NEST.auth.can('editExpenses');

    const monthExpenses = NEST.store.getVisibleExpenses({ month });
    const totalMonth = monthExpenses.reduce((s, e) => s + Number(e.amount), 0);

    const smartSuggestions = [];
    monthExpenses.filter(e => !e.linkedType).forEach(e => {
      const m = NEST.store.findPossibleScheduledMatches(e);
      if (m.length) smartSuggestions.push({ expense: e, matches: m });
    });

    const byMethod = {};
    const byMember = {};
    monthExpenses.forEach(e => {
      const pm = normalizeMethod(e.paymentMethod);
      byMethod[pm] = (byMethod[pm] || 0) + Number(e.amount);
      if (!byMember[e.paidBy]) byMember[e.paidBy] = { total: 0, count: 0 };
      byMember[e.paidBy].total += Number(e.amount);
      byMember[e.paidBy].count += 1;
    });

    const methodEntries = ui.PAYMENT_METHODS.map(pm => [pm, byMethod[pm] || 0]).filter(x => x[1] > 0);
    const memberContribs = Object.entries(byMember)
      .map(([mid, stats]) => ({ member: NEST.store.getMemberById(mid), ...stats }))
      .filter(x => x.member && x.total > 0)
      .sort((a, b) => b.total - a.total);

    // History view dataset
    const effHistoryMonth = historyMonthFilter === null ? month : historyMonthFilter;
    const historyExpenses = NEST.store.getVisibleExpenses(effHistoryMonth ? { month: effHistoryMonth } : {});
    const filteredHistory = historyExpenses.filter(e => {
      if (filterMember && e.paidBy !== filterMember) return false;
      if (filterMethod && normalizeMethod(e.paymentMethod) !== filterMethod) return false;
      if (searchQuery && !(e.description || '').toLowerCase().includes(searchQuery.toLowerCase())) return false;
      return true;
    });

    container.innerHTML = `
      <div class="stack-lg">
        <div class="page-header">
          <div>
            <h1>Expenses</h1>
            <p>${viewMode === 'summary'
              ? `Household expense contribution summary for <strong>${ui.formatMonth(month)}</strong>.`
              : `Full expense transaction history across your household.`}</p>
          </div>
          <div class="page-actions">
            ${viewMode === 'summary'
              ? `<button class="btn btn-secondary" id="btn-view-exp-history">${ui.icon('calendar')} View Transaction History</button>`
              : `<button class="btn btn-secondary" id="btn-back-exp-summary">${ui.icon('chevLeft')} Back to Expenses Summary</button>`}
            ${canAdd ? `<button class="btn btn-gold" id="btn-add-exp">${ui.icon('plus')} Add Expense</button>` : ''}
          </div>
        </div>

        <div class="tabs">
          <button class="tab-btn ${viewMode === 'summary' ? 'active' : ''}" data-exp-view="summary">Expense Summary</button>
          <button class="tab-btn ${viewMode === 'history' ? 'active' : ''}" data-exp-view="history">View Transaction History</button>
        </div>

        ${smartSuggestions.length ? `
          <div class="callout warn" style="align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px">
            <div class="row" style="gap:10px;min-width:0">
              ${ui.icon('link')}
              <div>
                <strong>${smartSuggestions.length} possible scheduled-payment match${smartSuggestions.length > 1 ? 'es' : ''} found:</strong>
                "${ui.esc(smartSuggestions[0].expense.description)}" matches pending <em>${ui.esc(smartSuggestions[0].matches[0].title)}</em>.
              </div>
            </div>
            <button class="btn btn-secondary btn-sm" id="review-smart-match">Review & Link</button>
          </div>
        ` : ''}

        ${viewMode === 'summary' ? `
          <div class="grid-3">
            <div class="stat-card">
              <div class="stat-top"><span class="stat-label">Total Household Expenses</span><span class="stat-icon">${ui.icon('expense')}</span></div>
              <div class="stat-value">${ui.money(totalMonth)}</div>
              <div class="stat-meta">${monthExpenses.length} transactions in ${ui.formatMonthShort(month)}</div>
            </div>
            <div class="stat-card">
              <div class="stat-top"><span class="stat-label">Contributing Payers</span><span class="stat-icon sage">${ui.icon('family')}</span></div>
              <div class="stat-value">${memberContribs.length}</div>
              <div class="stat-meta">Family members who paid expenses</div>
            </div>
            <div class="stat-card">
              <div class="stat-top"><span class="stat-label">Top Payment Method</span><span class="stat-icon lavender">${ui.icon('income')}</span></div>
              <div class="stat-value" style="font-size:1.18rem">${methodEntries[0] ? ui.esc(methodEntries[0][0].split(' / ')[0]) : '—'}</div>
              <div class="stat-meta">${methodEntries[0] ? ui.money(methodEntries[0][1]) + ' paid via this method' : 'No payments recorded'}</div>
            </div>
          </div>

          <div class="grid-2">
            <div class="card">
              <div class="card-header">
                <div>
                  <div class="card-title">Member-wise Payments</div>
                  <div class="card-subtitle">How much each family member paid in ${ui.formatMonth(month)}</div>
                </div>
                <button class="btn btn-secondary btn-sm" id="btn-open-exp-history-inline">View Transaction History →</button>
              </div>
              ${memberContribs.length ? `
                <div class="stack-sm">
                  ${memberContribs.map(({ member, total, count }) => {
                    const pct = totalMonth > 0 ? (total / totalMonth) * 100 : 0;
                    return `
                      <div class="tx-highlight-row expense">
                        ${ui.renderAvatar(member.avatar, member.name, 'md')}
                        <div style="flex:1;min-width:0">
                          <div class="row-between" style="margin-bottom:5px">
                            <strong>${ui.esc(member.name)} <span style="font-size:0.75rem;color:var(--text-tertiary);font-weight:400">(${count} tx)</span></strong>
                            <span><strong>${ui.money(total)}</strong> <span style="font-size:0.75rem;color:var(--text-tertiary)">${pct.toFixed(0)}%</span></span>
                          </div>
                          <div class="progress"><div class="progress-fill" style="width:${pct.toFixed(1)}%"></div></div>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              ` : `<div class="empty-state" style="padding:24px"><p style="margin:0">No expenses recorded in ${ui.formatMonth(month)} yet.</p></div>`}
            </div>

            <div class="card">
              <div class="card-header">
                <div>
                  <div class="card-title">Payment Method Breakdown</div>
                  <div class="card-subtitle">Cash, Bank Transfer, UPI & Debit / Credit Card</div>
                </div>
              </div>
              <div class="stack-sm">
                ${methodEntries.length ? methodEntries.map(([pm, amt]) => {
                  const pct = totalMonth > 0 ? (amt / totalMonth) * 100 : 0;
                  return `
                    <div>
                      <div class="row-between" style="font-size:0.84rem;margin-bottom:5px">
                        <span class="row" style="gap:7px"><span class="legend-dot" style="background:${ui.PAYMENT_METHOD_COLORS[pm] || '#8A705C'}"></span>${ui.esc(pm)}</span>
                        <span><strong>${ui.money(amt)}</strong> <span style="color:var(--text-tertiary)">${pct.toFixed(0)}%</span></span>
                      </div>
                      <div class="progress"><div class="progress-fill" style="width:${pct.toFixed(1)}%;background:${ui.PAYMENT_METHOD_COLORS[pm] || '#382A24'}"></div></div>
                    </div>
                  `;
                }).join('') : `<p style="font-size:0.84rem;color:var(--text-tertiary)">No payments recorded this month.</p>`}
              </div>
              <div class="callout info" style="margin-top:16px;font-size:0.78rem">
                ${ui.icon('shield')}
                <span>NEST tracks payment method types only — never bank account numbers, card numbers, passwords or UPI PINs.</span>
              </div>
            </div>
          </div>
        ` : `
          <div class="card">
            <div class="card-header">
              <div class="card-title">Expense Transaction History (${filteredHistory.length})</div>
            </div>
            <div class="filter-bar">
              <input class="input" id="exp-search" placeholder="Search description..." value="${ui.esc(searchQuery)}" style="min-width:180px" />
              <select class="select" id="exp-month">
                <option value="" ${effHistoryMonth === '' ? 'selected' : ''}>All months</option>
                ${months.map(m => `<option value="${m}" ${effHistoryMonth === m ? 'selected' : ''}>${ui.formatMonth(m)}</option>`).join('')}
              </select>
              <select class="select" id="exp-mem">
                <option value="">All family members</option>
                ${members.map(m => `<option value="${m.id}" ${filterMember === m.id ? 'selected' : ''}>${ui.esc(m.name)}</option>`).join('')}
              </select>
              <select class="select" id="exp-method">
                <option value="">All payment methods</option>
                ${ui.PAYMENT_METHODS.map(pm => `<option value="${pm}" ${filterMethod === pm ? 'selected' : ''}>${pm}</option>`).join('')}
              </select>
              ${(filterMember || filterMethod || searchQuery || effHistoryMonth !== month) ? `<button class="btn btn-ghost btn-sm" id="exp-reset">Reset</button>` : ''}
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Description</th>
                    <th>Who Paid</th>
                    <th>For</th>
                    <th>Payment Method</th>
                    <th class="num">Amount</th>
                    ${canEdit ? `<th class="num">Actions</th>` : ''}
                  </tr>
                </thead>
                <tbody>
                  ${filteredHistory.length ? filteredHistory.map(e => {
                    const payer = NEST.store.getMemberById(e.paidBy);
                    const forHtml = e.forType === 'household'
                      ? `<span class="badge badge-blue">Household</span>`
                      : `<div class="avatar-stack">${(e.forMembers || []).map(mid => {
                          const fm = NEST.store.getMemberById(mid);
                          return fm ? ui.renderAvatar(fm.avatar, fm.name, 'xs') : '';
                        }).join('')}</div>`;
                    return `
                      <tr>
                        <td style="white-space:nowrap">${ui.formatDate(e.date)}</td>
                        <td>
                          <div style="font-weight:600">${ui.esc(e.description)} ${e.isPrivate ? `<span class="badge">${ui.icon('lock')}</span>` : ''} ${e.linkedType ? `<span class="badge badge-sage" title="Linked to ${e.linkedType}">${ui.icon('link')} ${ui.esc(e.linkedType)}</span>` : ''}</div>
                          ${e.note ? `<div style="font-size:0.74rem;color:var(--text-tertiary)">${ui.esc(e.note)}</div>` : ''}
                        </td>
                        <td>${ui.renderMemberChip(payer, 'xs')}</td>
                        <td>${forHtml}</td>
                        <td style="font-size:0.8rem;color:var(--text-secondary)">${ui.esc(normalizeMethod(e.paymentMethod))}</td>
                        <td class="num" style="font-weight:650">${ui.money(e.amount)}</td>
                        ${canEdit ? `
                          <td class="num">
                            <div class="row" style="justify-content:flex-end;gap:2px">
                              <button class="btn-icon-sm" data-edit-exp="${e.id}" title="Edit">${ui.icon('edit')}</button>
                              <button class="btn-icon-sm danger" data-del-exp="${e.id}" title="Delete">${ui.icon('trash')}</button>
                            </div>
                          </td>
                        ` : ''}
                      </tr>
                    `;
                  }).join('') : `<tr><td colspan="${canEdit ? 7 : 6}"><div class="empty-state" style="padding:26px"><p style="margin:0">No expenses match your filters.</p></div></td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        `}
      </div>
    `;

    container.querySelectorAll('[data-exp-view]').forEach(btn => {
      btn.addEventListener('click', () => { viewMode = btn.dataset.expView; NEST.pages.expenses(container); });
    });
    const toHist = container.querySelector('#btn-view-exp-history');
    if (toHist) toHist.addEventListener('click', () => { viewMode = 'history'; NEST.pages.expenses(container); });
    const toHistIn = container.querySelector('#btn-open-exp-history-inline');
    if (toHistIn) toHistIn.addEventListener('click', () => { viewMode = 'history'; NEST.pages.expenses(container); });
    const backSum = container.querySelector('#btn-back-exp-summary');
    if (backSum) backSum.addEventListener('click', () => { viewMode = 'summary'; NEST.pages.expenses(container); });

    const addBtn = container.querySelector('#btn-add-exp');
    if (addBtn) addBtn.addEventListener('click', () => openExpenseModal());

    const reviewBtn = container.querySelector('#review-smart-match');
    if (reviewBtn) reviewBtn.addEventListener('click', () => showMatchLinkModal(smartSuggestions[0].expense, smartSuggestions[0].matches));

    const bind = (id, fn) => {
      const el = container.querySelector(id);
      if (el) el.addEventListener('change', (e) => { fn(e.target.value); NEST.pages.expenses(container); });
    };
    bind('#exp-month', v => historyMonthFilter = v);
    bind('#exp-mem', v => filterMember = v);
    bind('#exp-method', v => filterMethod = v);
    const sEl = container.querySelector('#exp-search');
    if (sEl) sEl.addEventListener('input', (e) => { searchQuery = e.target.value; NEST.pages.expenses(container); const ni = container.querySelector('#exp-search'); if (ni) { ni.focus(); ni.setSelectionRange(searchQuery.length, searchQuery.length); } });
    const resetBtn = container.querySelector('#exp-reset');
    if (resetBtn) resetBtn.addEventListener('click', () => { historyMonthFilter = null; filterMember = ''; filterMethod = ''; searchQuery = ''; NEST.pages.expenses(container); });

    container.querySelectorAll('[data-edit-exp]').forEach(btn => {
      btn.addEventListener('click', () => {
        const entry = filteredHistory.find(x => x.id === btn.dataset.editExp);
        if (entry) openExpenseModal(entry);
      });
    });

    container.querySelectorAll('[data-del-exp]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.delExp;
        ui.confirmDialog({
          title: 'Delete Expense',
          message: 'Remove this expense transaction from your household records?',
          confirmLabel: 'Delete',
          tone: 'danger',
          onConfirm: () => {
            const d = NEST.store.loadData();
            d.expenses = d.expenses.filter(x => x.id !== id);
            NEST.store.saveData();
            ui.toast('Expense deleted.', 'default');
            NEST.refresh();
          }
        });
      });
    });
  };
})();
