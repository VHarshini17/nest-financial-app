/* ============================================================================
   NEST Family Members & Profiles
   Uses the EXACT extracted illustrated portraits from the approved reference!
   Members do NOT automatically require login access (tracking-only allowed).
   Shows relevant member-wise financial info only when actual records exist.
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};
  NEST.pages = NEST.pages || {};

  function openMemberModal(editMember = null) {
    const ui = NEST.ui;
    const isEdit = !!editMember;
    const selectedAvatar = editMember?.avatar || 'avatar-f1';

    ui.openModal({
      title: isEdit ? `Edit Profile — ${editMember.name}` : 'Add Family Member',
      subtitle: 'Members can be added purely for financial tracking without a login account.',
      size: 'lg',
      bodyHtml: `
        <form id="member-form" class="form-grid">
          <div class="field">
            <label>Name</label>
            <input name="name" class="input" placeholder="e.g. Priya" value="${ui.esc(editMember?.name || '')}" required />
          </div>
          <div class="field">
            <label>Relationship</label>
            <select name="relationship" class="select">
              ${ui.RELATIONSHIPS.map(r => `<option value="${r}" ${(editMember?.relationship || 'Other') === r ? 'selected' : ''}>${r}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label>Relation detail (optional)</label>
            <input name="relationDetail" class="input" placeholder="e.g. Wife, Son, Grandfather" value="${ui.esc(editMember?.relationDetail || '')}" />
          </div>
          <div class="field">
            <label>Gender (optional)</label>
            <select name="gender" class="select">
              <option value="">Prefer not to specify</option>
              <option value="Female" ${editMember?.gender === 'Female' ? 'selected' : ''}>Female</option>
              <option value="Male" ${editMember?.gender === 'Male' ? 'selected' : ''}>Male</option>
              <option value="Other" ${editMember?.gender === 'Other' ? 'selected' : ''}>Other</option>
            </select>
          </div>
          <div class="field">
            <label>Profile colour (optional)</label>
            <input name="color" type="color" class="input" style="padding:4px;height:40px" value="${editMember?.color || '#526D7D'}" />
          </div>
          <div class="field">
            <label>Full name (optional)</label>
            <input name="fullName" class="input" placeholder="e.g. Priya Sharma" value="${ui.esc(editMember?.fullName || '')}" />
          </div>
          <div class="field span-2">
            <label>Choose an avatar</label>
            ${ui.avatarPickerHtml(selectedAvatar, 'avatar')}
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="member-form" class="btn btn-primary">${isEdit ? 'Save Profile' : 'Add Member'}</button>
      `,
      onMount: (el) => {
        ui.bindAvatarPicker(el, 'avatar');
        el.querySelector('#member-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const d = NEST.store.loadData();
          if (isEdit) {
            editMember.name = fd.get('name').trim();
            editMember.fullName = fd.get('fullName').trim() || editMember.name;
            editMember.relationship = fd.get('relationship');
            editMember.relationDetail = fd.get('relationDetail').trim() || editMember.relationship;
            editMember.gender = fd.get('gender');
            editMember.color = fd.get('color');
            editMember.avatar = fd.get('avatar');
            NEST.store.pushActivity(`Family profile updated (${editMember.name})`, 'Household', editMember.id);
            ui.toast('Family member profile updated.', 'sage');
          } else {
            const newM = {
              id: ui.uid('mem'),
              name: fd.get('name').trim(),
              fullName: fd.get('fullName').trim() || fd.get('name').trim(),
              relationship: fd.get('relationship'),
              relationDetail: fd.get('relationDetail').trim() || fd.get('relationship'),
              gender: fd.get('gender'),
              avatar: fd.get('avatar'),
              color: fd.get('color'),
              hasLogin: false,
              loginStatus: 'none',
              isAdmin: false,
              email: '',
              permissions: NEST.auth.allPermissions(false)
            };
            d.members.push(newM);
            NEST.store.pushActivity(`${newM.name} added to household`, 'Family Members', newM.id);
            ui.toast(`${newM.name} added (tracking only — no login required).`, 'sage');
          }
          NEST.store.saveData();
          ui.closeModal();
          NEST.refresh();
        });
      }
    });
  }

  function openMemberSummaryModal(member) {
    const ui = NEST.ui;
    const month = NEST.state.selectedMonth;
    const inc = NEST.auth.can('viewIncome') ? NEST.store.getVisibleIncome({ month, memberId: member.id }).filter(i => i.status === 'received' || i.status === 'late') : [];
    const exp = NEST.auth.can('viewExpenses') ? NEST.store.getVisibleExpenses({ month, memberId: member.id }) : [];
    const inv = NEST.auth.can('viewInvestments') ? NEST.store.getVisibleInvestments().filter(h => h.ownershipType === 'individual' && h.ownerId === member.id) : [];

    const incTot = inc.reduce((s, i) => s + Number(i.amount), 0);
    const expTot = exp.reduce((s, e) => s + Number(e.amount), 0);
    const invTot = inv.reduce((s, h) => s + Number(h.currentValue), 0);

    ui.openModal({
      title: `${member.fullName || member.name}`,
      subtitle: `${member.relationDetail || member.relationship} · ${member.hasLogin ? 'Login account active' : 'Tracking-only profile (no login)'}`,
      bodyHtml: `
        <div style="text-align:center;margin-bottom:18px">
          ${ui.renderAvatar(member.avatar, member.name, 'xl')}
          <div class="row" style="justify-content:center;gap:8px;margin-top:12px">
            <span class="badge ${ui.relationshipBadgeClass(member.relationship)}">${ui.esc(member.relationship)}</span>
            ${member.isAdmin ? `<span class="badge badge-dark">Household Admin</span>` : ''}
            <span class="badge">${member.hasLogin ? 'Has Login' : 'No Login Account'}</span>
          </div>
        </div>

        <div class="stack-sm">
          ${inc.length ? `
            <div class="tx-highlight-row income">
              <div class="stat-icon sage">${ui.icon('income')}</div>
              <div style="flex:1">
                <div style="font-size:0.78rem;color:var(--text-tertiary)">Received Income (${ui.formatMonthShort(month)})</div>
                <div style="font-weight:700;font-size:1.05rem">${ui.money(incTot)}</div>
              </div>
              <span class="badge badge-sage">${inc.length} record${inc.length === 1 ? '' : 's'}</span>
            </div>
          ` : ''}
          ${exp.length ? `
            <div class="tx-highlight-row expense">
              <div class="stat-icon">${ui.icon('expense')}</div>
              <div style="flex:1">
                <div style="font-size:0.78rem;color:var(--text-tertiary)">Expenses Paid (${ui.formatMonthShort(month)})</div>
                <div style="font-weight:700;font-size:1.05rem">${ui.money(expTot)}</div>
              </div>
              <span class="badge">${exp.length} transaction${exp.length === 1 ? '' : 's'}</span>
            </div>
          ` : ''}
          ${inv.length ? `
            <div class="tx-highlight-row">
              <div class="stat-icon lavender">${ui.icon('invest')}</div>
              <div style="flex:1">
                <div style="font-size:0.78rem;color:var(--text-tertiary)">Individual Investments</div>
                <div style="font-weight:700;font-size:1.05rem">${ui.money(invTot)}</div>
              </div>
              <span class="badge badge-lavender">${inv.length} holding${inv.length === 1 ? '' : 's'}</span>
            </div>
          ` : ''}
          ${(!inc.length && !exp.length && !inv.length) ? `
            <div class="callout info">
              ${ui.icon('info')}
              <span>No authorised financial records exist for ${ui.esc(member.name)} in ${ui.formatMonth(month)}. Empty income and investment panels are intentionally hidden.</span>
            </div>
          ` : ''}
        </div>
      `,
      footerHtml: `<button class="btn btn-secondary" data-close-modal>Close</button>`
    });
  }

  NEST.pages.family = function (container) {
    const ui = NEST.ui;
    const members = NEST.store.getMembers();
    const myId = NEST.auth.getCurrentMemberId();
    const isAdmin = NEST.auth.isAdmin();

    container.innerHTML = `
      <div class="stack-lg">
        <div class="page-header">
          <div>
            <h1>Family Members (${members.length})</h1>
            <p>Add the people in your household so you can track finances together.</p>
          </div>
          ${isAdmin ? `<button class="btn btn-primary" id="btn-add-member">${ui.icon('plus')} Add Member</button>` : ''}
        </div>

        <div class="family-grid">
          ${members.map(m => `
            <div class="member-card">
              <div class="member-avatar-wrap">
                ${ui.renderAvatar(m.avatar, m.name, 'xl')}
                ${m.id === myId ? `<span class="member-you-pill">You</span>` : ''}
              </div>
              <div class="member-name">${ui.esc(m.name)}</div>
              <div class="member-role-sub">${ui.esc(m.relationDetail || m.relationship)}</div>
              <div class="row-wrap" style="justify-content:center;gap:5px">
                <span class="badge ${ui.relationshipBadgeClass(m.relationship)}">${ui.esc(m.relationship)}</span>
                <span class="badge">${m.hasLogin ? (m.isAdmin ? 'Admin' : 'Login active') : 'Tracking only'}</span>
              </div>
              <div class="member-card-actions">
                <button class="btn btn-secondary btn-sm" data-view-member="${m.id}">Summary</button>
                ${(isAdmin || m.id === myId) ? `<button class="btn-icon-sm" data-edit-member="${m.id}" title="Edit profile / avatar">${ui.icon('edit')}</button>` : ''}
                ${(isAdmin && !m.isAdmin) ? `<button class="btn-icon-sm danger" data-del-member="${m.id}" title="Remove member">${ui.icon('trash')}</button>` : ''}
              </div>
            </div>
          `).join('')}
        </div>

        <div class="card">
          <div class="row" style="gap:18px;flex-wrap:wrap">
            <span class="stat-icon" style="width:52px;height:52px;border-radius:16px;background:var(--blue-deep);color:#fff">${ui.icon('shield')}</span>
            <div style="flex:1;min-width:240px">
              <h4 style="margin-bottom:6px">Why add your family?</h4>
              <div style="font-size:0.85rem;color:var(--text-secondary);line-height:1.7">
                <div>• Assign income and expenses to the right family members using their illustrated portraits</div>
                <div>• Separate financial ownership from login access — children or elders don't need accounts</div>
                <div>• Keep private records protected via granular Access & Permissions</div>
              </div>
            </div>
            <img src="assets/brand/family-banner.jpg" alt="NEST family group illustration" style="height:80px;border-radius:12px" />
          </div>
        </div>
      </div>
    `;

    const addBtn = container.querySelector('#btn-add-member');
    if (addBtn) addBtn.addEventListener('click', () => openMemberModal());

    container.querySelectorAll('[data-view-member]').forEach(btn => {
      btn.addEventListener('click', () => {
        const m = NEST.store.getMemberById(btn.dataset.viewMember);
        if (m) openMemberSummaryModal(m);
      });
    });

    container.querySelectorAll('[data-edit-member]').forEach(btn => {
      btn.addEventListener('click', () => {
        const m = NEST.store.getMemberById(btn.dataset.editMember);
        if (m) openMemberModal(m);
      });
    });

    container.querySelectorAll('[data-del-member]').forEach(btn => {
      btn.addEventListener('click', () => {
        const m = NEST.store.getMemberById(btn.dataset.delMember);
        if (!m) return;
        ui.confirmDialog({
          title: `Remove ${m.name}?`,
          message: `This removes <strong>${ui.esc(m.name)}</strong> from the household member list. Existing historical transactions remain safely preserved.`,
          confirmLabel: 'Remove Member',
          tone: 'danger',
          onConfirm: () => {
            const d = NEST.store.loadData();
            d.members = d.members.filter(x => x.id !== m.id);
            NEST.store.saveData();
            ui.toast(`${m.name} removed from household.`, 'default');
            NEST.refresh();
          }
        });
      });
    });
  };
})();

