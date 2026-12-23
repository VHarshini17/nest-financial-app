/* ============================================================================
   NEST Budget Management
   Overall household monthly budget, category budgets & optional member budgets
   with 80% warning & 100% alert indicators. Planned vs Actual clearly separated.
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};
  NEST.pages = NEST.pages || {};

  function openEditBudgetsModal() {
    const ui = NEST.ui;
    const d = NEST.store.loadData();
    const b = d.budgets || { overallMonthly: 0, categories: {}, members: {} };
    const members = NEST.store.getMembers();

    ui.openModal({
      title: 'Configure Monthly Budgets',
      subtitle: 'Planned limits are tracked against actual recorded expenses.',
      size: 'lg',
      bodyHtml: `
        <form id="budget-form" class="stack-md">
          <div class="field">
            <label>Overall household monthly budget (${ui.getCurrency().symbol})</label>
            <input name="overallMonthly" type="number" min="0" class="input" value="${b.overallMonthly || 0}" required />
          </div>
          <div>
            <h4 style="font-size:0.9rem;margin-bottom:8px">Category Budgets</h4>
            <div class="form-grid">
              ${ui.EXPENSE_CATEGORIES.map(c => `
                <div class="field">
                  <label>${c}</label>
                  <input name="cat_${c}" type="number" min="0" class="input" value="${b.categories[c] || 0}" />
                </div>
              `).join('')}
            </div>
          </div>
          <div>
            <h4 style="font-size:0.9rem;margin-bottom:8px">Optional Member-wise Budgets</h4>
            <div class="form-grid">
              ${members.map(m => `
                <div class="field">
                  <label class="row" style="gap:6px">${ui.renderAvatar(m.avatar, m.name, 'xs')} ${ui.esc(m.name)}</label>
                  <input name="mem_${m.id}" type="number" min="0" class="input" value="${(b.members && b.members[m.id]) || ''}" placeholder="Optional" />
                </div>
              `).join('')}
            </div>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="budget-form" class="btn btn-primary">Save Budgets</button>
      `,
      onMount: (el) => {
        el.querySelector('#budget-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          b.overallMonthly = Number(fd.get('overallMonthly')) || 0;
          b.categories = b.categories || {};
          ui.EXPENSE_CATEGORIES.forEach(c => { b.categories[c] = Number(fd.get('cat_' + c)) || 0; });
          b.members = {};
          members.forEach(m => {
            const val = Number(fd.get('mem_' + m.id));
            if (val > 0) b.members[m.id] = val;
          });
          d.budgets = b;
          NEST.store.pushActivity('Monthly household budgets updated', 'Budgets');
          NEST.store.saveData();
          ui.closeModal();
          ui.toast('Budgets saved.', 'sage');
          NEST.refresh();
        });
      }
    });
  }

  NEST.pages.budgets = function (container) {
    const ui = NEST.ui;
    if (!NEST.auth.can('viewBudgets')) {
      container.innerHTML = ui.restrictedView('Budgets');
      return;
    }

    const month = NEST.state.selectedMonth;
    const canManage = NEST.auth.can('manageBudgets');
    const budgets = NEST.store.getBudgets();
    const expenses = NEST.auth.can('viewExpenses') ? NEST.store.getVisibleExpenses({ month }) : [];

    const totalSpent = expenses.reduce((s, e) => s + Number(e.amount), 0);
    const overall = Number(budgets.overallMonthly) || 0;
    const overallPct = overall > 0 ? (totalSpent / overall) * 100 : 0;
    const overallState = overallPct >= 100 ? 'rose' : overallPct >= 80 ? 'amber' : 'sage';

    const byCat = {};
    const byMem = {};
    expenses.forEach(e => {
      byCat[e.category] = (byCat[e.category] || 0) + Number(e.amount);
      byMem[e.paidBy] = (byMem[e.paidBy] || 0) + Number(e.amount);
    });

    const memberBudgets = Object.entries(budgets.members || {}).filter(([_, amt]) => amt > 0);
    const alertsCount = ui.EXPENSE_CATEGORIES.filter(c => {
      const lim = Number(budgets.categories[c]) || 0;
      return lim > 0 && ((byCat[c] || 0) / lim) >= 0.8;
    }).length;

    container.innerHTML = `
      <div class="stack-lg">
        <div class="page-header">
          <div>
            <h1>Budget Management</h1>
            <p>Planned limits vs actual recorded expenses for <strong>${ui.formatMonth(month)}</strong>. Alerts trigger at 80% and 100%.</p>
          </div>
          ${canManage ? `<button class="btn btn-primary" id="edit-budgets-btn">${ui.icon('edit')} Edit Budgets</button>` : ''}
        </div>

        <div class="card" style="${overallState === 'rose' ? 'border-color:var(--rose-border)' : overallState === 'amber' ? 'border-color:var(--amber-border)' : ''}">
          <div class="row-between row-wrap" style="margin-bottom:14px">
            <div>
              <div class="card-subtitle">Overall Household Monthly Budget</div>
              <h2 style="margin-top:2px">${ui.money(totalSpent)} <span style="font-size:1rem;font-weight:500;color:var(--text-tertiary)">of ${ui.money(overall)} planned</span></h2>
            </div>
            <span class="badge badge-${overallState === 'rose' ? 'rose' : overallState === 'amber' ? 'amber' : 'sage'}">
              ${overallState === 'rose' ? 'Budget exceeded (100%+)' : overallState === 'amber' ? 'Approaching limit (80%+)' : 'Within planned budget'}
            </span>
          </div>
          <div class="progress lg">
            <div class="progress-fill ${overallState}" style="width:${Math.min(100, overallPct).toFixed(1)}%"></div>
          </div>
          <div class="grid-3" style="margin-top:16px">
            <div class="card-subtle"><div class="kv-label">Planned Budget</div><div class="kv-value">${ui.money(overall)}</div></div>
            <div class="card-subtle"><div class="kv-label">Actual Spent</div><div class="kv-value">${ui.money(totalSpent)}</div></div>
            <div class="card-subtle"><div class="kv-label">Remaining</div><div class="kv-value" style="color:${overall - totalSpent < 0 ? 'var(--rose)' : 'var(--sage)'}">${ui.money(overall - totalSpent)}</div></div>
          </div>
        </div>

        ${alertsCount > 0 ? `
          <div class="callout warn">
            ${ui.icon('alert')}
            <div><strong>${alertsCount} category budget${alertsCount > 1 ? 's' : ''}</strong> reached 80% or 100% utilisation in ${ui.formatMonth(month)}. Check the highlighted cards below.</div>
          </div>
        ` : ''}

        <section>
          <h3 style="font-size:1.02rem;margin-bottom:12px">Category Budgets</h3>
          <div class="grid-2">
            ${ui.EXPENSE_CATEGORIES.map(cat => {
              const limit = Number(budgets.categories[cat]) || 0;
              const spent = byCat[cat] || 0;
              const rem = limit - spent;
              const pct = limit > 0 ? (spent / limit) * 100 : 0;
              const cls = pct >= 100 ? 'over' : pct >= 80 ? 'warn' : '';
              const barCls = pct >= 100 ? 'rose' : pct >= 80 ? 'amber' : 'sage';
              return `
                <div class="budget-row ${cls}">
                  <div class="row-between">
                    <span class="row" style="gap:8px;font-weight:650">
                      <span class="legend-dot" style="background:${ui.CATEGORY_COLORS[cat] || '#8299A8'}"></span>
                      ${ui.esc(cat)}
                    </span>
                    ${limit > 0 ? `<span class="badge ${pct >= 100 ? 'badge-rose' : pct >= 80 ? 'badge-amber' : 'badge-sage'}">${pct.toFixed(0)}% used</span>` : `<span class="badge">No limit set</span>`}
                  </div>
                  <div class="progress">
                    <div class="progress-fill ${limit > 0 ? barCls : 'muted'}" style="width:${limit > 0 ? Math.min(100, pct).toFixed(1) : 0}%"></div>
                  </div>
                  <div class="row-between" style="font-size:0.8rem;color:var(--text-secondary)">
                    <span>Actual: <strong>${ui.money(spent)}</strong></span>
                    <span>Planned: <strong>${limit > 0 ? ui.money(limit) : '—'}</strong></span>
                    <span>Left: <strong style="color:${limit > 0 && rem < 0 ? 'var(--rose)' : 'inherit'}">${limit > 0 ? ui.money(rem) : '—'}</strong></span>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </section>

        ${memberBudgets.length ? `
          <section>
            <h3 style="font-size:1.02rem;margin-bottom:12px">Member-wise Monthly Budgets</h3>
            <div class="grid-3">
              ${memberBudgets.map(([mid, limit]) => {
                const m = NEST.store.getMemberById(mid);
                if (!m) return '';
                const spent = byMem[mid] || 0;
                const pct = (spent / limit) * 100;
                const barCls = pct >= 100 ? 'rose' : pct >= 80 ? 'amber' : 'sage';
                return `
                  <div class="budget-row ${pct >= 100 ? 'over' : pct >= 80 ? 'warn' : ''}">
                    <div class="row-between">
                      ${ui.renderMemberChip(m, 'sm')}
                      <span class="badge ${pct >= 100 ? 'badge-rose' : pct >= 80 ? 'badge-amber' : 'badge-sage'}">${pct.toFixed(0)}%</span>
                    </div>
                    <div class="progress"><div class="progress-fill ${barCls}" style="width:${Math.min(100, pct).toFixed(1)}%"></div></div>
                    <div class="row-between" style="font-size:0.78rem;color:var(--text-secondary)">
                      <span>Paid: <strong>${ui.money(spent)}</strong></span>
                      <span>Budget: <strong>${ui.money(limit)}</strong></span>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </section>
        ` : ''}
      </div>
    `;

    const btn = container.querySelector('#edit-budgets-btn');
    if (btn) btn.addEventListener('click', openEditBudgetsModal);
  };
})();

