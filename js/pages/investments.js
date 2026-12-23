/* ============================================================================
   NEST Investment Tracking
   - Manual tracking only (no brokerage connections, not investment advice)
   - Separates Individual vs Joint holdings so nothing is EVER double-counted!
   - Does NOT display empty investment sections for members without investments
   - Historical value snapshots with trend updates
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};
  NEST.pages = NEST.pages || {};

  function openInvestmentModal(editInv = null) {
    const ui = NEST.ui;
    const members = NEST.store.getMembers();
    const isEdit = !!editInv;
    ui.openModal({
      title: isEdit ? 'Edit Investment' : 'Add Investment Holding',
      subtitle: 'Manual tracking only — NEST does not provide investment advice.',
      bodyHtml: `
        <form id="inv-form" class="form-grid">
          <div class="field span-2">
            <label>Investment name</label>
            <input name="name" class="input" placeholder="e.g. Nifty 50 Index Fund, Family FD" value="${ui.esc(editInv?.name || '')}" required />
          </div>
          <div class="field">
            <label>Investment type</label>
            <select name="type" class="select">
              ${ui.INVESTMENT_TYPES.map(t => `<option value="${t}" ${(editInv?.type || 'Mutual Funds') === t ? 'selected' : ''}>${t}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>Ownership</label>
            <select name="owner" class="select">
              <option value="joint" ${(editInv?.ownershipType || 'joint') === 'joint' ? 'selected' : ''}>Joint Household</option>
              ${members.map(m => `<option value="${m.id}" ${editInv?.ownershipType === 'individual' && editInv?.ownerId === m.id ? 'selected' : ''}>${ui.esc(m.name)} (Individual)</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>Amount invested (${ui.getCurrency().symbol})</label>
            <input name="investedAmount" type="number" min="1" step="0.01" class="input" value="${editInv?.investedAmount || ''}" required />
          </div>
          <div class="field">
            <label>Current recorded value (${ui.getCurrency().symbol})</label>
            <input name="currentValue" type="number" min="0" step="0.01" class="input" value="${editInv?.currentValue || ''}" required />
          </div>
          <div class="field span-2">
            <label>Investment date</label>
            <input name="date" type="date" class="input" value="${editInv?.date || '2026-12-01'}" required />
          </div>
          <div class="field span-2">
            <label>Notes (optional)</label>
            <textarea name="notes" class="textarea">${ui.esc(editInv?.notes || '')}</textarea>
          </div>
          <div class="field span-2">
            <label class="check-row">
              <input type="checkbox" name="isPrivate" ${editInv?.isPrivate ? 'checked' : ''} />
              <span>Keep private (visible only to you and Household Admin)</span>
            </label>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="inv-form" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Save Investment'}</button>
      `,
      onMount: (el) => {
        el.querySelector('#inv-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const owner = fd.get('owner');
          const curVal = Number(fd.get('currentValue'));
          const payload = {
            name: fd.get('name').trim(),
            type: fd.get('type'),
            ownershipType: owner === 'joint' ? 'joint' : 'individual',
            ownerId: owner === 'joint' ? null : owner,
            investedAmount: Number(fd.get('investedAmount')),
            currentValue: curVal,
            date: fd.get('date'),
            notes: fd.get('notes').trim(),
            isPrivate: fd.get('isPrivate') === 'on'
          };
          const d = NEST.store.loadData();
          if (isEdit) {
            Object.assign(editInv, payload);
            editInv.valueHistory = editInv.valueHistory || [];
            editInv.valueHistory.push({ date: '2026-12-23', value: curVal });
            ui.toast('Investment updated.', 'sage');
          } else {
            d.investments.unshift({
              id: ui.uid('inv'),
              ...payload,
              valueHistory: [{ date: payload.date, value: payload.investedAmount }, { date: '2026-12-23', value: curVal }]
            });
            NEST.store.pushActivity(`Investment added (${payload.type})`, 'Investments', payload.ownerId);
            ui.toast('Investment holding added.', 'sage');
          }
          NEST.store.saveData();
          ui.closeModal();
          NEST.refresh();
        });
      }
    });
  }

  function openUpdateValueModal(inv) {
    const ui = NEST.ui;
    ui.openModal({
      title: 'Record Updated Value',
      subtitle: inv.name,
      size: 'sm',
      bodyHtml: `
        <form id="val-form" class="stack-sm">
          <div class="field">
            <label>Valuation date</label>
            <input name="date" type="date" class="input" value="2026-12-23" required />
          </div>
          <div class="field">
            <label>Current recorded value (${ui.getCurrency().symbol})</label>
            <input name="value" type="number" min="0" step="0.01" class="input" value="${inv.currentValue}" required />
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="val-form" class="btn btn-primary">Record Value</button>
      `,
      onMount: (el) => {
        el.querySelector('#val-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const v = Number(fd.get('value'));
          inv.currentValue = v;
          inv.valueHistory = inv.valueHistory || [];
          inv.valueHistory.push({ date: fd.get('date'), value: v });
          NEST.store.saveData();
          ui.closeModal();
          ui.toast('Recorded valuation updated.', 'sage');
          NEST.refresh();
        });
      }
    });
  }

  NEST.pages.investments = function (container) {
    const ui = NEST.ui;
    if (!NEST.auth.can('viewInvestments')) {
      container.innerHTML = ui.restrictedView('Investments', 'Investment records are private-by-default and restricted to authorised members.');
      return;
    }

    const holdings = NEST.store.getVisibleInvestments();
    // Unique combined totals (NEVER double-counting individual holdings inside joint!)
    const totalInvested = holdings.reduce((s, h) => s + Number(h.investedAmount), 0);
    const totalCurrent = holdings.reduce((s, h) => s + Number(h.currentValue), 0);
    const totalChange = totalCurrent - totalInvested;
    const changePct = totalInvested > 0 ? (totalChange / totalInvested) * 100 : 0;

    const jointHoldings = holdings.filter(h => h.ownershipType === 'joint');
    const byOwner = {};
    holdings.filter(h => h.ownershipType === 'individual' && h.ownerId).forEach(h => {
      byOwner[h.ownerId] = byOwner[h.ownerId] || [];
      byOwner[h.ownerId].push(h);
    });

    const byType = {};
    holdings.forEach(h => { byType[h.type] = (byType[h.type] || 0) + Number(h.currentValue); });
    const donutItems = Object.entries(byType).sort((a, b) => b[1] - a[1]).map(([label, value]) => ({
      label, value, color: ui.INVESTMENT_COLORS[label] || '#8299A8'
    }));

    // Build combined historical series by YYYY-MM
    const monthSet = new Set();
    holdings.forEach(h => (h.valueHistory || []).forEach(pt => monthSet.add(pt.date.slice(0, 7))));
    const sortedMonths = Array.from(monthSet).sort().slice(-8);
    const historyTotals = sortedMonths.map(ym => {
      return holdings.reduce((sum, h) => {
        const pts = (h.valueHistory || []).filter(p => p.date.slice(0, 7) <= ym).sort((a, b) => b.date.localeCompare(a.date));
        return sum + (pts[0] ? Number(pts[0].value) : Number(h.investedAmount));
      }, 0);
    });

    const renderHoldingsTable = (rows) => `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr><th>Holding</th><th>Type</th><th>Invested</th><th>Current Value</th><th class="num">Change</th><th class="num">Actions</th></tr>
          </thead>
          <tbody>
            ${rows.map(h => {
              const diff = h.currentValue - h.investedAmount;
              const pct = h.investedAmount > 0 ? (diff / h.investedAmount) * 100 : 0;
              return `
                <tr>
                  <td>
                    <div style="font-weight:600">${ui.esc(h.name)} ${h.isPrivate ? `<span class="badge">${ui.icon('lock')} Private</span>` : ''}</div>
                    <div style="font-size:0.74rem;color:var(--text-tertiary)">Since ${ui.formatDate(h.date)}${h.notes ? ' · ' + ui.esc(h.notes) : ''}</div>
                  </td>
                  <td><span class="badge">${ui.esc(h.type)}</span></td>
                  <td style="font-variant-numeric:tabular-nums">${ui.money(h.investedAmount)}</td>
                  <td style="font-weight:650;font-variant-numeric:tabular-nums">${ui.money(h.currentValue)}</td>
                  <td class="num" style="color:${diff >= 0 ? 'var(--sage)' : 'var(--rose)'};font-weight:620">
                    ${ui.money(diff, { showPlus: true })} <span style="font-size:0.74rem">(${pct >= 0 ? '+' : ''}${pct.toFixed(1)}%)</span>
                  </td>
                  <td class="num">
                    <div class="row" style="justify-content:flex-end;gap:4px">
                      <button class="btn btn-secondary btn-sm" data-val-inv="${h.id}">Update Value</button>
                      <button class="btn-icon-sm" data-edit-inv="${h.id}" title="Edit">${ui.icon('edit')}</button>
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;

    container.innerHTML = `
      <div class="stack-lg">
        <div class="page-header">
          <div>
            <h1>Investment Tracking</h1>
            <p>Manual tracking for household & individual portfolios. Individual holdings are never double-counted in totals.</p>
          </div>
          <button class="btn btn-primary" id="btn-add-inv">${ui.icon('plus')} Add Investment</button>
        </div>

        <div class="grid-3">
          <div class="stat-card">
            <div class="stat-top"><span class="stat-label">Total Invested (Unique)</span><span class="stat-icon">${ui.icon('invest')}</span></div>
            <div class="stat-value">${ui.money(totalInvested)}</div>
            <div class="stat-meta">${holdings.length} visible holdings</div>
          </div>
          <div class="stat-card">
            <div class="stat-top"><span class="stat-label">Current Recorded Value</span><span class="stat-icon sage">${ui.icon('check')}</span></div>
            <div class="stat-value">${ui.money(totalCurrent)}</div>
            <div class="stat-meta">Joint + Individual (no double count)</div>
          </div>
          <div class="stat-card">
            <div class="stat-top"><span class="stat-label">Overall Change</span><span class="stat-icon ${totalChange >= 0 ? 'sage' : 'rose'}">${ui.icon('overview')}</span></div>
            <div class="stat-value" style="color:${totalChange >= 0 ? 'var(--sage)' : 'var(--rose)'}">${ui.money(totalChange, { showPlus: true })}</div>
            <div class="stat-meta">${changePct >= 0 ? '+' : ''}${changePct.toFixed(1)}% vs invested</div>
          </div>
        </div>

        <div class="grid-2">
          <div class="card">
            <div class="card-header"><div class="card-title">Category Breakdown</div></div>
            <div id="inv-donut"></div>
          </div>
          <div class="card">
            <div class="card-header"><div class="card-title">Historical Recorded Value</div></div>
            <div id="inv-trend"></div>
          </div>
        </div>

        ${jointHoldings.length ? `
          <div class="card">
            <div class="card-header">
              <div class="row">
                <span class="household-mark" style="width:36px;height:36px">${ui.icon('family')}</span>
                <div>
                  <div class="card-title">Joint Household Portfolio</div>
                  <div class="card-subtitle">${jointHoldings.length} shared holdings</div>
                </div>
              </div>
              <strong style="font-size:1.05rem">${ui.money(jointHoldings.reduce((s, h) => s + h.currentValue, 0))}</strong>
            </div>
            ${renderHoldingsTable(jointHoldings)}
          </div>
        ` : ''}

        ${Object.entries(byOwner).map(([memberId, rows]) => {
          const m = NEST.store.getMemberById(memberId);
          if (!m || !rows.length) return '';
          return `
            <div class="card">
              <div class="card-header">
                <div class="row">
                  ${ui.renderAvatar(m.avatar, m.name, 'md')}
                  <div>
                    <div class="card-title">${ui.esc(m.name)}'s Individual Portfolio</div>
                    <div class="card-subtitle">${rows.length} holding${rows.length === 1 ? '' : 's'}</div>
                  </div>
                </div>
                <strong style="font-size:1.05rem">${ui.money(rows.reduce((s, h) => s + h.currentValue, 0))}</strong>
              </div>
              ${renderHoldingsTable(rows)}
            </div>
          `;
        }).join('')}

        <div class="callout info" style="font-size:0.8rem">
          ${ui.icon('info')}
          <span><strong>Tracking Only:</strong> NEST records manually entered values for household organisation. It does not provide investment advice, live market feeds, or brokerage connections. Members without investments are intentionally omitted above.</span>
        </div>
      </div>
    `;

    NEST.charts.renderDonut(container.querySelector('#inv-donut'), { items: donutItems, centerLabel: 'Portfolio' });
    NEST.charts.renderLineArea(container.querySelector('#inv-trend'), {
      labels: sortedMonths.map(ui.formatMonthShort),
      values: historyTotals,
      color: '#526D7D',
      seriesName: 'Recorded Value'
    });

    container.querySelector('#btn-add-inv').addEventListener('click', () => openInvestmentModal());
    container.querySelectorAll('[data-edit-inv]').forEach(btn => {
      btn.addEventListener('click', () => {
        const h = holdings.find(x => x.id === btn.dataset.editInv);
        if (h) openInvestmentModal(h);
      });
    });
    container.querySelectorAll('[data-val-inv]').forEach(btn => {
      btn.addEventListener('click', () => {
        const h = holdings.find(x => x.id === btn.dataset.valInv);
        if (h) openUpdateValueModal(h);
      });
    });
  };
})();

