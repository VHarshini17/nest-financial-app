/* ============================================================================
   NEST UI Utilities: Exact Avatars, Icons, Formatting, Modals, Toasts
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};

  // Exact original illustrated avatars extracted from the approved NEST reference
  const AVATAR_CATALOG = [
    { id: 'arjun', label: 'Portrait 1', group: 'Male', src: 'assets/avatars/arjun.png', ring: '#CFDFE9' },
    { id: 'meera', label: 'Portrait 2', group: 'Female', src: 'assets/avatars/meera.png', ring: '#EBDCD7' },
    { id: 'vihaan', label: 'Portrait 3', group: 'Child / Boy', src: 'assets/avatars/vihaan.png', ring: '#DCD7EA' },
    { id: 'anaya', label: 'Portrait 4', group: 'Child / Girl', src: 'assets/avatars/anaya.png', ring: '#D5E5DF' },
    { id: 'avatar-f1', label: 'Classic Woman', group: 'Female', src: 'assets/avatars/avatar-f1.png', ring: '#EFE0DD' },
    { id: 'avatar-f2', label: 'Curly Hair', group: 'Female', src: 'assets/avatars/avatar-f2.png', ring: '#DDE4D7' },
    { id: 'avatar-f3', label: 'Top Bun', group: 'Female', src: 'assets/avatars/avatar-f3.png', ring: '#D5E4E8' },
    { id: 'avatar-f4', label: 'Short Bob', group: 'Female', src: 'assets/avatars/avatar-f4.png', ring: '#ECE4D8' },
    { id: 'avatar-m1', label: 'Bearded Man', group: 'Male', src: 'assets/avatars/avatar-m1.png', ring: '#D4DFE7' },
    { id: 'avatar-m2', label: 'With Glasses', group: 'Male', src: 'assets/avatars/avatar-m2.png', ring: '#EAE0D3' },
    { id: 'avatar-m3', label: 'Young Man', group: 'Male', src: 'assets/avatars/avatar-m3.png', ring: '#DCE2E8' },
    { id: 'avatar-m4', label: 'Wavy Hair', group: 'Male', src: 'assets/avatars/avatar-m4.png', ring: '#E3E0EA' }
  ];

  const EXPENSE_CATEGORIES = [
    'Groceries', 'Household', 'Utilities', 'Transport',
    'Education', 'Healthcare', 'Shopping', 'Other'
  ];

  const CATEGORY_COLORS = {
    Groceries: '#382A24',
    Household: '#C5A059',
    Utilities: '#49715B',
    Transport: '#8A705C',
    Education: '#6E5D53',
    Healthcare: '#994D4D',
    Shopping: '#B08B6E',
    Other: '#C9BBA9'
  };

  const PAYMENT_METHODS = [
    'Cash',
    'Bank / Net Banking / Bank Transfer',
    'UPI',
    'Debit or Credit Card'
  ];

  const PAYMENT_METHOD_COLORS = {
    'Cash': '#B08B6E',
    'Bank / Net Banking / Bank Transfer': '#382A24',
    'Bank / Net Banking': '#382A24',
    'UPI': '#49715B',
    'Debit or Credit Card': '#C5A059',
    'Card (Debit / Credit)': '#C5A059'
  };

  const INVESTMENT_TYPES = [
    'Mutual Funds', 'Fixed Deposits', 'Stocks', 'Gold', 'Property', 'Other'
  ];

  const INVESTMENT_COLORS = {
    'Mutual Funds': '#526D7D',
    'Fixed Deposits': '#8299A8',
    'Stocks': '#658A7B',
    'Gold': '#A88C62',
    'Property': '#7E7896',
    'Other': '#AABBC5'
  };

  const RELATIONSHIPS = ['Self', 'Father', 'Mother', 'Spouse', 'Child', 'Sibling', 'Other'];

  const CURRENCIES = {
    INR: { symbol: '₹', locale: 'en-IN', name: 'Indian Rupee (₹)' },
    USD: { symbol: '$', locale: 'en-US', name: 'US Dollar ($)' },
    EUR: { symbol: '€', locale: 'de-DE', name: 'Euro (€)' },
    GBP: { symbol: '£', locale: 'en-GB', name: 'British Pound (£)' }
  };

  // Minimal clean SVG icon library (calm stroke aesthetic matching NEST)
  const ICONS = {
    nestLogo: `<svg width="24" height="24" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path d="M16 40C18.5 47.5 24.8 51 32 51C39.2 51 45.5 47.5 48 40" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>
      <path d="M12.5 36.5C18 42.5 24.5 45 32 45C39.5 45 46 42.5 51.5 36.5" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M23 35C22.5 28.5 25.5 21 31 19C35.5 17.5 39 20 40.5 22.5C43 22 45.5 22 47.5 20.5C46 23.5 44 25.2 41.5 26C41.8 30.8 38.5 35.5 33 36.2L22.5 39L26 35.2C24.8 35.4 23.8 35.3 23 35Z" fill="currentColor"/>
      <path d="M23.5 23.5L18.5 25.2L23 27" fill="currentColor"/>
    </svg>`,
    home: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/><path d="M9.5 21v-6.5h5V21"/></svg>`,
    income: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 10h18"/><path d="M12 14v3m-1.5-1.5h3"/></svg>`,
    expense: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.5"/><circle cx="17" cy="20" r="1.5"/><path d="M3 4h2.5l2.2 10.5a1.5 1.5 0 0 0 1.5 1.2h8.5a1.5 1.5 0 0 0 1.4-1.1L21 8H6.5"/></svg>`,
    budget: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19h16"/><rect x="5" y="10" width="3.5" height="6" rx="1"/><rect x="10.25" y="6" width="3.5" height="10" rx="1"/><rect x="15.5" y="12" width="3.5" height="4" rx="1"/></svg>`,
    loan: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10l9-6 9 6H3z"/><path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 18h18M2 21h20"/></svg>`,
    recurring: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/></svg>`,
    savings: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0-6 6c0 4 6 10 6 10s6-6 6-10a6 6 0 0 0-6-6z"/><path d="M4 21h16"/><circle cx="12" cy="9" r="2"/></svg>`,
    invest: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l6-6 4 4 7-8"/><path d="M14 7h6v6"/><path d="M3 21h18"/></svg>`,
    overview: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21.2 15A9 9 0 1 1 11 3.1"/><path d="M22 12A10 10 0 0 0 12 2v10h10z"/></svg>`,
    reports: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M12 11v6m-2.5-2.5L12 17l2.5-2.5"/></svg>`,
    family: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 19.5a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9.5" r="2.5"/><path d="M16 14.5a4.8 4.8 0 0 1 5.5 5"/></svg>`,
    shield: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 3.5V12c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6.5L12 3z"/><path d="M9 12l2 2 4-4"/></svg>`,
    bell: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M13.7 20a2 2 0 0 1-3.4 0"/></svg>`,
    settings: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/></svg>`,
    eye: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>`,
    eyeOff: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"/><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A10.6 10.6 0 0 1 12 5c6.2 0 10 7 10 7a17 17 0 0 1-3.2 4.1"/><path d="M6.6 6.6A17 17 0 0 0 2 12s3.8 7 10 7a10.4 10.4 0 0 0 5.4-1.5"/></svg>`,
    plus: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`,
    edit: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>`,
    trash: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>`,
    check: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>`,
    x: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>`,
    link: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.1 0l2.8-2.8a5 5 0 0 0-7.1-7.1L11.3 4.6"/><path d="M14 11a5 5 0 0 0-7.1 0l-2.8 2.8a5 5 0 1 0 7.1 7.1l1.5-1.5"/></svg>`,
    lock: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`,
    chevLeft: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg>`,
    chevRight: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18l6-6-6-6"/></svg>`,
    menu: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>`,
    logout: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg>`,
    alert: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/></svg>`,
    download: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5"/><path d="M12 15V3"/></svg>`,
    sound: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>`,
    calendar: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>`,
    arrowRight: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
    info: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/></svg>`,
    filter: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h18l-7 8v6l-4-2v-4L3 5z"/></svg>`,
    print: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V3h12v6"/><rect x="6" y="14" width="12" height="7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/></svg>`
  };

  function icon(name) {
    return ICONS[name] || '';
  }

  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function avatarSrc(avatarId) {
    const found = AVATAR_CATALOG.find(a => a.id === avatarId);
    return found ? found.src : 'assets/avatars/arjun.png';
  }

  function renderAvatar(avatarId, name, size = 'sm', extraClass = '') {
    return `<img class="avatar avatar-${size} ${extraClass}" src="${avatarSrc(avatarId)}" alt="${esc(name || 'Family member')}" title="${esc(name || '')}" />`;
  }

  function renderMemberChip(member, size = 'xs', showSub = '') {
    if (!member) {
      return `<span class="member-chip"><span class="household-mark avatar-${size}" style="width:${size === 'xs' ? 24 : 32}px;height:${size === 'xs' ? 24 : 32}px">${icon('family')}</span><span>Household</span></span>`;
    }
    return `<span class="member-chip">
      ${renderAvatar(member.avatar, member.name, size)}
      <span><span>${esc(member.name)}</span>${showSub ? `<div style="font-size:0.72rem;color:var(--text-tertiary);font-weight:400">${esc(showSub)}</div>` : ''}</span>
    </span>`;
  }

  function relationshipBadgeClass(rel) {
    const map = {
      Self: 'badge-blue',
      Spouse: 'badge-peach',
      Child: 'badge-lavender',
      Father: 'badge-sage',
      Mother: 'badge-peach',
      Sibling: 'badge-blue',
      Other: ''
    };
    return map[rel] || '';
  }

  function getCurrency() {
    const code = (NEST.store && NEST.store.getHouseholdSettings().currency) || 'INR';
    return CURRENCIES[code] || CURRENCIES.INR;
  }

  function money(value, options = {}) {
    const num = Number(value) || 0;
    const hide = options.ignorePrivacy ? false : (NEST.state && NEST.state.privacyMasked);
    if (hide) {
      return `<span class="privacy-masked">••••••</span>`;
    }
    return moneyPlain(num, options);
  }

  function moneyPlain(value, options = {}) {
    const cur = getCurrency();
    const num = Number(value) || 0;
    const abs = Math.abs(num);
    const formatted = new Intl.NumberFormat(cur.locale, {
      minimumFractionDigits: options.decimals || 0,
      maximumFractionDigits: options.decimals || 0
    }).format(abs);
    const sign = num < 0 ? '-' : (options.showPlus && num > 0 ? '+' : '');
    return `${sign}${cur.symbol}${formatted}`;
  }

  function moneyShort(value) {
    const cur = getCurrency();
    const num = Number(value) || 0;
    const abs = Math.abs(num);
    const sign = num < 0 ? '-' : '';
    if (cur.symbol === '₹') {
      if (abs >= 10000000) return `${sign}${cur.symbol}${(abs / 10000000).toFixed(1)}Cr`;
      if (abs >= 100000) return `${sign}${cur.symbol}${(abs / 100000).toFixed(1)}L`;
      if (abs >= 1000) return `${sign}${cur.symbol}${(abs / 1000).toFixed(abs >= 10000 ? 0 : 1)}k`;
      return `${sign}${cur.symbol}${Math.round(abs)}`;
    }
    if (abs >= 1000000) return `${sign}${cur.symbol}${(abs / 1000000).toFixed(1)}M`;
    if (abs >= 1000) return `${sign}${cur.symbol}${(abs / 1000).toFixed(1)}k`;
    return `${sign}${cur.symbol}${Math.round(abs)}`;
  }

  function formatDate(isoDate) {
    if (!isoDate) return '—';
    const d = new Date(isoDate.length === 10 ? isoDate + 'T00:00:00' : isoDate);
    if (isNaN(d)) return isoDate;
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function formatMonth(ym) {
    if (!ym) return '';
    const [y, m] = ym.split('-').map(Number);
    const d = new Date(y, m - 1, 1);
    return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }

  function formatMonthShort(ym) {
    if (!ym) return '';
    const [y, m] = ym.split('-').map(Number);
    const d = new Date(y, m - 1, 1);
    return d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
  }

  function shiftMonth(ym, delta) {
    const [y, m] = ym.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function toast(message, tone = 'default') {
    let wrap = document.getElementById('toast-container');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'toast-container';
      wrap.className = 'toast-container';
      document.body.appendChild(wrap);
    }
    const el = document.createElement('div');
    el.className = `toast ${tone}`;
    const iconName = tone === 'sage' ? 'check' : tone === 'amber' || tone === 'rose' ? 'alert' : 'info';
    el.innerHTML = `<span style="display:grid;place-items:center;flex-shrink:0">${icon(iconName)}</span><span>${esc(message)}</span>`;
    wrap.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 3400);
  }

  let activeModal = null;

  function closeModal() {
    if (activeModal) {
      activeModal.remove();
      activeModal = null;
    }
    document.removeEventListener('keydown', onModalEsc);
  }

  function onModalEsc(e) {
    if (e.key === 'Escape') closeModal();
  }

  function openModal({ title, subtitle = '', bodyHtml, footerHtml = '', size = '', onMount = null }) {
    closeModal();
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal ${size ? 'modal-' + size : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        <div class="modal-header">
          <div>
            <h3>${esc(title)}</h3>
            ${subtitle ? `<p style="font-size:0.8rem;color:var(--text-tertiary);margin-top:2px">${esc(subtitle)}</p>` : ''}
          </div>
          <button type="button" class="btn-icon-sm" data-close-modal aria-label="Close modal">${icon('x')}</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
      </div>
    `;
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay || e.target.closest('[data-close-modal]')) closeModal();
    });
    document.body.appendChild(overlay);
    activeModal = overlay;
    document.addEventListener('keydown', onModalEsc);
    if (onMount) onMount(overlay);
    return overlay;
  }

  function confirmDialog({ title, message, confirmLabel = 'Confirm', tone = 'primary', onConfirm }) {
    const btnCls = tone === 'danger' ? 'btn-danger' : tone === 'sage' ? 'btn-sage' : 'btn-primary';
    openModal({
      title,
      size: 'sm',
      bodyHtml: `<p style="color:var(--text-secondary);font-size:0.9rem;line-height:1.55">${message}</p>`,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="button" class="btn ${btnCls}" id="confirm-modal-ok">${esc(confirmLabel)}</button>
      `,
      onMount: (el) => {
        el.querySelector('#confirm-modal-ok').addEventListener('click', () => {
          closeModal();
          if (onConfirm) onConfirm();
        });
      }
    });
  }

  function avatarPickerHtml(selectedId, fieldName = 'avatar') {
    return `
      <div class="avatar-picker-grid" data-avatar-picker="${esc(fieldName)}">
        ${AVATAR_CATALOG.map(a => `
          <button type="button" class="avatar-option ${a.id === selectedId ? 'selected' : ''}" data-avatar-choice="${a.id}" title="${esc(a.label)} (${esc(a.group)})">
            <img src="${a.src}" alt="${esc(a.label)}" />
            <span>${esc(a.group)}</span>
          </button>
        `).join('')}
      </div>
      <input type="hidden" name="${esc(fieldName)}" value="${esc(selectedId)}" />
    `;
  }

  function bindAvatarPicker(container, fieldName = 'avatar') {
    const grid = container.querySelector(`[data-avatar-picker="${fieldName}"]`);
    const input = container.querySelector(`input[name="${fieldName}"]`);
    if (!grid || !input) return;
    grid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-avatar-choice]');
      if (!btn) return;
      grid.querySelectorAll('.avatar-option').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      input.value = btn.getAttribute('data-avatar-choice');
    });
  }

  function restrictedView(sectionLabel, detail = '') {
    return `
      <div class="card restricted-card">
        <div class="restricted-icon">${icon('lock')}</div>
        <h3 style="margin-bottom:8px">Restricted Section</h3>
        <p style="color:var(--text-secondary);font-size:0.88rem;line-height:1.55;margin-bottom:18px">
          You don't currently have permission to view <strong>${esc(sectionLabel)}</strong>.
          ${detail ? esc(detail) : 'Contact your Household Administrator to request access.'}
        </p>
        <button class="btn btn-secondary" onclick="NEST.navigate('dashboard')">Return to Home</button>
      </div>
    `;
  }

  NEST.ui = {
    AVATAR_CATALOG,
    EXPENSE_CATEGORIES,
    CATEGORY_COLORS,
    PAYMENT_METHODS,
    PAYMENT_METHOD_COLORS,
    INVESTMENT_TYPES,
    INVESTMENT_COLORS,
    RELATIONSHIPS,
    CURRENCIES,
    icon,
    esc,
    avatarSrc,
    renderAvatar,
    renderMemberChip,
    relationshipBadgeClass,
    getCurrency,
    money,
    moneyPlain,
    moneyShort,
    formatDate,
    formatMonth,
    formatMonthShort,
    shiftMonth,
    uid,
    toast,
    openModal,
    closeModal,
    confirmDialog,
    avatarPickerHtml,
    bindAvatarPicker,
    restrictedView
  };
})();

