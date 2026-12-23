/* ============================================================================
   NEST Savings Goals
   - Supports household & individual member goals
   - Manual contribution history with exact member avatars
   - STRICT RULE: Savings contributions are NEVER counted as ordinary expenses
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};
  NEST.pages = NEST.pages || {};

  function openAddGoalModal() {
    const ui = NEST.ui;
    const members = NEST.store.getMembers();
    ui.openModal({
      title: 'Create Savings Goal',
      subtitle: 'Contributions are tracked separately and never counted as ordinary expenses.',
      bodyHtml: `
        <form id="goal-form" class="form-grid">
          <div class="field span-2">
            <label>Goal name</label>
            <input name="name" class="input" placeholder="e.g. Emergency Fund, Home Down Payment, Holiday" required />
          </div>
          <div class="field">
            <label>Target amount (${ui.getCurrency().symbol})</label>
            <input name="targetAmount" type="number" min="1" class="input" required />
          </div>
          <div class="field">
            <label>Starting amount saved (${ui.getCurrency().symbol})</label>
            <input name="startingAmount" type="number" min="0" class="input" value="0" />
          </div>
          <div class="field">
            <label>Goal owner / scope</label>
            <select name="owner" class="select">
              <option value="household">Entire Household</option>
              ${members.map(m => `<option value="${m.id}">${ui.esc(m.name)} (Individual)</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>Target date (optional)</label>
            <input name="targetDate" type="date" class="input" />
          </div>
          <div class="field span-2">
            <label>Notes (optional)</label>
            <textarea name="notes" class="textarea" placeholder="Purpose or milestone notes..."></textarea>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="goal-form" class="btn btn-primary">Create Goal</button>
      `,
      onMount: (el) => {
        el.querySelector('#goal-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const owner = fd.get('owner');
          const d = NEST.store.loadData();
          d.savingsGoals.unshift({
            id: ui.uid('sg'),
            name: fd.get('name').trim(),
            scope: owner === 'household' ? 'household' : 'member',
            memberId: owner === 'household' ? null : owner,
            targetAmount: Number(fd.get('targetAmount')),
            startingAmount: Number(fd.get('startingAmount')) || 0,
            targetDate: fd.get('targetDate') || '',
            notes: fd.get('notes').trim(),
            contributions: []
          });
          NEST.store.pushActivity(`Savings goal created (${fd.get('name').trim()})`, 'Savings Goals', owner === 'household' ? null : owner);
          NEST.store.saveData();
          ui.closeModal();
          ui.toast('Savings goal created.', 'sage');
          NEST.refresh();
        });
      }
    });
  }

  function openContributeModal(goal) {
    const ui = NEST.ui;
    const members = NEST.store.getMembers();
    ui.openModal({
      title: `Add Contribution`,
      subtitle: `${goal.name} · Does not affect ordinary expense totals`,
      size: 'sm',
      bodyHtml: `
        <form id="contrib-form" class="stack-sm">
          <div class="field">
            <label>Amount (${ui.getCurrency().symbol})</label>
            <input name="amount" type="number" min="1" step="0.01" class="input" required />
          </div>
          <div class="field">
            <label>Date</label>
            <input name="date" type="date" class="input" value="2026-12-23" required />
          </div>
          <div class="field">
            <label>Contributing member</label>
            <select name="memberId" class="select">
              ${members.map(m => `<option value="${m.id}" ${m.id === (goal.memberId || NEST.auth.getCurrentMemberId()) ? 'selected' : ''}>${ui.esc(m.name)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>Note (optional)</label>
            <input name="note" class="input" placeholder="e.g. Monthly transfer" />
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="contrib-form" class="btn btn-primary">${ui.icon('plus')} Record Contribution</button>
      `,
      onMount: (el) => {
        el.querySelector('#contrib-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          goal.contributions.unshift({
            id: ui.uid('sc'),
            amount: Number(fd.get('amount')),
            date: fd.get('date'),
            memberId: fd.get('memberId'),
            note: fd.get('note').trim()
          });
          NEST.store.pushActivity(`Contribution added to ${goal.name}`, 'Savings Goals', fd.get('memberId'));
          NEST.store.saveData();
          ui.closeModal();
          ui.toast('Savings contribution recorded (not counted as an expense).', 'sage');
          NEST.refresh();
        });
      }
    });
  }

  NEST.pages.savings = function (container) {
    const ui = NEST.ui;
    if (!NEST.auth.can('viewSavings')) {
      container.innerHTML = ui.restrictedView('Savings Goals');
      return;
    }

    const goals = NEST.store.getVisibleSavingsGoals();
    const totalSaved = goals.reduce((s, g) => s + Number(g.startingAmount || 0) + g.contributions.reduce((cs, c) => cs + Number(c.amount), 0), 0);
    const totalTarget = goals.reduce((s, g) => s + Number(g.targetAmount || 0), 0);
    const overallPct = totalTarget > 0 ? (totalSaved / totalTarget) * 100 : 0;

    container.innerHTML = `
      <div class="stack-lg">
        <div class="page-header">
          <div>
            <h1>Savings Goals</h1>
            <p>Household & individual member goals. Contributions are <strong>excluded</strong> from ordinary expenses.</p>
          </div>
          <button class="btn btn-primary" id="btn-add-goal">${ui.icon('plus')} New Savings Goal</button>
        </div>

        <div class="grid-3">
          <div class="stat-card">
            <div class="stat-top"><span class="stat-label">Total Saved</span><span class="stat-icon sage">${ui.icon('savings')}</span></div>
            <div class="stat-value">${ui.money(totalSaved)}</div>
            <div class="stat-meta">${overallPct.toFixed(1)}% of combined target</div>
          </div>
          <div class="stat-card">
            <div class="stat-top"><span class="stat-label">Combined Target</span><span class="stat-icon">${ui.icon('budget')}</span></div>
            <div class="stat-value">${ui.money(totalTarget)}</div>
            <div class="stat-meta">Across ${goals.length} active goal${goals.length === 1 ? '' : 's'}</div>
          </div>
          <div class="stat-card">
            <div class="stat-top"><span class="stat-label">Remaining to Target</span><span class="stat-icon lavender">${ui.icon('calendar')}</span></div>
            <div class="stat-value">${ui.money(Math.max(0, totalTarget - totalSaved))}</div>
            <div class="stat-meta">Household & individual goals</div>
          </div>
        </div>

        <div class="grid-2">
          ${goals.length ? goals.map(g => {
            const added = g.contributions.reduce((cs, c) => cs + Number(c.amount), 0);
            const saved = Number(g.startingAmount || 0) + added;
            const rem = Math.max(0, Number(g.targetAmount) - saved);
            const pct = g.targetAmount > 0 ? Math.min(100, (saved / g.targetAmount) * 100) : 0;
            const owner = g.memberId ? NEST.store.getMemberById(g.memberId) : null;
            return `
              <div class="item-card">
                <div class="item-card-head">
                  <div class="row">
                    ${owner ? ui.renderAvatar(owner.avatar, owner.name, 'md') : `<span class="household-mark" style="width:42px;height:42px">${ui.icon('family')}</span>`}
                    <div>
                      <h4>${ui.esc(g.name)}</h4>
                      <div style="font-size:0.78rem;color:var(--text-tertiary)">${owner ? ui.esc(owner.name) + ' · Individual' : 'Household Goal'}${g.targetDate ? ' · Target ' + ui.formatDate(g.targetDate) : ''}</div>
                    </div>
                  </div>
                  <span class="badge badge-sage">${pct.toFixed(0)}%</span>
                </div>

                <div>
                  <div class="progress lg"><div class="progress-fill sage" style="width:${pct.toFixed(1)}%"></div></div>
                  <div class="row-between" style="font-size:0.8rem;margin-top:6px;color:var(--text-secondary)">
                    <span>Saved: <strong>${ui.money(saved)}</strong></span>
                    <span>Target: <strong>${ui.money(g.targetAmount)}</strong></span>
                    <span>Left: <strong>${ui.money(rem)}</strong></span>
                  </div>
                </div>

                ${g.notes ? `<p style="font-size:0.8rem;color:var(--text-secondary)">${ui.esc(g.notes)}</p>` : ''}

                <div style="border-top:1px solid #EEF2F4;padding-top:10px">
                  <div class="row-between" style="margin-bottom:8px">
                    <span style="font-size:0.74rem;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--text-tertiary)">Recent Contributions (${g.contributions.length})</span>
                    <button class="btn btn-secondary btn-sm" data-contrib-goal="${g.id}">${ui.icon('plus')} Contribute</button>
                  </div>
                  ${g.contributions.length ? g.contributions.slice(0, 3).map(c => {
                    const cm = NEST.store.getMemberById(c.memberId);
                    return `
                      <div class="row-between" style="padding:5px 0;font-size:0.81rem">
                        <span class="row" style="gap:7px">
                          ${ui.renderAvatar(cm?.avatar, cm?.name, 'xs')}
                          <span>${ui.esc(cm?.name || 'Member')} · <span style="color:var(--text-tertiary)">${ui.formatDate(c.date)}</span></span>
                        </span>
                        <strong style="color:var(--sage)">${ui.money(c.amount)}</strong>
                      </div>
                    `;
                  }).join('') : `<p style="font-size:0.79rem;color:var(--text-tertiary)">No contributions added yet.</p>`}
                </div>
              </div>
            `;
          }).join('') : `<div class="card"><div class="empty-state"><p style="margin:0">No savings goals created yet.</p></div></div>`}
        </div>
      </div>
    `;

    container.querySelector('#btn-add-goal').addEventListener('click', openAddGoalModal);
    container.querySelectorAll('[data-contrib-goal]').forEach(btn => {
      btn.addEventListener('click', () => {
        const g = goals.find(x => x.id === btn.dataset.contribGoal);
        if (g) openContributeModal(g);
      });
    });
  };
})();

