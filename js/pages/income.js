/* ============================================================================
   NEST Income Management
   - Monthly Recurring Income (auto-carried forward as Expected; edit/pause/stop)
   - Individual One-time Income
   - Strictly separates Expected Income from Actual Received Income!
   - Combined Income History with month, member & status filters + avatars
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};
  NEST.pages = NEST.pages || {};

  let filterMember = '';
  let filterStatus = '';
  let activeTab = 'history';

  function openIncomeModal(defaultType = 'individual', editEntry = null) {
    const ui = NEST.ui;
    const members = NEST.store.getMembers();
    const isEdit = !!editEntry;
    const type = editEntry ? editEntry.type : defaultType;

    ui.openModal({
      title: isEdit ? 'Edit Income Entry' : (type === 'monthly' ? 'Add Monthly Recurring Income' : 'Add Individual Income'),
      subtitle: type === 'monthly' ? 'Carries forward automatically each month as expected until marked received.' : 'Record irregular or one-time income received by a family member.',
      bodyHtml: `
        <form id="income-form" class="form-grid">
          <div class="field span-2">
            <label>Income source</label>
            <input name="source" class="input" placeholder="e.g. Monthly Salary, Rent, Freelance Project" value="${ui.esc(editEntry?.source || '')}" required />
          </div>
          <div class="field">
            <label>Amount (${ui.getCurrency().symbol})</label>
            <input name="amount" type="number" min="1" step="0.01" class="input" placeholder="60000" value="${editEntry?.amount || ''}" required />
          </div>
          <div class="field">
            <label>Family member</label>
            <select name="memberId" class="select" required>
              ${members.map(m => `<option value="${m.id}" ${(editEntry?.memberId || NEST.auth.getCurrentMemberId()) === m.id ? 'selected' : ''}>${ui.esc(m.name)} (${ui.esc(m.relationship)})</option>`).join('')}
            </select>
          </div>
          ${type === 'monthly' && !isEdit ? `
            <div class="field">
              <label>Expected day of month</label>
              <input name="expectedDay" type="number" min="1" max="28" class="input" value="1" required />
            </div>
            <div class="field">
              <label>Start month</label>
              <input name="startMonth" type="month" class="input" value="${NEST.state.selectedMonth}" required />
            </div>
            <div class="field span-2">
              <label>Optional end month</label>
              <input name="endMonth" type="month" class="input" />
              <span class="field-hint">Leave blank to continue carrying forward every month.</span>
            </div>
          ` : `
            <div class="field">
              <label>Date received / expected</label>
              <input name="date" type="date" class="input" value="${editEntry?.date || (NEST.state.selectedMonth + '-15')}" required />
            </div>
            <div class="field">
              <label>Status</label>
              <select name="status" class="select">
                <option value="received" ${(editEntry?.status || 'received') === 'received' ? 'selected' : ''}>Received (counts as actual income)</option>
                <option value="expected" ${editEntry?.status === 'expected' ? 'selected' : ''}>Expected (excluded from actual totals)</option>
                <option value="late" ${editEntry?.status === 'late' ? 'selected' : ''}>Late (received after due date)</option>
                <option value="not_received" ${editEntry?.status === 'not_received' ? 'selected' : ''}>Not Received</option>
              </select>
            </div>
          `}
          <div class="field span-2">
            <label>Notes (optional)</label>
            <textarea name="note" class="textarea" placeholder="Add helpful context...">${ui.esc(editEntry?.note || editEntry?.notes || '')}</textarea>
          </div>
          <div class="field span-2">
            <label class="check-row">
              <input type="checkbox" name="isPrivate" ${editEntry?.isPrivate ? 'checked' : ''} />
              <span>Keep this record private (visible only to you and Household Admin)</span>
            </label>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="income-form" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Save Income'}</button>
      `,
      onMount: (el) => {
        el.querySelector('#income-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const d = NEST.store.loadData();
          const amt = Number(fd.get('amount'));
          const memberId = fd.get('memberId');
          const m = NEST.store.getMemberById(memberId);

          if (isEdit) {
            editEntry.source = fd.get('source').trim();
            editEntry.amount = amt;
            editEntry.memberId = memberId;
            editEntry.date = fd.get('date');
            editEntry.month = (fd.get('date') || '').slice(0, 7);
            editEntry.status = fd.get('status');
            editEntry.note = fd.get('note').trim();
            editEntry.isPrivate = fd.get('isPrivate') === 'on';
            NEST.store.pushActivity(`Income record updated for ${m?.name || 'member'}`, `Income · ${editEntry.status}`, memberId);
            NEST.store.saveData();
            ui.toast('Income record updated.', 'sage');
          } else if (type === 'monthly') {
            const ri = {
              id: ui.uid('ri'),
              source: fd.get('source').trim(),
              amount: amt,
              memberId,
              expectedDay: Number(fd.get('expectedDay')) || 1,
              startMonth: fd.get('startMonth'),
              endMonth: fd.get('endMonth') || '',
              status: 'active',
              isPrivate: fd.get('isPrivate') === 'on',
              notes: fd.get('note').trim()
            };
            d.recurringIncome.unshift(ri);
            NEST.store.saveData();
            NEST.store.ensureRecurringIncomeForMonth(NEST.state.selectedMonth);
            NEST.store.pushActivity(`Recurring income added for ${m?.name || 'member'}`, 'Income · Monthly schedule', memberId);
            ui.toast('Recurring income schedule added and carried forward as expected.', 'sage');
          } else {
            const date = fd.get('date');
            d.incomeEntries.unshift({
              id: ui.uid('inc'),
              recurringId: null,
              type: 'individual',
              source: fd.get('source').trim(),
              amount: amt,
              memberId,
              month: date.slice(0, 7),
              date,
              status: fd.get('status') || 'received',
              isPrivate: fd.get('isPrivate') === 'on',
              note: fd.get('note').trim()
            });
            NEST.store.saveData();
            NEST.store.pushActivity(`Individual income recorded for ${m?.name || 'member'}`, 'Income · One-time', memberId);
            ui.toast('Individual income recorded.', 'sage');
          }
          ui.closeModal();
          NEST.refresh();
        });
      }
    });
  }

  NEST.pages.openIncomeModal = openIncomeModal;

  function openRecurringTemplateModal(ri) {
    const ui = NEST.ui;
    const members = NEST.store.getMembers();
    ui.openModal({
      title: 'Edit Recurring Income Schedule',
      bodyHtml: `
        <form id="ri-edit-form" class="form-grid">
          <div class="field span-2">
            <label>Income source</label>
            <input name="source" class="input" value="${ui.esc(ri.source)}" required />
          </div>
          <div class="field">
            <label>Monthly amount (${ui.getCurrency().symbol})</label>
            <input name="amount" type="number" min="1" class="input" value="${ri.amount}" required />
          </div>
          <div class="field">
            <label>Family member</label>
            <select name="memberId" class="select">
              ${members.map(m => `<option value="${m.id}" ${ri.memberId === m.id ? 'selected' : ''}>${ui.esc(m.name)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>Expected day</label>
            <input name="expectedDay" type="number" min="1" max="28" class="input" value="${ri.expectedDay}" />
          </div>
          <div class="field">
            <label>Schedule status</label>
            <select name="status" class="select">
              <option value="active" ${ri.status === 'active' ? 'selected' : ''}>Active (auto carry-forward)</option>
              <option value="paused" ${ri.status === 'paused' ? 'selected' : ''}>Paused</option>
              <option value="stopped" ${ri.status === 'stopped' ? 'selected' : ''}>Stopped</option>
            </select>
          </div>
          <div class="field">
            <label>End month (optional)</label>
            <input name="endMonth" type="month" class="input" value="${ri.endMonth || ''}" />
          </div>
          <div class="field span-2">
            <label>Notes</label>
            <textarea name="notes" class="textarea">${ui.esc(ri.notes || '')}</textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="ri-edit-form" class="btn btn-primary">Save Schedule</button>
      `,
      onMount: (el) => {
        el.querySelector('#ri-edit-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          ri.source = fd.get('source').trim();
          ri.amount = Number(fd.get('amount'));
          ri.memberId = fd.get('memberId');
          ri.expectedDay = Number(fd.get('expectedDay')) || 1;
          ri.status = fd.get('status');
          ri.endMonth = fd.get('endMonth') || '';
          ri.notes = fd.get('notes').trim();
          NEST.store.saveData();
          ui.closeModal();
          ui.toast('Recurring income schedule updated.', 'sage');
          NEST.refresh();
        });
      }
    });
  }

  NEST.pages.income = function (container) {
    const ui = NEST.ui;
    if (!NEST.auth.can('viewIncome')) {
      container.innerHTML = ui.restrictedView('Income');
      return;
    }

    const month = NEST.state.selectedMonth;
    const members = NEST.store.getMembers();
    const canAdd = NEST.auth.can('addIncome');
    const canEdit = NEST.auth.can('editIncome');

    const allMonth = NEST.store.getVisibleIncome({ month });
    const filtered = allMonth.filter(i => (!filterMember || i.memberId === filterMember) && (!filterStatus || i.status === filterStatus));
    const recurring = NEST.store.getVisibleRecurringIncome();

    const actualReceived = allMonth.filter(i => i.status === 'received' || i.status === 'late').reduce((s, i) => s + Number(i.amount), 0);
    const expectedOnly = allMonth.filter(i => i.status === 'expected').reduce((s, i) => s + Number(i.amount), 0);
    const notReceived = allMonth.filter(i => i.status === 'not_received').reduce((s, i) => s + Number(i.amount), 0);

    const statusBadge = (st) => {
      if (st === 'received') return `<span class="badge badge-sage">Received</span>`;
      if (st === 'late') return `<span class="badge badge-blue">Received (Late)</span>`;
      if (st === 'expected') return `<span class="badge badge-amber">Expected</span>`;
      return `<span class="badge badge-rose">Not received</span>`;
    };

    container.innerHTML = `
      <div class="stack-lg">
        <div class="page-header">
          <div>
            <h1>Income Management</h1>
            <p>Actual received income for <strong>${ui.formatMonth(month)}</strong> is separated from expected recurring entries.</p>
          </div>
          ${canAdd ? `
            <div class="page-actions">
              <button class="btn btn-secondary" id="add-monthly-inc">${ui.icon('recurring')} Add Monthly Income</button>
              <button class="btn btn-primary" id="add-indiv-inc">${ui.icon('plus')} Add Individual Income</button>
            </div>
          ` : ''}
        </div>

        <div class="grid-3">
          <div class="stat-card">
            <div class="stat-top"><span class="stat-label">Actual Received Income</span><span class="stat-icon sage">${ui.icon('check')}</span></div>
            <div class="stat-value">${ui.money(actualReceived)}</div>
            <div class="stat-meta">Counted in surplus & charts</div>
          </div>
          <div class="stat-card">
            <div class="stat-top"><span class="stat-label">Expected (Pending Receipt)</span><span class="stat-icon amber">${ui.icon('calendar')}</span></div>
            <div class="stat-value">${ui.money(expectedOnly)}</div>
            <div class="stat-meta">NOT counted as actual income</div>
          </div>
          <div class="stat-card">
            <div class="stat-top"><span class="stat-label">Active Recurring Sources</span><span class="stat-icon">${ui.icon('recurring')}</span></div>
            <div class="stat-value">${recurring.filter(r => r.status === 'active').length}</div>
            <div class="stat-meta">${notReceived > 0 ? ui.money(notReceived) + ' marked not received' : 'Auto-carried forward monthly'}</div>
          </div>
        </div>

        <div class="row-between row-wrap">
          <div class="tabs">
            <button class="tab-btn ${activeTab === 'history' ? 'active' : ''}" data-tab="history">Income History (${allMonth.length})</button>
            <button class="tab-btn ${activeTab === 'recurring' ? 'active' : ''}" data-tab="recurring">Monthly Recurring (${recurring.length})</button>
          </div>
        </div>

        ${activeTab === 'history' ? `
          <div class="card">
            <div class="filter-bar">
              <span style="font-size:0.8rem;font-weight:600;color:var(--text-tertiary);display:inline-flex;align-items:center;gap:5px">${ui.icon('filter')} Filters</span>
              <select class="select" id="inc-filter-member">
                <option value="">All family members</option>
                ${members.map(m => `<option value="${m.id}" ${filterMember === m.id ? 'selected' : ''}>${ui.esc(m.name)}</option>`).join('')}
              </select>
              <select class="select" id="inc-filter-status">
                <option value="">All statuses</option>
                <option value="received" ${filterStatus === 'received' ? 'selected' : ''}>Received</option>
                <option value="expected" ${filterStatus === 'expected' ? 'selected' : ''}>Expected</option>
                <option value="late" ${filterStatus === 'late' ? 'selected' : ''}>Late</option>
                <option value="not_received" ${filterStatus === 'not_received' ? 'selected' : ''}>Not Received</option>
              </select>
              ${(filterMember || filterStatus) ? `<button class="btn btn-ghost btn-sm" id="inc-clear-filters">Reset</button>` : ''}
            </div>

            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Income Source</th>
                    <th>Member</th>
                    <th>Type</th>
                    <th>Date</th>
                    <th>Status</th>
                    <th class="num">Amount</th>
                    ${canEdit ? `<th class="num">Actions</th>` : ''}
                  </tr>
                </thead>
                <tbody>
                  ${filtered.length ? filtered.map(i => {
                    const m = NEST.store.getMemberById(i.memberId);
                    return `
                      <tr>
                        <td>
                          <div style="font-weight:600">${ui.esc(i.source)} ${i.isPrivate ? `<span class="badge" title="Private record">${ui.icon('lock')} Private</span>` : ''}</div>
                          ${i.note ? `<div style="font-size:0.75rem;color:var(--text-tertiary)">${ui.esc(i.note)}</div>` : ''}
                        </td>
                        <td>${ui.renderMemberChip(m, 'xs')}</td>
                        <td><span class="badge">${i.type === 'monthly' ? 'Monthly' : 'One-time'}</span></td>
                        <td>${ui.formatDate(i.date)}</td>
                        <td>${statusBadge(i.status)}</td>
                        <td class="num" style="font-weight:650;color:${i.status === 'expected' || i.status === 'not_received' ? 'var(--text-tertiary)' : 'var(--sage)'}">${ui.money(i.amount)}</td>
                        ${canEdit ? `
                          <td class="num">
                            <div class="row" style="justify-content:flex-end;gap:4px">
                              ${i.status === 'expected' ? `<button class="btn btn-sage btn-sm" data-mark-received="${i.id}">${ui.icon('check')} Mark Received</button>` : ''}
                              <button class="btn-icon-sm" data-edit-inc="${i.id}" title="Edit">${ui.icon('edit')}</button>
                              <button class="btn-icon-sm danger" data-del-inc="${i.id}" title="Delete">${ui.icon('trash')}</button>
                            </div>
                          </td>
                        ` : ''}
                      </tr>
                    `;
                  }).join('') : `<tr><td colspan="${canEdit ? 7 : 6}"><div class="empty-state" style="padding:26px"><p style="margin:0">No income entries match your filters for ${ui.formatMonth(month)}.</p></div></td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        ` : `
          <div class="grid-2">
            ${recurring.length ? recurring.map(ri => {
              const m = NEST.store.getMemberById(ri.memberId);
              return `
                <div class="item-card">
                  <div class="item-card-head">
                    <div class="row">
                      ${ui.renderAvatar(m?.avatar, m?.name, 'md')}
                      <div>
                        <h4>${ui.esc(ri.source)}</h4>
                        <div style="font-size:0.78rem;color:var(--text-tertiary)">${ui.esc(m?.name || 'Member')} · Expected on day ${ri.expectedDay}</div>
                      </div>
                    </div>
                    <span class="badge ${ri.status === 'active' ? 'badge-sage' : ri.status === 'paused' ? 'badge-amber' : 'badge-rose'}">${ui.esc(ri.status)}</span>
                  </div>
                  <div class="item-kv-grid">
                    <div><div class="kv-label">Expected Amount</div><div class="kv-value">${ui.money(ri.amount)}</div></div>
                    <div><div class="kv-label">Start → End</div><div class="kv-value" style="font-size:0.84rem">${ui.formatMonthShort(ri.startMonth)} → ${ri.endMonth ? ui.formatMonthShort(ri.endMonth) : 'Ongoing'}</div></div>
                  </div>
                  ${ri.notes ? `<p style="font-size:0.8rem;color:var(--text-secondary)">${ui.esc(ri.notes)}</p>` : ''}
                  ${canEdit ? `
                    <div class="row" style="justify-content:flex-end;gap:8px">
                      <button class="btn btn-secondary btn-sm" data-toggle-ri="${ri.id}">${ri.status === 'active' ? 'Pause' : 'Resume'}</button>
                      <button class="btn btn-secondary btn-sm" data-edit-ri="${ri.id}">${ui.icon('edit')} Edit</button>
                    </div>
                  ` : ''}
                </div>
              `;
            }).join('') : `<div class="card"><div class="empty-state"><p style="margin:0">No recurring monthly income sources yet.</p></div></div>`}
          </div>
        `}
      </div>
    `;

    const addMonthly = container.querySelector('#add-monthly-inc');
    if (addMonthly) addMonthly.addEventListener('click', () => openIncomeModal('monthly'));
    const addIndiv = container.querySelector('#add-indiv-inc');
    if (addIndiv) addIndiv.addEventListener('click', () => openIncomeModal('individual'));

    container.querySelectorAll('[data-tab]').forEach(btn => {
      btn.addEventListener('click', () => { activeTab = btn.dataset.tab; NEST.pages.income(container); });
    });

    const fMem = container.querySelector('#inc-filter-member');
    if (fMem) fMem.addEventListener('change', (e) => { filterMember = e.target.value; NEST.pages.income(container); });
    const fSt = container.querySelector('#inc-filter-status');
    if (fSt) fSt.addEventListener('change', (e) => { filterStatus = e.target.value; NEST.pages.income(container); });
    const clr = container.querySelector('#inc-clear-filters');
    if (clr) clr.addEventListener('click', () => { filterMember = ''; filterStatus = ''; NEST.pages.income(container); });

    container.querySelectorAll('[data-mark-received]').forEach(btn => {
      btn.addEventListener('click', () => {
        const entry = allMonth.find(x => x.id === btn.dataset.markReceived);
        if (!entry) return;
        entry.status = 'received';
        entry.note = 'Confirmed received';
        NEST.store.pushActivity(`Confirmed income received (${entry.source})`, 'Income', entry.memberId);
        NEST.store.saveData();
        ui.toast('Income marked as received.', 'sage');
        NEST.refresh();
      });
    });

    container.querySelectorAll('[data-edit-inc]').forEach(btn => {
      btn.addEventListener('click', () => {
        const entry = allMonth.find(x => x.id === btn.dataset.editInc);
        if (entry) openIncomeModal(entry.type, entry);
      });
    });

    container.querySelectorAll('[data-del-inc]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.delInc;
        ui.confirmDialog({
          title: 'Delete Income Record',
          message: 'Remove this income entry permanently from history?',
          confirmLabel: 'Delete',
          tone: 'danger',
          onConfirm: () => {
            const d = NEST.store.loadData();
            d.incomeEntries = d.incomeEntries.filter(x => x.id !== id);
            NEST.store.saveData();
            ui.toast('Income record removed.', 'default');
            NEST.refresh();
          }
        });
      });
    });

    container.querySelectorAll('[data-toggle-ri]').forEach(btn => {
      btn.addEventListener('click', () => {
        const ri = recurring.find(r => r.id === btn.dataset.toggleRi);
        if (!ri) return;
        ri.status = ri.status === 'active' ? 'paused' : 'active';
        NEST.store.saveData();
        ui.toast(`Schedule ${ri.status}.`, 'sage');
        NEST.refresh();
      });
    });

    container.querySelectorAll('[data-edit-ri]').forEach(btn => {
      btn.addEventListener('click', () => {
        const ri = recurring.find(r => r.id === btn.dataset.editRi);
        if (ri) openRecurringTemplateModal(ri);
      });
    });
  };
})();

