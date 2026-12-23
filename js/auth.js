/* ============================================================================
   NEST Authentication, Sessions, Password Hashing & Granular Permissions
   ----------------------------------------------------------------------------
   NOTE: In this offline-capable browser build, authentication & household
   isolation run locally in browser storage using salted SHA-256 hashing.
   For production deployment, pair this UI with the companion PostgreSQL
   Row-Level Security schema in docs/schema.sql and server-side JWT/sessions.
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};

  const ACCOUNTS_KEY = 'nest_accounts_v1';
  const SESSION_KEY = 'nest_session_v1';
  const AUDIT_KEY = 'nest_audit_v1';

  const PERMISSION_KEYS = [
    { key: 'viewIncome', label: 'View Income', group: 'Income' },
    { key: 'addIncome', label: 'Add Income', group: 'Income' },
    { key: 'editIncome', label: 'Edit Income', group: 'Income' },
    { key: 'viewExpenses', label: 'View Expenses', group: 'Expenses' },
    { key: 'addExpenses', label: 'Add Expenses', group: 'Expenses' },
    { key: 'editExpenses', label: 'Edit Expenses', group: 'Expenses' },
    { key: 'viewBudgets', label: 'View Budgets', group: 'Budgets' },
    { key: 'manageBudgets', label: 'Manage Budgets', group: 'Budgets' },
    { key: 'viewLoans', label: 'View Loans', group: 'Loans' },
    { key: 'manageRecurring', label: 'Manage Recurring', group: 'Recurring' },
    { key: 'viewSavings', label: 'View Savings', group: 'Savings' },
    { key: 'viewInvestments', label: 'View Investments', group: 'Investments' },
    { key: 'viewReports', label: 'View Reports & Overview', group: 'Reports' }
  ];

  function allPermissions(val = true) {
    const obj = {};
    PERMISSION_KEYS.forEach(p => { obj[p.key] = val; });
    return obj;
  }

  // Deterministic salted SHA-256 (Web Crypto when available, pure-JS fallback for file://)
  function fallbackHash(str) {
    let h1 = 0xdeadbeef ^ str.length;
    let h2 = 0x41c6ce57 ^ str.length;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(16, '0');
  }

  async function hashPassword(password, salt) {
    const input = `${salt}::${password}::NEST`;
    if (window.crypto && window.crypto.subtle && window.isSecureContext) {
      const enc = new TextEncoder().encode(input);
      const buf = await window.crypto.subtle.digest('SHA-256', enc);
      return 'sha256_' + Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    return 'local_' + fallbackHash(input);
  }

  function randomSalt() {
    if (window.crypto && window.crypto.getRandomValues) {
      const arr = new Uint8Array(12);
      window.crypto.getRandomValues(arr);
      return Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    return Math.random().toString(36).slice(2, 14);
  }

  function loadAccounts() {
    try {
      const raw = localStorage.getItem(ACCOUNTS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return null;
  }

  function saveAccounts(list) {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list));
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
  }

  function getAuditLogs(householdId) {
    try {
      const all = JSON.parse(localStorage.getItem(AUDIT_KEY) || '[]');
      return all.filter(a => a.householdId === householdId);
    } catch (_) {
      return [];
    }
  }

  async function ensureSeedAccounts() {
    let accounts = loadAccounts();
    if (accounts && accounts.length) return accounts;

    const s1 = 'nest_demo_arjun';
    const s2 = 'nest_demo_meera';
    const s3 = 'nest_demo_viewer';
    accounts = [
      {
        id: 'acc_arjun',
        householdId: 'hh_sharma_demo',
        memberId: 'mem_arjun',
        name: 'Arjun Sharma',
        email: 'arjun@nest-demo.local',
        salt: s1,
        passwordHash: await hashPassword('nest1234', s1),
        isAdmin: true,
        mfaEnabled: false,
        status: 'active',
        isDemo: true,
        createdAt: '2026-07-01T09:00:00Z'
      },
      {
        id: 'acc_meera',
        householdId: 'hh_sharma_demo',
        memberId: 'mem_meera',
        name: 'Meera Sharma',
        email: 'meera@nest-demo.local',
        salt: s2,
        passwordHash: await hashPassword('nest1234', s2),
        isAdmin: false,
        mfaEnabled: false,
        status: 'active',
        isDemo: true,
        createdAt: '2026-07-01T09:10:00Z'
      },
      {
        id: 'acc_vihaan',
        householdId: 'hh_sharma_demo',
        memberId: 'mem_vihaan',
        name: 'Vihaan Sharma',
        email: 'vihaan@nest-demo.local',
        salt: s3,
        passwordHash: await hashPassword('nest1234', s3),
        isAdmin: false,
        mfaEnabled: false,
        status: 'active',
        isDemo: true,
        createdAt: '2026-07-01T09:20:00Z'
      }
    ];
    saveAccounts(accounts);
    logAudit('hh_sharma_demo', 'System', 'Initialised clearly labelled sample household', 'Sharma Household (Demo)');
    return accounts;
  }

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function setSession(account) {
    const sess = {
      accountId: account.id,
      householdId: account.householdId,
      memberId: account.memberId,
      name: account.name,
      email: account.email,
      isAdmin: account.isAdmin,
      isDemo: !!account.isDemo,
      loginAt: new Date().toISOString()
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
    return sess;
  }

  function getCurrentAccount() {
    const sess = getSession();
    if (!sess) return null;
    const accounts = loadAccounts() || [];
    return accounts.find(a => a.id === sess.accountId) || null;
  }

  async function login(email, password) {
    const accounts = await ensureSeedAccounts();
    const norm = (email || '').trim().toLowerCase();
    const acc = accounts.find(a => a.email.toLowerCase() === norm);
    if (!acc) return { ok: false, error: 'No NEST account found with that email address.' };
    if (acc.status !== 'active') return { ok: false, error: 'This login account is currently suspended or inactive.' };
    const hash = await hashPassword(password, acc.salt);
    if (hash !== acc.passwordHash) return { ok: false, error: 'Incorrect password. Please try again.' };
    if (acc.mfaEnabled) {
      return { ok: true, requiresMfa: true, account: acc, demoCode: '246810' };
    }
    const sess = setSession(acc);
    logAudit(acc.householdId, acc.name, 'Signed in', acc.email);
    return { ok: true, session: sess, account: acc };
  }

  function completeMfa(account, code) {
    if ((code || '').trim() !== '246810') {
      return { ok: false, error: 'Invalid verification code. For this local demo, use 246810.' };
    }
    const sess = setSession(account);
    logAudit(account.householdId, account.name, 'Signed in with MFA verification', account.email);
    return { ok: true, session: sess, account };
  }

  async function quickDemoLogin(accountId) {
    const accounts = await ensureSeedAccounts();
    const acc = accounts.find(a => a.id === accountId);
    if (!acc) return { ok: false, error: 'Demo account unavailable.' };
    const sess = setSession(acc);
    logAudit(acc.householdId, acc.name, 'Switched active session', acc.email);
    return { ok: true, session: sess, account: acc };
  }

  async function registerHousehold({ name, email, password, householdName, avatar = 'arjun' }) {
    const accounts = await ensureSeedAccounts();
    const norm = (email || '').trim().toLowerCase();
    if (!name.trim() || !norm || !password || password.length < 6) {
      return { ok: false, error: 'Please complete all fields (password min. 6 characters).' };
    }
    if (accounts.some(a => a.email.toLowerCase() === norm)) {
      return { ok: false, error: 'An account with this email already exists.' };
    }
    const householdId = NEST.ui.uid('hh');
    const memberId = NEST.ui.uid('mem');
    const salt = randomSalt();
    const account = {
      id: NEST.ui.uid('acc'),
      householdId,
      memberId,
      name: name.trim(),
      email: norm,
      salt,
      passwordHash: await hashPassword(password, salt),
      isAdmin: true,
      mfaEnabled: false,
      status: 'active',
      isDemo: false,
      createdAt: new Date().toISOString()
    };
    accounts.push(account);
    saveAccounts(accounts);

    // Initialise clean isolated household dataset
    NEST.store.initNewHousehold(householdId, householdName || `${name.trim().split(' ')[0]}'s Household`, {
      id: memberId,
      name: name.trim(),
      relationship: 'Self',
      gender: '',
      avatar,
      color: '#526D7D',
      hasLogin: true,
      loginStatus: 'active',
      isAdmin: true,
      email: norm,
      permissions: allPermissions(true)
    });

    const sess = setSession(account);
    logAudit(householdId, account.name, 'Created new household (Administrator)', householdName);
    return { ok: true, session: sess, account };
  }

  async function createMemberLogin(member, email, tempPassword) {
    const accounts = await ensureSeedAccounts();
    const cur = getCurrentAccount();
    if (!cur || !cur.isAdmin) return { ok: false, error: 'Only Household Administrators can create member logins.' };
    const norm = (email || '').trim().toLowerCase();
    if (accounts.some(a => a.email.toLowerCase() === norm)) {
      return { ok: false, error: 'This email is already registered to another account.' };
    }
    const salt = randomSalt();
    const acc = {
      id: NEST.ui.uid('acc'),
      householdId: cur.householdId,
      memberId: member.id,
      name: member.name,
      email: norm,
      salt,
      passwordHash: await hashPassword(tempPassword || 'nest1234', salt),
      isAdmin: false,
      mfaEnabled: false,
      status: 'active',
      isDemo: cur.isDemo,
      createdAt: new Date().toISOString()
    };
    accounts.push(acc);
    saveAccounts(accounts);
    logAudit(cur.householdId, cur.name, 'Created login account for family member', member.name);
    return { ok: true, account: acc };
  }

  function updateAccountMfa(accountId, enabled) {
    const accounts = loadAccounts() || [];
    const acc = accounts.find(a => a.id === accountId);
    if (!acc) return;
    acc.mfaEnabled = !!enabled;
    saveAccounts(accounts);
    logAudit(acc.householdId, acc.name, enabled ? 'Enabled MFA (demo)' : 'Disabled MFA', acc.email);
  }

  async function updatePassword(accountId, currentPw, newPw) {
    const accounts = loadAccounts() || [];
    const acc = accounts.find(a => a.id === accountId);
    if (!acc) return { ok: false, error: 'Account not found.' };
    const checkHash = await hashPassword(currentPw, acc.salt);
    if (checkHash !== acc.passwordHash) return { ok: false, error: 'Current password is incorrect.' };
    if (!newPw || newPw.length < 6) return { ok: false, error: 'New password must be at least 6 characters.' };
    acc.salt = randomSalt();
    acc.passwordHash = await hashPassword(newPw, acc.salt);
    saveAccounts(accounts);
    logAudit(acc.householdId, acc.name, 'Updated password', acc.email);
    return { ok: true };
  }

  function updateMemberLoginStatus(memberId, status) {
    const accounts = loadAccounts() || [];
    const cur = getCurrentAccount();
    if (!cur || !cur.isAdmin) return;
    const acc = accounts.find(a => a.memberId === memberId && a.householdId === cur.householdId);
    if (acc) {
      acc.status = status;
      saveAccounts(accounts);
      logAudit(cur.householdId, cur.name, `Set login status to ${status}`, acc.name);
    }
  }

  function logout() {
    const cur = getCurrentAccount();
    if (cur) logAudit(cur.householdId, cur.name, 'Signed out', cur.email);
    localStorage.removeItem(SESSION_KEY);
  }

  function getHouseholdAccounts(householdId) {
    const accounts = loadAccounts() || [];
    return accounts.filter(a => a.householdId === householdId);
  }

  function can(permissionKey) {
    const sess = getSession();
    if (!sess) return false;
    if (sess.isAdmin) return true;
    const member = NEST.store && NEST.store.getMemberById(sess.memberId);
    if (!member || !member.permissions) return false;
    return !!member.permissions[permissionKey];
  }

  function isAdmin() {
    const sess = getSession();
    return !!(sess && sess.isAdmin);
  }

  function getCurrentMemberId() {
    const sess = getSession();
    return sess ? sess.memberId : null;
  }

  NEST.auth = {
    PERMISSION_KEYS,
    allPermissions,
    ensureSeedAccounts,
    getSession,
    getCurrentAccount,
    getCurrentMemberId,
    getHouseholdAccounts,
    login,
    completeMfa,
    quickDemoLogin,
    registerHousehold,
    createMemberLogin,
    updateAccountMfa,
    updatePassword,
    updateMemberLoginStatus,
    logout,
    can,
    isAdmin,
    logAudit,
    getAuditLogs
  };
})();

