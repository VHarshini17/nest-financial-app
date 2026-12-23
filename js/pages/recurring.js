/* ============================================================================
   NEST Recurring Payments
   - Cleanly separates Pending Payments from Completed Payments
   - Mark as Paid: confirms date & amount, records Expense once, moves to Completed
   - Link to Paid: links an existing Expense without creating duplicates
   - Next occurrence appears in Pending only when its next payment cycle arrives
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
      subtitle: 'Scheduled bills stay in Pending until confirmed or linked.',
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
            <input name="nextDueDate" type="date" class="input" value="${editItem?.nextDueDate || (NEST.state.selectedMonth + '-28')}" required />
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
            <label>Notes</label>
            <textarea name="notes" class="textarea" placeholder="Optional details...">${ui.esc(editItem?.notes || '')}</textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="rec-form" class="btn btn-gold">${isEdit ? 'Save Changes' : 'Save Payment'}</button>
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
            variableAmount: true,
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

  function openConfirmRecurringModal(rp, linkMode = false) {
    const ui = NEST.ui;
    const month = NEST.state.selectedMonth;
    const allUnlinked = NEST.store.getVisibleExpenses({ month }).filter(e => !e.linkedType);

    if (linkMode && !allUnlinked.length) {
      ui.toast('No unlinked expenses found for this month to link.', 'amber');
      return;
    }

    ui.openModal({
      title: linkMode ? `Link to Paid: ${rp.name}` : `Mark as Paid: ${rp.name}`,
      subtitle: `Due ${ui.formatDate(rp.nextDueDate)} · ${rp.frequency}`,
      bodyHtml: `
        <form id="rec-pay-form" class="form-grid">
          ${linkMode ? `
            <div class="field span-2">
              <label>Select existing expense to link (no duplicate will be created)</label>
              <select name="existingExpenseId" class="select" required>
                ${allUnlinked.map(e => `<option value="${e.id}" ${e.description.toLowerCase().includes(rp.name.split(' ')[0].toLowerCase()) ? 'selected' : ''}>${ui.esc(e.description)} · ${ui.moneyPlain(e.amount)} (${ui.formatDate(e.date)})</option>`).join('')}
              </select>
            </div>
          ` : `
            <div class="field">
              <label>Actual payment date</label>
              <input name="paidDate" type="date" class="input" value="${month}-23" required />
            </div>
            <div class="field">
              <label>Actual amount paid (${ui.getCurrency().symbol})</label>
              <input name="amount" type="number" min="1" step="0.01" class="input" value="${rp.amount}" required />
            </div>
            <div class="field span-2">
              <label>Payment method</label>
              <select name="paymentMethod" class="select">
                ${ui.PAYMENT_METHODS.map(pm => `<option value="${pm}" ${rp.paymentMethod === pm ? 'selected' : ''}>${pm}</option>`).join('')}
              </select>
            </div>
          `}
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="rec-pay-form" class="btn btn-gold">${ui.icon('check')} ${linkMode ? 'Link & Mark Completed' : 'Confirm as Paid'}</button>
      `,
      onMount: (el) => {
        el.querySelector('#rec-pay-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          let payload;
          if (linkMode) {
            const exId = fd.get('existingExpenseId');
            const ex = allUnlinked.find(x => x.id === exId);
            payload = {
              paidDate: ex ? ex.date : `${month}-23`,
              amount: ex ? ex.amount : rp.amount,
              paymentMethod: ex ? ex.paymentMethod : rp.paymentMethod,
              existingExpenseId: exId
            };
          } else {
            payload = {
              paidDate: fd.get('paidDate'),
              amount: fd.get('amount'),
              paymentMethod: fd.get('paymentMethod'),
              existingExpenseId: null
            };
          }
          const res = NEST.store.confirmRecurringPayment(rp.id, payload);
          if (!res.ok) { ui.toast(res.error, 'rose'); return; }
          ui.closeModal();
          ui.toast(linkMode ? 'Linked to existing expense and moved to Completed!' : 'Marked as paid, added to Expenses, and moved to Completed.', 'sage');
          NEST.refresh();
        });
      }
    });
  }

  NEST.pages.recurring = function (container) {
    const ui = NEST.ui;
    if (!NEST.auth.can('manageRecurring') && !NEST.auth.can('viewExpenses') && !NEST.auth.can('viewReports')) {
      container.innerHTML = ui.restrictedView('Recurring Payments');
      return;
    }

    const month = NEST.state.selectedMonth;
    const canManage = NEST.auth.can('manageRecurring');
    const { pending, completed } = NEST.store.getRecurringSections(month);

    const renderCard = (rp, isCompleted) => {
      const m = NEST.store.getMemberById(rp.memberId);
      const lastPaid = (rp.history && rp.history[0]) || null;
      return `
        <div class="item-card">
          <div class="item-card-head">
            <div class="row">
              ${ui.renderAvatar(m?.avatar, m?.name, 'md')}
              <div>
                <h4>${ui.esc(rp.name)}</h4>
                <div style="font-size:0.78rem;color:var(--text-tertiary)">${ui.esc(rp.category)} · ${ui.esc(rp.frequency)} · ${ui.esc(m?.name || '')}</div>
              </div>
            </div>
            <span class="badge ${isCompleted ? 'badge-sage' : 'badge-amber'}">
              ${isCompleted ? 'Completed' : 'Pending'}
            </span>
          </div>
          <div class="item-kv-grid">
            <div><div class="kv-label">${isCompleted ? 'Amount Paid' : 'Amount'}</div><div class="kv-value">${ui.money(isCompleted && lastPaid ? lastPaid.amount : rp.amount)}</div></div>
            <div><div class="kv-label">${isCompleted ? 'Next Cycle Due' : 'Due Date'}</div><div class="kv-value" style="font-size:0.88rem">${ui.formatDate(rp.nextDueDate)}</div></div>
          </div>
          ${lastPaid ? `
            <div style="font-size:0.78rem;color:var(--text-secondary)">
              Paid on <strong>${ui.formatDate(lastPaid.paidDate)}</strong> (${ui.money(lastPaid.amount)})${lastPaid.expenseId ? ' · Recorded in Expenses' : ''}
            </div>
          ` : ''}
          ${canManage && !isCompleted ? `
            <div class="row-between" style="gap:8px;flex-wrap:wrap;padding-top:4px">
              <button class="btn-icon-sm" data-edit-rec="${rp.id}" title="Edit">${ui.icon('edit')}</button>
              <div class="row" style="gap:8px">
                <button class="btn btn-secondary btn-sm" data-link-rec="${rp.id}">${ui.icon('link')} Link to Paid</button>
                <button class="btn btn-gold btn-sm" data-confirm-rec="${rp.id}">${ui.icon('check')} Mark as Paid</button>
              </div>
            </div>
          ` : ''}
        </div>
      `;
    };

    container.innerHTML = `
      <div class="stack-lg">
        <div class="page-header">
          <div>
            <h1>Recurring Payments</h1>
            <p>Pending bills for <strong>${ui.formatMonth(month)}</strong> are kept strictly separate from completed payments.</p>
          </div>
          ${canManage ? `<button class="btn btn-gold" id="btn-add-rec">${ui.icon('plus')} Add Recurring Payment</button>` : ''}
        </div>

        <section>
          <div class="row-between" style="margin-bottom:12px">
            <h3 style="font-size:1.05rem">Pending Payments (${pending.length})</h3>
            <span class="badge badge-amber">Awaiting confirmation</span>
          </div>
          ${pending.length ? `<div class="grid-2">${pending.map(rp => renderCard(rp, false)).join('')}</div>`
            : `<div class="card"><div class="empty-state" style="padding:26px"><p style="margin:0">All recurring bills for ${ui.formatMonth(month)} are completed.</p></div></div>`}
        </section>

        <section>
          <div class="row-between" style="margin-bottom:12px">
            <h3 style="font-size:1.05rem">Completed Payments (${completed.length})</h3>
            <span class="badge badge-sage">Retained in history · No duplicates</span>
          </div>
          ${completed.length ? `<div class="grid-2">${completed.map(rp => renderCard(rp, true)).join('')}</div>`
            : `<div class="card"><div class="empty-state" style="padding:26px"><p style="margin:0">No completed recurring payments for ${ui.formatMonth(month)} yet.</p></div></div>`}
        </section>
      </div>
    `;

    const addBtn = container.querySelector('#btn-add-rec');
    if (addBtn) addBtn.addEventListener('click', () => openAddRecurringModal());

    const all = [...pending, ...completed];
    container.querySelectorAll('[data-edit-rec]').forEach(btn => {
      btn.addEventListener('click', () => {
        const rp = all.find(r => r.id === btn.dataset.editRec);
        if (rp) openAddRecurringModal(rp);
      });
    });
    container.querySelectorAll('[data-confirm-rec]').forEach(btn => {
      btn.addEventListener('click', () => {
        const rp = pending.find(r => r.id === btn.dataset.confirmRec);
        if (rp) openConfirmRecurringModal(rp, false);
      });
    });
    container.querySelectorAll('[data-link-rec]').forEach(btn => {
      btn.addEventListener('click', () => {
        const rp = pending.find(r => r.id === btn.dataset.linkRec);
        if (rp) openConfirmRecurringModal(rp, true);
      });
    });
  };
})();
