/* ============================================================================
   NEST Income Management
   - Main view: Clean Contribution Summary (Total Income, Monthly vs Daily,
     and each member's contribution with original avatar & type breakdown)
   - Separate View Transaction History view with Month, Member & Type filters
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};
  NEST.pages = NEST.pages || {};

  let viewMode = 'summary'; // 'summary' | 'history'
  let historyMonthFilter = null; // null = follow selectedMonth, '' = all months
  let filterMember = '';
  let filterType = '';

  const MONTHLY_PRESETS = ['Salary', 'Monthly rent received', 'Other monthly income'];
  const DAILY_PRESETS = ['Daily wages', 'One-time rent', 'Other income'];

  function openIncomeModal(defaultType = 'monthly', editEntry = null) {
    const ui = NEST.ui;
    const members = NEST.store.getMembers();
    const isEdit = !!editEntry;
    let entryType = editEntry ? (editEntry.type === 'monthly' ? 'monthly' : 'daily') : defaultType;
    const presets = () => (entryType === 'monthly' ? MONTHLY_PRESETS : DAILY_PRESETS);

    ui.openModal({
      title: isEdit ? 'Edit Income' : 'Add Income',
      subtitle: 'Saved income is immediately included in your monthly total and Financial Overview.',
      bodyHtml: `
        <form id="income-form" class="form-grid">
          <div class="field span-2">
            <label>Income type</label>
            <div class="tabs" id="inc-type-tabs">
              <button type="button" class="tab-btn ${entryType === 'monthly' ? 'active' : ''}" data-inc-type="monthly">Monthly Income</button>
              <button type="button" class="tab-btn ${entryType === 'daily' ? 'active' : ''}" data-inc-type="daily">Daily / Individual Income</button>
            </div>
          </div>
          <div class="field span-2">
            <label>Income source</label>
            <div class="chip-group" id="inc-preset-chips" style="margin-bottom:6px">
              ${presets().map(p => `<button type="button" class="select-chip" data-preset="${ui.esc(p)}">${ui.esc(p)}</button>`).join('')}
            </div>
            <input name="source" class="input" placeholder="e.g. Salary, Monthly rent received, Daily wages" value="${ui.esc(editEntry?.source || presets()[0])}" required />
          </div>
          <div class="field">
            <label>Amount (${ui.getCurrency().symbol})</label>
            <input name="amount" type="number" min="1" step="0.01" class="input" placeholder="60000" value="${editEntry?.amount || ''}" required />
          </div>
          <div class="field">
            <label>Family member receiving income</label>
            <select name="memberId" class="select" required>
              ${members.map(m => `<option value="${m.id}" ${(editEntry?.memberId || NEST.auth.getCurrentMemberId()) === m.id ? 'selected' : ''}>${ui.esc(m.name)} (${ui.esc(m.relationship)})</option>`).join('')}
            </select>
          </div>
          <div class="field span-2" id="inc-when-field">
            ${entryType === 'monthly' ? `
              <label>Relevant month</label>
              <input name="month" type="month" class="input" value="${editEntry?.month || NEST.state.selectedMonth}" required />
            ` : `
              <label>Date received</label>
              <input name="date" type="date" class="input" value="${editEntry?.date || (NEST.state.selectedMonth + '-15')}" required />
            `}
          </div>
          <div class="field span-2">
            <label>Optional note</label>
            <textarea name="note" class="textarea" placeholder="Add any helpful note...">${ui.esc(editEntry?.note || '')}</textarea>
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
        <button type="submit" form="income-form" class="btn btn-gold">${isEdit ? 'Save Changes' : 'Save Income'}</button>
      `,
      onMount: (el) => {
        const form = el.querySelector('#income-form');
        const sourceInput = form.querySelector('input[name="source"]');
        const chipWrap = el.querySelector('#inc-preset-chips');
        const whenWrap = el.querySelector('#inc-when-field');

        const bindChips = () => {
          chipWrap.querySelectorAll('[data-preset]').forEach(ch => {
            ch.addEventListener('click', () => {
              sourceInput.value = ch.dataset.preset;
              chipWrap.querySelectorAll('[data-preset]').forEach(x => x.classList.remove('active'));
              ch.classList.add('active');
            });
          });
        };
        bindChips();

        el.querySelectorAll('[data-inc-type]').forEach(tab => {
          tab.addEventListener('click', () => {
            entryType = tab.dataset.incType;
            el.querySelectorAll('[data-inc-type]').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            chipWrap.innerHTML = presets().map(p => `<button type="button" class="select-chip" data-preset="${ui.esc(p)}">${ui.esc(p)}</button>`).join('');
            bindChips();
            if (!isEdit) sourceInput.value = presets()[0];
            whenWrap.innerHTML = entryType === 'monthly'
              ? `<label>Relevant month</label><input name="month" type="month" class="input" value="${editEntry?.month || NEST.state.selectedMonth}" required />`
              : `<label>Date received</label><input name="date" type="date" class="input" value="${editEntry?.date || (NEST.state.selectedMonth + '-15')}" required />`;
          });
        });

        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const amt = Number(fd.get('amount'));
          const memberId = fd.get('memberId');
          const m = NEST.store.getMemberById(memberId);
          const monthVal = entryType === 'monthly'
            ? fd.get('month')
            : (fd.get('date') || '').slice(0, 7);
          const dateVal = entryType === 'monthly'
            ? `${monthVal}-01`
            : fd.get('date');

          const d = NEST.store.loadData();
          if (isEdit) {
            editEntry.type = entryType;
            editEntry.source = fd.get('source').trim();
            editEntry.amount = amt;
            editEntry.memberId = memberId;
            editEntry.month = monthVal;
            editEntry.date = dateVal;
            editEntry.status = 'received';
            editEntry.note = fd.get('note').trim();
            editEntry.isPrivate = fd.get('isPrivate') === 'on';
            NEST.store.pushActivity(`Income updated for ${m?.name || 'member'}`, 'Income', memberId);
            ui.toast('Income updated and reflected in monthly totals.', 'sage');
          } else {
            d.incomeEntries.unshift({
              id: ui.uid('inc'),
              recurringId: null,
              type: entryType,
              source: fd.get('source').trim(),
              amount: amt,
              memberId,
              month: monthVal,
              date: dateVal,
              status: 'received',
              isPrivate: fd.get('isPrivate') === 'on',
              note: fd.get('note').trim()
            });
            NEST.store.pushActivity(`Income added for ${m?.name || 'member'}`, `Income · ${entryType === 'monthly' ? 'Monthly' : 'Daily'}`, memberId);
            ui.toast('Income saved and added to monthly totals.', 'sage');
          }
          NEST.store.saveData();
          NEST.state.selectedMonth = monthVal;
          ui.closeModal();
          NEST.refresh();
        });
      }
    });
  }

  NEST.pages.openIncomeModal = openIncomeModal;

  function openTotalIncomeBreakdown(month, entries, total) {
    const ui = NEST.ui;
    ui.openModal({
      title: `Income Breakdown — ${ui.formatMonth(month)}`,
      subtitle: `Total household income: ${ui.moneyPlain(total)} across ${entries.length} entr${entries.length === 1 ? 'y' : 'ies'}`,
      size: 'lg',
      bodyHtml: entries.length ? `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Contributor</th>
                <th>Type</th>
                <th>Income Source</th>
                <th>Date / Month</th>
                <th class="num">Amount Contributed</th>
              </tr>
            </thead>
            <tbody>
              ${entries.map(i => {
                const m = NEST.store.getMemberById(i.memberId);
                const typeLabel = i.type === 'monthly' ? 'Monthly' : 'Daily / Individual';
                const whenLabel = i.type === 'monthly' ? ui.formatMonth(i.month || (i.date || '').slice(0, 7)) : ui.formatDate(i.date);
                return `
                  <tr>
                    <td>${ui.renderMemberChip(m, 'sm')}</td>
                    <td><span class="badge ${i.type === 'monthly' ? 'badge-blue' : ''}">${typeLabel}</span></td>
                    <td>
                      <strong>${ui.esc(i.source)}</strong>
                      ${i.note ? `<div style="font-size:0.74rem;color:var(--text-tertiary)">${ui.esc(i.note)}</div>` : ''}
                    </td>
                    <td>${ui.esc(whenLabel)}</td>
                    <td class="num" style="font-weight:700;color:var(--sage)">${ui.money(i.amount)}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      ` : `<div class="empty-state"><p>No income recorded for ${ui.formatMonth(month)} yet.</p></div>`,
      footerHtml: `<button type="button" class="btn btn-secondary" data-close-modal>Close</button>`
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
    const months = NEST.store.getAvailableMonths();
    const canAdd = NEST.auth.can('addIncome');
    const canEdit = NEST.auth.can('editIncome');

    const activeMonthEntries = NEST.store.getVisibleIncome({ month });
    const totalIncome = activeMonthEntries.reduce((s, i) => s + (Number(i.amount) || 0), 0);
    const monthlyTotal = activeMonthEntries.filter(i => i.type === 'monthly').reduce((s, i) => s + (Number(i.amount) || 0), 0);
    const dailyTotal = activeMonthEntries.filter(i => i.type !== 'monthly').reduce((s, i) => s + (Number(i.amount) || 0), 0);

    // Member-wise contribution summary (with Monthly vs Daily breakdown)
    const byMember = {};
    activeMonthEntries.forEach(i => {
      if (!byMember[i.memberId]) byMember[i.memberId] = { total: 0, monthly: 0, daily: 0, count: 0 };
      const amt = Number(i.amount) || 0;
      byMember[i.memberId].total += amt;
      if (i.type === 'monthly') byMember[i.memberId].monthly += amt;
      else byMember[i.memberId].daily += amt;
      byMember[i.memberId].count += 1;
    });
    const memberContribs = Object.entries(byMember)
      .map(([mid, stats]) => ({ member: NEST.store.getMemberById(mid), ...stats }))
      .filter(x => x.member && x.total > 0)
      .sort((a, b) => b.total - a.total);

    // History view dataset
    const effHistoryMonth = historyMonthFilter === null ? month : historyMonthFilter;
    const historyEntries = NEST.store.getVisibleIncome(effHistoryMonth ? { month: effHistoryMonth } : {});
    const filteredHistory = historyEntries.filter(i => {
      if (filterMember && i.memberId !== filterMember) return false;
      if (filterType === 'monthly' && i.type !== 'monthly') return false;
      if (filterType === 'daily' && i.type === 'monthly') return false;
      return true;
    });

    container.innerHTML = `
      <div class="stack-lg">
        <div class="page-header">
          <div>
            <h1>Income</h1>
            <p>${viewMode === 'summary'
              ? `Contribution summary for <strong>${ui.formatMonth(month)}</strong>.`
              : `Full income transaction history across your household.`}</p>
          </div>
          <div class="page-actions">
            ${viewMode === 'summary'
              ? `<button class="btn btn-secondary" id="btn-view-inc-history">${ui.icon('calendar')} View Transaction History</button>`
              : `<button class="btn btn-secondary" id="btn-back-inc-summary">${ui.icon('chevLeft')} Back to Income Summary</button>`}
            ${canAdd ? `<button class="btn btn-gold" id="add-monthly-inc">${ui.icon('plus')} Add Income</button>` : ''}
          </div>
        </div>

        <div class="tabs">
          <button class="tab-btn ${viewMode === 'summary' ? 'active' : ''}" data-inc-view="summary">Contribution Summary</button>
          <button class="tab-btn ${viewMode === 'history' ? 'active' : ''}" data-inc-view="history">View Transaction History</button>
        </div>

        ${viewMode === 'summary' ? `
          <div class="grid-3">
            <div class="stat-card clickable-stat" id="total-income-card" role="button" tabindex="0" title="Click to inspect contributor breakdown">
              <div class="stat-top">
                <span class="stat-label">Total Household Income</span>
                <span class="stat-icon sage">${ui.icon('income')}</span>
              </div>
              <div class="stat-value" style="color:var(--sage)">${ui.money(totalIncome)}</div>
              <div class="stat-meta">${activeMonthEntries.length} entr${activeMonthEntries.length === 1 ? 'y' : 'ies'} in ${ui.formatMonthShort(month)} · Click for breakdown</div>
            </div>
            <div class="stat-card">
              <div class="stat-top"><span class="stat-label">Monthly Income</span><span class="stat-icon">${ui.icon('calendar')}</span></div>
              <div class="stat-value">${ui.money(monthlyTotal)}</div>
              <div class="stat-meta">Salary, monthly rent & other</div>
            </div>
            <div class="stat-card">
              <div class="stat-top"><span class="stat-label">Daily / Individual Income</span><span class="stat-icon lavender">${ui.icon('check')}</span></div>
              <div class="stat-value">${ui.money(dailyTotal)}</div>
              <div class="stat-meta">Daily wages, one-time rent & extras</div>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <div class="card-title">Family Member Contributions</div>
                <div class="card-subtitle">Total contributed in ${ui.formatMonth(month)} with monthly and daily breakdown</div>
              </div>
              <button class="btn btn-secondary btn-sm" id="btn-open-history-inline">View Transaction History →</button>
            </div>
            ${memberContribs.length ? `
              <div class="grid-2" style="gap:14px">
                ${memberContribs.map(({ member, total, monthly, daily, count }) => {
                  const pct = totalIncome > 0 ? (total / totalIncome) * 100 : 0;
                  const typeBadges = [];
                  if (monthly > 0) typeBadges.push(`<span class="badge badge-blue">Monthly: ${ui.money(monthly)}</span>`);
                  if (daily > 0) typeBadges.push(`<span class="badge">Daily: ${ui.money(daily)}</span>`);
                  return `
                    <div class="item-card" style="padding:16px 18px">
                      <div class="row-between">
                        <div class="row" style="gap:12px">
                          ${ui.renderAvatar(member.avatar, member.name, 'md')}
                          <div>
                            <div style="font-weight:660;font-size:0.96rem">${ui.esc(member.name)}</div>
                            <div style="font-size:0.76rem;color:var(--text-tertiary)">${ui.esc(member.relationship)} · ${count} entr${count === 1 ? 'y' : 'ies'} (${pct.toFixed(0)}%)</div>
                          </div>
                        </div>
                        <div style="font-size:1.15rem;font-weight:700;color:var(--sage);font-variant-numeric:tabular-nums">${ui.money(total)}</div>
                      </div>
                      <div class="progress"><div class="progress-fill sage" style="width:${pct.toFixed(1)}%"></div></div>
                      <div class="row-wrap" style="gap:6px">${typeBadges.join('')}</div>
                    </div>
                  `;
                }).join('')}
              </div>
            ` : `<div class="empty-state"><p>No income recorded for ${ui.formatMonth(month)} yet.</p></div>`}
          </div>
        ` : `
          <div class="card">
            <div class="card-header">
              <div class="card-title">Income Transaction History (${filteredHistory.length})</div>
            </div>
            <div class="filter-bar">
              <span style="font-size:0.8rem;font-weight:600;color:var(--text-tertiary);display:inline-flex;align-items:center;gap:5px">${ui.icon('filter')} Filters</span>
              <select class="select" id="inc-filter-month">
                <option value="" ${effHistoryMonth === '' ? 'selected' : ''}>All months</option>
                ${months.map(m => `<option value="${m}" ${effHistoryMonth === m ? 'selected' : ''}>${ui.formatMonth(m)}</option>`).join('')}
              </select>
              <select class="select" id="inc-filter-member">
                <option value="">All family members</option>
                ${members.map(m => `<option value="${m.id}" ${filterMember === m.id ? 'selected' : ''}>${ui.esc(m.name)}</option>`).join('')}
              </select>
              <select class="select" id="inc-filter-type">
                <option value="">All income types</option>
                <option value="monthly" ${filterType === 'monthly' ? 'selected' : ''}>Monthly Income</option>
                <option value="daily" ${filterType === 'daily' ? 'selected' : ''}>Daily / Individual Income</option>
              </select>
              ${(filterMember || filterType || effHistoryMonth !== month) ? `<button class="btn btn-ghost btn-sm" id="inc-clear-filters">Reset</button>` : ''}
            </div>

            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Date / Month</th>
                    <th>Income Source</th>
                    <th>Contributor</th>
                    <th>Income Type</th>
                    <th class="num">Amount</th>
                    ${canEdit ? `<th class="num">Actions</th>` : ''}
                  </tr>
                </thead>
                <tbody>
                  ${filteredHistory.length ? filteredHistory.map(i => {
                    const m = NEST.store.getMemberById(i.memberId);
                    const isMonthly = i.type === 'monthly';
                    return `
                      <tr>
                        <td style="white-space:nowrap">${isMonthly ? ui.formatMonth(i.month || (i.date || '').slice(0, 7)) : ui.formatDate(i.date)}</td>
                        <td>
                          <div style="font-weight:600">${ui.esc(i.source)} ${i.isPrivate ? `<span class="badge">${ui.icon('lock')} Private</span>` : ''}</div>
                          ${i.note ? `<div style="font-size:0.75rem;color:var(--text-tertiary)">${ui.esc(i.note)}</div>` : ''}
                        </td>
                        <td>${ui.renderMemberChip(m, 'xs')}</td>
                        <td><span class="badge ${isMonthly ? 'badge-blue' : ''}">${isMonthly ? 'Monthly' : 'Daily / Individual'}</span></td>
                        <td class="num" style="font-weight:680;color:var(--sage)">${ui.money(i.amount)}</td>
                        ${canEdit ? `
                          <td class="num">
                            <div class="row" style="justify-content:flex-end;gap:4px">
                              <button class="btn-icon-sm" data-edit-inc="${i.id}" title="Edit">${ui.icon('edit')}</button>
                              <button class="btn-icon-sm danger" data-del-inc="${i.id}" title="Delete">${ui.icon('trash')}</button>
                            </div>
                          </td>
                        ` : ''}
                      </tr>
                    `;
                  }).join('') : `<tr><td colspan="${canEdit ? 6 : 5}"><div class="empty-state" style="padding:26px"><p style="margin:0">No income entries match your filters.</p></div></td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        `}
      </div>
    `;

    container.querySelectorAll('[data-inc-view]').forEach(btn => {
      btn.addEventListener('click', () => { viewMode = btn.dataset.incView; NEST.pages.income(container); });
    });
    const toHist = container.querySelector('#btn-view-inc-history');
    if (toHist) toHist.addEventListener('click', () => { viewMode = 'history'; NEST.pages.income(container); });
    const toHistIn = container.querySelector('#btn-open-history-inline');
    if (toHistIn) toHistIn.addEventListener('click', () => { viewMode = 'history'; NEST.pages.income(container); });
    const backSum = container.querySelector('#btn-back-inc-summary');
    if (backSum) backSum.addEventListener('click', () => { viewMode = 'summary'; NEST.pages.income(container); });

    const card = container.querySelector('#total-income-card');
    if (card) {
      card.addEventListener('click', () => openTotalIncomeBreakdown(month, activeMonthEntries, totalIncome));
      card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openTotalIncomeBreakdown(month, activeMonthEntries, totalIncome); } });
    }

    const addMonthly = container.querySelector('#add-monthly-inc');
    if (addMonthly) addMonthly.addEventListener('click', () => openIncomeModal('monthly'));

    const fMo = container.querySelector('#inc-filter-month');
    if (fMo) fMo.addEventListener('change', (e) => { historyMonthFilter = e.target.value; NEST.pages.income(container); });
    const fMem = container.querySelector('#inc-filter-member');
    if (fMem) fMem.addEventListener('change', (e) => { filterMember = e.target.value; NEST.pages.income(container); });
    const fTp = container.querySelector('#inc-filter-type');
    if (fTp) fTp.addEventListener('change', (e) => { filterType = e.target.value; NEST.pages.income(container); });
    const clr = container.querySelector('#inc-clear-filters');
    if (clr) clr.addEventListener('click', () => { historyMonthFilter = null; filterMember = ''; filterType = ''; NEST.pages.income(container); });

    container.querySelectorAll('[data-edit-inc]').forEach(btn => {
      btn.addEventListener('click', () => {
        const entry = filteredHistory.find(x => x.id === btn.dataset.editInc);
        if (entry) openIncomeModal(entry.type === 'monthly' ? 'monthly' : 'daily', entry);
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
  };
})();
