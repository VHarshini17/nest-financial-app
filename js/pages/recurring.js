/* ============================================================================
   NEST Recurring Payments
   - Weekly, monthly, quarterly & yearly schedules
   - Pending until explicitly confirmed by user
   - Supports confirming paid (adds to Expenses & schedules next) OR linking
     to an existing unlinked expense without creating a duplicate!
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};
  NEST.pages = NEST.pages || {};

  function openAddRecurringModal(editItem = null) {
    const ui = NEST.ui;
    const members = NEST.store.getMembers();
    const isEdit = !!editItem;
    ui.openModal({
      title: isEdit ? 'Edit Recurring Payment' : 'Add Recurring Payment',
      subtitle: 'Payments stay pending until confirmed — never auto-deducted.',
      bodyHtml: `
        <form id="rec-form" class="form-grid">
          <div class="field span-2">
            <label>Payment name</label>
            <input name="name" class="input" placeholder="e.g. Electricity Bill, Internet, Rent, Insurance" value="${ui.esc(editItem?.name || '')}" required />
          </div>
          <div class="field">
            <label>Category</label>
            <select name="category" class="select">
              ${ui.EXPENSE_CATEGORIES.map(c => `<option value="${c}" ${(editItem?.category || 'Utilities') === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>Estimated amount (${ui.getCurrency().symbol})</label>
            <input name="amount" type="number" min="1" step="0.01" class="input" value="${editItem?.amount || ''}" required />
          </div>
          <div class="field">
            <label>Frequency</label>
            <select name="frequency" class="select">
              ${['weekly', 'monthly', 'quarterly', 'yearly'].map(f => `<option value="${f}" ${(editItem?.frequency || 'monthly') === f ? 'selected' : ''}>${f[0].toUpperCase() + f.slice(1)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>Next due date</label>
            <input name="nextDueDate" type="date" class="input" value="${editItem?.nextDueDate || '2026-12-28'}" required />
          </div>
          <div class="field">
            <label>Payment method</label>
            <select name="paymentMethod" class="select">
              ${ui.PAYMENT_METHODS.map(pm => `<option value="${pm}" ${(editItem?.paymentMethod || 'UPI') === pm ? 'selected' : ''}>${pm}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>Responsible member</label>
            <select name="memberId" class="select">
              ${members.map(m => `<option value="${m.id}" ${(editItem?.memberId || NEST.auth.getCurrentMemberId()) === m.id ? 'selected' : ''}>${ui.esc(m.name)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>Remind days before</label>
            <input name="reminderDaysBefore" type="number" min="0" max="30" class="input" value="${editItem?.reminderDaysBefore ?? 3}" />
          </div>
          <div class="field">
            <label>Optional end date</label>
            <input name="endDate" type="date" class="input" value="${editItem?.endDate || ''}" />
          </div>
          <div class="field span-2">
            <label class="check-row">
              <input type="checkbox" name="variableAmount" ${editItem?.variableAmount ? 'checked' : ''} />
              <span>Amount varies per cycle (allow editing when confirming)</span>
            </label>
          </div>
          <div class="field span-2">
            <label>Notes</label>
            <textarea name="notes" class="textarea" placeholder="Optional details...">${ui.esc(editItem?.notes || '')}</textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="rec-form" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Save Payment'}</button>
      `,
      onMount: (el) => {
        el.querySelector('#rec-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const payload = {
            name: fd.get('name').trim(),
            category: fd.get('category'),
            amount: Number(fd.get('amount')),
            frequency: fd.get('frequency'),
            nextDueDate: fd.get('nextDueDate'),
            paymentMethod: fd.get('paymentMethod'),
            memberId: fd.get('memberId'),
            reminderDaysBefore: Number(fd.get('reminderDaysBefore')) || 0,
            endDate: fd.get('endDate') || '',
            variableAmount: fd.get('variableAmount') === 'on',
            notes: fd.get('notes').trim()
          };
          const d = NEST.store.loadData();
          if (isEdit) {
            Object.assign(editItem, payload);
            ui.toast('Recurring payment updated.', 'sage');
          } else {
            d.recurringPayments.unshift({ id: ui.uid('rec'), status: 'pending', history: [], ...payload });
            NEST.store.pushActivity(`Recurring payment scheduled (${payload.name})`, 'Recurring Payments', payload.memberId);
            ui.toast('Recurring payment added.', 'sage');
          }
          NEST.store.saveData();
          ui.closeModal();
          NEST.refresh();
        });
      }
    });
  }

  function openConfirmRecurringModal(rp) {
    const ui = NEST.ui;
    const allUnlinked = NEST.store.getVisibleExpenses({ month: rp.nextDueDate.slice(0, 7) }).filter(e => !e.linkedType);
    ui.openModal({
      title: `Confirm Payment: ${rp.name}`,
      subtitle: `Due ${ui.formatDate(rp.nextDueDate)} · ${rp.frequency}`,
      bodyHtml: `
        <form id="rec-pay-form" class="form-grid">
          <div class="field">
            <label>Actual payment date</label>
            <input name="paidDate" type="date" class="input" value="2026-12-23" required />
          </div>
          <div class="field">
            <label>Actual amount paid (${ui.getCurrency().symbol})</label>
            <input name="amount" type="number" min="1" step="0.01" class="input" value="${rp.amount}" required />
            ${rp.variableAmount ? `<span class="field-hint">Variable bill — adjust for this cycle.</span>` : ''}
          </div>
          <div class="field span-2">
            <label>Payment method</label>
            <select name="paymentMethod" class="select">
              ${ui.PAYMENT_METHODS.map(pm => `<option value="${pm}" ${rp.paymentMethod === pm ? 'selected' : ''}>${pm}</option>`).join('')}
            </select>
          </div>
          ${allUnlinked.length ? `
            <div class="field span-2">
              <label>Link to an already-entered expense? (No duplicate created)</label>
              <select name="existingExpenseId" class="select">
                <option value="">No — add as a new expense automatically</option>
                ${allUnlinked.map(e => `<option value="${e.id}" ${e.description.toLowerCase().includes(rp.name.split(' ')[0].toLowerCase()) ? 'selected' : ''}>${ui.esc(e.description)} · ${ui.moneyPlain(e.amount)} (${ui.formatDate(e.date)})</option>`).join('')}
              </select>
            </div>
          ` : ''}
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="rec-pay-form" class="btn btn-primary">${ui.icon('check')} Confirm & Schedule Next</button>
      `,
      onMount: (el) => {
        el.querySelector('#rec-pay-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const res = NEST.store.confirmRecurringPayment(rp.id, {
            paidDate: fd.get('paidDate'),
            amount: fd.get('amount'),
            paymentMethod: fd.get('paymentMethod'),
            existingExpenseId: fd.get('existingExpenseId') || null
          });
          if (!res.ok) { ui.toast(res.error, 'rose'); return; }
          ui.closeModal();
          ui.toast(`Confirmed! Next occurrence scheduled for ${ui.formatDate(res.nextDueDate)}.`, 'sage');
          NEST.refresh();
        });
      }
    });
  }

  NEST.pages.recurring = function (container) {
    const ui = NEST.ui;
    const list = NEST.store.getVisibleRecurringPayments();
    if (!NEST.auth.can('manageRecurring') && !NEST.auth.can('viewExpenses') && !NEST.auth.can('viewReports')) {
      container.innerHTML = ui.restrictedView('Recurring Payments');
      return;
    }

    const canManage = NEST.auth.can('manageRecurring');
    const pending = list.filter(r => r.status === 'pending');
    const estPendingTotal = pending.reduce((s, r) => s + Number(r.amount), 0);

    container.innerHTML = `
      <div class="stack-lg">
        <div class="page-header">
          <div>
            <h1>Recurring Payments</h1>
            <p>Track bills, utilities, school fees & subscriptions. Pending items are <strong>not</strong> counted as actual expenses until confirmed.</p>
          </div>
          ${canManage ? `<button class="btn btn-primary" id="btn-add-rec">${ui.icon('plus')} Add Recurring Payment</button>` : ''}
        </div>

        <div class="grid-3">
          <div class="stat-card">
            <div class="stat-top"><span class="stat-label">Scheduled Payments</span><span class="stat-icon">${ui.icon('recurring')}</span></div>
            <div class="stat-value">${list.length}</div>
            <div class="stat-meta">Weekly, monthly, quarterly & yearly</div>
          </div>
          <div class="stat-card">
            <div class="stat-top"><span class="stat-label">Pending Confirmation</span><span class="stat-icon amber">${ui.icon('calendar')}</span></div>
            <div class="stat-value">${pending.length}</div>
            <div class="stat-meta">Est. ${ui.money(estPendingTotal)} upcoming (excluded from expenses)</div>
          </div>
          <div class="stat-card">
            <div class="stat-top"><span class="stat-label">Past Due Date</span><span class="stat-icon rose">${ui.icon('alert')}</span></div>
            <div class="stat-value">${pending.filter(r => r.nextDueDate < '2026-12-23').length}</div>
            <div class="stat-meta">Awaiting confirmation or expense link</div>
          </div>
        </div>

        <div class="grid-2">
          ${list.length ? list.map(rp => {
            const m = NEST.store.getMemberById(rp.memberId);
            const overdue = rp.status === 'pending' && rp.nextDueDate < '2026-12-23';
            return `
              <div class="item-card" style="${overdue ? 'border-color:var(--rose-border)' : ''}">
                <div class="item-card-head">
                  <div class="row">
                    ${ui.renderAvatar(m?.avatar, m?.name, 'md')}
                    <div>
                      <h4>${ui.esc(rp.name)}</h4>
                      <div style="font-size:0.78rem;color:var(--text-tertiary)">${ui.esc(rp.category)} · ${ui.esc(rp.frequency)} · ${ui.esc(m?.name || '')}</div>
                    </div>
                  </div>
                  <span class="badge ${overdue ? 'badge-rose' : rp.status === 'completed' ? 'badge-sage' : 'badge-amber'}">
                    ${overdue ? 'Overdue · Pending' : rp.status === 'completed' ? 'Completed' : 'Pending'}
                  </span>
                </div>
                <div class="item-kv-grid">
                  <div><div class="kv-label">${rp.variableAmount ? 'Estimated Amount' : 'Amount'}</div><div class="kv-value">${ui.money(rp.amount)}</div></div>
                  <div><div class="kv-label">Next Due Date</div><div class="kv-value" style="font-size:0.88rem">${ui.formatDate(rp.nextDueDate)}</div></div>
                  <div><div class="kv-label">Payment Method</div><div style="font-size:0.82rem;font-weight:580;margin-top:2px">${ui.esc(rp.paymentMethod)}</div></div>
                  <div><div class="kv-label">Reminder</div><div style="font-size:0.82rem;font-weight:580;margin-top:2px">${rp.reminderDaysBefore} days before</div></div>
                </div>
                ${rp.history.length ? `
                  <div style="font-size:0.76rem;color:var(--text-tertiary)">
                    Last paid: <strong>${ui.formatDate(rp.history[0].paidDate)}</strong> (${ui.money(rp.history[0].amount)})${rp.history[0].expenseId ? ' · Linked to Expenses' : ''}
                  </div>
                ` : ''}
                ${canManage && rp.status === 'pending' ? `
                  <div class="row-between" style="gap:8px;flex-wrap:wrap">
                    <button class="btn-icon-sm" data-edit-rec="${rp.id}" title="Edit">${ui.icon('edit')}</button>
                    <button class="btn btn-primary btn-sm" data-confirm-rec="${rp.id}">${ui.icon('check')} Confirm / Link Paid</button>
                  </div>
                ` : ''}
              </div>
            `;
          }).join('') : `<div class="card"><div class="empty-state"><p style="margin:0">No recurring payments configured yet.</p></div></div>`}
        </div>
      </div>
    `;

    const addBtn = container.querySelector('#btn-add-rec');
    if (addBtn) addBtn.addEventListener('click', () => openAddRecurringModal());

    container.querySelectorAll('[data-edit-rec]').forEach(btn => {
      btn.addEventListener('click', () => {
        const rp = list.find(r => r.id === btn.dataset.editRec);
        if (rp) openAddRecurringModal(rp);
      });
    });

    container.querySelectorAll('[data-confirm-rec]').forEach(btn => {
      btn.addEventListener('click', () => {
        const rp = list.find(r => r.id === btn.dataset.confirmRec);
        if (rp) openConfirmRecurringModal(rp);
      });
    });
  };
})();

