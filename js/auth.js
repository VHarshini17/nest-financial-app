/* ============================================================================
   NEST Authentication, Persistent Sessions & Granular Permissions
   ----------------------------------------------------------------------------
   - Real accounts use Supabase Auth (server-side bcrypt hashing, persistent
     JWT + refresh tokens) and PostgreSQL RLS tables (households,
     household_members, household_state, audit_logs).
   - Never stores user passwords or credentials in localStorage/sessionStorage.
   - Sample demo accounts remain available purely for offline demonstration.
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};

  const DEMO_SESSION_KEY = 'nest_demo_session_v1';
  const AUDIT_KEY = 'nest_audit_v1';

  const PERMISSION_KEYS = [
    { key: 'viewIncome', label: 'View Income', group: 'Income' },
    { key: 'addIncome', label: 'Add Income', group: 'Income' },
    { key: 'editIncome', label: 'Edit Income', group: 'Income' },
    { key: 'viewExpenses', label: 'View Expenses', group: 'Expenses' },
    { key: 'addExpenses', label: 'Add Expenses', group: 'Expenses' },
    { key: 'editExpenses', label: 'Edit Expenses', group: 'Expenses' },
    { key: 'viewLoans', label: 'View Loans', group: 'Loans' },
    { key: 'manageRecurring', label: 'Manage Recurring Payments', group: 'Recurring' },
    { key: 'viewSavings', label: 'View Savings Goals', group: 'Savings' },
    { key: 'viewReports', label: 'View Financial Overview & Reports', group: 'Reports' }
  ];

  function allPermissions(val = true) {
    const obj = {};
    PERMISSION_KEYS.forEach(p => { obj[p.key] = val; });
    return obj;
  }

  let activeSession = null;
  let recoveryMode = false;
  let lastEmailSentAt = 0;
  const EMAIL_COOLDOWN_MS = 60000;

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test((email || '').trim());
  }

  function getEmailCooldownSeconds() {
    const rem = Math.ceil((EMAIL_COOLDOWN_MS - (Date.now() - lastEmailSentAt)) / 1000);
    return rem > 0 ? rem : 0;
  }

  function formatAuthError(error) {
    if (!error) return 'An unexpected authentication error occurred.';
    const code = (error.code || '').toLowerCase();
    const msg = (error.message || '').toLowerCase();
    const status = error.status;

    if (code === 'over_email_send_rate_limit' || (status === 429 && msg.includes('email')) || msg.includes('email rate limit')) {
      return 'Email sending limit reached (Supabase default allows 2 emails/hour). Please wait before trying again, or enable Custom SMTP in your Supabase Auth settings.';
    }
    if (code === 'over_request_rate_limit' || status === 429) {
      return 'Too many requests in a short time. Please wait a minute and try again.';
    }
    if (code === 'email_address_invalid' || code === 'validation_failed' || msg.includes('invalid format') || msg.includes('unable to validate email')) {
      return 'Please enter a valid email address with a real domain (e.g. name@example.com).';
    }
    if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) {
      return 'Please confirm your email address using the verification link sent to your inbox before logging in.';
    }
    if (code === 'user_already_exists' || msg.includes('already registered') || msg.includes('already exists')) {
      return 'An account with this email is already registered. Please log in instead.';
    }
    if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) {
      return 'Incorrect email or password. Please check your credentials and try again.';
    }
    return error.message || 'Authentication failed. Please try again.';
  }

  const DEMO_ACCOUNTS = [
    {
      id: 'acc_arjun',
      householdId: 'hh_sharma_demo',
      memberId: 'mem_arjun',
      name: 'Arjun Sharma',
      email: 'arjun@nest-demo.local',
      isAdmin: true,
      isDemo: true
    },
    {
      id: 'acc_meera',
      householdId: 'hh_sharma_demo',
      memberId: 'mem_meera',
      name: 'Meera Sharma',
      email: 'meera@nest-demo.local',
      isAdmin: false,
      isDemo: true
    },
    {
      id: 'acc_vihaan',
      householdId: 'hh_sharma_demo',
      memberId: 'mem_vihaan',
      name: 'Vihaan Sharma',
      email: 'vihaan@nest-demo.local',
      isAdmin: false,
      isDemo: true
    }
  ];

  function getRedirectUrl() {
    if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
      return window.location.origin + window.location.pathname;
    }
    return undefined;
  }

  function logAudit(householdId, actorName, action, target = '') {
    try {
      const all = JSON.parse(localStorage.getItem(AUDIT_KEY) || '[]');
      all.unshift({
        id: NEST.ui.uid('aud'),
        householdId,
        actor: actorName,
        action,
        target,
        at: new Date().toISOString()
      });
      localStorage.setItem(AUDIT_KEY, JSON.stringify(all.slice(0, 120)));
    } catch (_) {}

    if (NEST.sb && activeSession && !activeSession.isDemo && householdId === activeSession.householdId) {
      NEST.sb.from('audit_logs').insert({
        household_id: householdId,
        actor_name: actorName,
        action,
        target: target || ''
      }).then(() => {}, () => {});
    }
  }

  function getAuditLogs(householdId) {
    try {
      const all = JSON.parse(localStorage.getItem(AUDIT_KEY) || '[]');
      return all.filter(a => a.householdId === householdId);
    } catch (_) {
      return [];
    }
  }

  async function ensureMemberProvisioned(user, overrideMeta = null) {
    if (!NEST.sb || !user) return null;

    // 1. Check if this auth user already belongs to a household
    const { data: existing, error: selErr } = await NEST.sb
      .from('household_members')
      .select('id, household_id, name, email, is_admin, avatar, relationship')
      .eq('user_id', user.id)
      .limit(1);

    if (selErr) {
      throw new Error(
        selErr.message && selErr.message.includes('relation')
          ? 'Database tables are not set up yet. Please run docs/supabase_setup.sql in your Supabase SQL Editor.'
          : selErr.message
      );
    }

    if (existing && existing.length > 0) {
      return existing[0];
    }

    // 2. Provision new household + admin member + initial household_state on first login/signup
    const meta = overrideMeta || user.user_metadata || {};
    const name = (meta.name || user.email.split('@')[0] || 'Member').trim();
    const householdName = (meta.household_name || `${name.split(' ')[0]}'s Household`).trim();
    const avatar = meta.avatar || 'arjun';

    const { data: hh, error: hhErr } = await NEST.sb
      .from('households')
      .insert({
        name: householdName,
        currency: 'INR',
        created_by: user.id
      })
      .select('id, name, currency')
      .single();

    if (hhErr) throw new Error(hhErr.message);

    const { data: member, error: memErr } = await NEST.sb
      .from('household_members')
      .insert({
        household_id: hh.id,
        user_id: user.id,
        email: (user.email || '').toLowerCase(),
        name,
        relationship: 'Self',
        avatar,
        is_admin: true,
        permissions: allPermissions(true)
      })
      .select('id, household_id, name, email, is_admin, avatar, relationship')
      .single();

    if (memErr) throw new Error(memErr.message);

    const initialData = NEST.store.buildBlankHouseholdData(hh.id, householdName, {
      id: member.id,
      name,
      relationship: 'Self',
      relationDetail: 'Account owner',
      gender: '',
      avatar,
      color: '#526D7D',
      hasLogin: true,
      loginStatus: 'active',
      isAdmin: true,
      email: (user.email || '').toLowerCase(),
      permissions: allPermissions(true)
    });

    const { error: stErr } = await NEST.sb
      .from('household_state')
      .upsert({
        household_id: hh.id,
        data: initialData,
        updated_at: new Date().toISOString()
      });

    if (stErr) throw new Error(stErr.message);

    return member;
  }

  function buildSessionFromMember(user, member) {
    return {
      accountId: user.id,
      userId: user.id,
      householdId: member.household_id,
      memberId: member.id,
      name: member.name,
      email: user.email,
      isAdmin: !!member.is_admin,
      isDemo: false,
      loginAt: new Date().toISOString()
    };
  }

  async function restoreSession() {
    // 1. Check Supabase persistent session first
    if (NEST.sb) {
      try {
        const { data, error } = await NEST.sb.auth.getSession();
        if (!error && data && data.session && data.session.user) {
          const user = data.session.user;
          const member = await ensureMemberProvisioned(user);
          activeSession = buildSessionFromMember(user, member);
          localStorage.removeItem(DEMO_SESSION_KEY);
          await NEST.store.loadFromCloud(activeSession.householdId);
          return activeSession;
        }
      } catch (err) {
        console.warn('Session restore warning:', err.message || err);
      }
    }

    // 2. Fallback to offline sample demo session (only if user clicked a Demo pill)
    try {
      const raw = localStorage.getItem(DEMO_SESSION_KEY);
      if (raw) {
        activeSession = JSON.parse(raw);
        NEST.store.loadData();
        return activeSession;
      }
    } catch (_) {}

    activeSession = null;
    return null;
  }

  function getSession() {
    return activeSession;
  }

  function getCurrentAccount() {
    return activeSession;
  }

  async function login(email, password) {
    if (!NEST.sb) {
      return { ok: false, error: 'Authentication service is unavailable. Please check your internet connection.' };
    }
    const norm = (email || '').trim().toLowerCase();
    if (!norm || !password) {
      return { ok: false, error: 'Please enter both your email address and password.' };
    }

    const { data, error } = await NEST.sb.auth.signInWithPassword({
      email: norm,
      password
    });

    if (error) {
      return { ok: false, error: formatAuthError(error) };
    }

    try {
      const member = await ensureMemberProvisioned(data.user);
      activeSession = buildSessionFromMember(data.user, member);
      localStorage.removeItem(DEMO_SESSION_KEY);
      await NEST.store.loadFromCloud(activeSession.householdId);
      logAudit(activeSession.householdId, activeSession.name, 'Signed in', activeSession.email);
      return { ok: true, session: activeSession, account: activeSession };
    } catch (provErr) {
      return { ok: false, error: provErr.message || 'Account signed in, but failed to load household.' };
    }
  }

  async function registerHousehold({ name, email, password, householdName, avatar = 'arjun' }) {
    if (!NEST.sb) {
      return { ok: false, error: 'Authentication service is unavailable. Please check your internet connection.' };
    }
    const norm = (email || '').trim().toLowerCase();
    const cleanName = (name || '').trim();
    const cleanHH = (householdName || `${cleanName.split(' ')[0]}'s Household`).trim();

    if (!cleanName || !norm || !password || password.length < 6) {
      return { ok: false, error: 'Please complete all fields (password minimum 6 characters).' };
    }
    if (!isValidEmail(norm)) {
      return { ok: false, error: 'Please enter a valid email address (e.g. name@example.com).' };
    }
    const cd = getEmailCooldownSeconds();
    if (cd > 0) {
      return { ok: false, error: `Please wait ${cd}s before requesting another verification email.` };
    }

    const { data, error } = await NEST.sb.auth.signUp({
      email: norm,
      password,
      options: {
        emailRedirectTo: getRedirectUrl(),
        data: {
          name: cleanName,
          household_name: cleanHH,
          avatar
        }
      }
    });

    if (error) {
      return { ok: false, error: formatAuthError(error) };
    }

    // Supabase returns identities: [] when email already exists and confirmation is enabled
    if (data && data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return { ok: false, error: 'An account with this email is already registered. Please log in or reset your password.' };
    }

    // If email confirmation is required, session will be null until confirmed
    if (!data.session) {
      lastEmailSentAt = Date.now();
      return {
        ok: true,
        requiresConfirmation: true,
        email: norm,
        message: `Account created for ${norm}! Please check your email inbox and click the verification link before logging in.`
      };
    }

    try {
      const member = await ensureMemberProvisioned(data.user, {
        name: cleanName,
        household_name: cleanHH,
        avatar
      });
      activeSession = buildSessionFromMember(data.user, member);
      localStorage.removeItem(DEMO_SESSION_KEY);
      await NEST.store.loadFromCloud(activeSession.householdId);
      logAudit(activeSession.householdId, cleanName, 'Created new household (Administrator)', cleanHH);
      return { ok: true, session: activeSession, account: activeSession };
    } catch (provErr) {
      return { ok: false, error: provErr.message || 'Account created, but household setup failed.' };
    }
  }

  async function resendConfirmation(email) {
    if (!NEST.sb) return { ok: false, error: 'Authentication service unavailable.' };
    const norm = (email || '').trim().toLowerCase();
    if (!isValidEmail(norm)) return { ok: false, error: 'Please enter a valid email address.' };
    const cd = getEmailCooldownSeconds();
    if (cd > 0) return { ok: false, error: `Please wait ${cd}s before resending.` };

    const { error } = await NEST.sb.auth.resend({
      type: 'signup',
      email: norm,
      options: { emailRedirectTo: getRedirectUrl() }
    });
    if (error) return { ok: false, error: formatAuthError(error) };
    lastEmailSentAt = Date.now();
    return { ok: true };
  }

  async function requestPasswordReset(email) {
    if (!NEST.sb) return { ok: false, error: 'Authentication service unavailable.' };
    const norm = (email || '').trim().toLowerCase();
    if (!isValidEmail(norm)) return { ok: false, error: 'Please enter a valid email address.' };
    const cd = getEmailCooldownSeconds();
    if (cd > 0) return { ok: false, error: `Please wait ${cd}s before requesting another reset email.` };
    const { error } = await NEST.sb.auth.resetPasswordForEmail(norm, {
      redirectTo: getRedirectUrl()
    });
    if (error) return { ok: false, error: formatAuthError(error) };
    lastEmailSentAt = Date.now();
    return { ok: true };
  }

  async function completePasswordReset(newPassword) {
    if (!NEST.sb) return { ok: false, error: 'Authentication service unavailable.' };
    if (!newPassword || newPassword.length < 6) {
      return { ok: false, error: 'New password must be at least 6 characters.' };
    }
    const { error } = await NEST.sb.auth.updateUser({ password: newPassword });
    if (error) return { ok: false, error: error.message };
    recoveryMode = false;
    return { ok: true };
  }

  async function updatePassword(_accountId, _currentPw, newPw) {
    if (activeSession && activeSession.isDemo) {
      return { ok: false, error: 'Password changes are disabled for the sample demo account.' };
    }
    return completePasswordReset(newPw);
  }

  async function quickDemoLogin(accountId) {
    const acc = DEMO_ACCOUNTS.find(a => a.id === accountId);
    if (!acc) return { ok: false, error: 'Demo account unavailable.' };
    if (NEST.sb) {
      try { await NEST.sb.auth.signOut(); } catch (_) {}
    }
    activeSession = {
      accountId: acc.id,
      householdId: acc.householdId,
      memberId: acc.memberId,
      name: acc.name,
      email: acc.email,
      isAdmin: acc.isAdmin,
      isDemo: true,
      loginAt: new Date().toISOString()
    };
    localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(activeSession));
    NEST.store.loadData();
    logAudit(acc.householdId, acc.name, 'Opened sample demo session', acc.email);
    return { ok: true, session: activeSession, account: activeSession };
  }

  async function logout() {
    if (activeSession) {
      logAudit(activeSession.householdId, activeSession.name, 'Signed out', activeSession.email);
    }
    if (NEST.sb && activeSession && !activeSession.isDemo) {
      try { await NEST.sb.auth.signOut(); } catch (_) {}
    }
    localStorage.removeItem(DEMO_SESSION_KEY);
    activeSession = null;
  }

  function getHouseholdAccounts(householdId) {
    if (householdId === 'hh_sharma_demo') return DEMO_ACCOUNTS;
    return activeSession ? [activeSession] : [];
  }

  function can(permissionKey) {
    if (!activeSession) return false;
    if (activeSession.isAdmin) return true;
    const member = NEST.store && NEST.store.getMemberById(activeSession.memberId);
    if (!member || !member.permissions) return false;
    return !!member.permissions[permissionKey];
  }

  function isAdmin() {
    return !!(activeSession && activeSession.isAdmin);
  }

  function getCurrentMemberId() {
    return activeSession ? activeSession.memberId : null;
  }

  function isRecoveryMode() {
    return recoveryMode;
  }

  function setRecoveryMode(val) {
    recoveryMode = !!val;
  }

  // Compatibility helpers for Family Members page
  async function createMemberLogin(member, email) {
    return {
      ok: false,
      error: `For security, ${member.name} should sign up with ${email} on the Sign Up screen, or you can manage their tracking profile here.`
    };
  }

  function updateMemberLoginStatus() {}
  function updateAccountMfa() {}

  NEST.auth = {
    PERMISSION_KEYS,
    allPermissions,
    restoreSession,
    getSession,
    getCurrentAccount,
    getCurrentMemberId,
    getHouseholdAccounts,
    login,
    registerHousehold,
    resendConfirmation,
    getEmailCooldownSeconds,
    requestPasswordReset,
    completePasswordReset,
    updatePassword,
    quickDemoLogin,
    logout,
    can,
    isAdmin,
    logAudit,
    getAuditLogs,
    isRecoveryMode,
    setRecoveryMode,
    createMemberLogin,
    updateMemberLoginStatus,
    updateAccountMfa
  };
})();
