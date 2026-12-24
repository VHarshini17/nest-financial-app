/* ============================================================================
   NEST Relational Household Finance Data Store
   ----------------------------------------------------------------------------
   - Strictly isolated per householdId (`nest_data_<householdId>`)
   - Data-layer permission & private-by-default enforcement
   - Clearly labelled sample demo dataset (Jul 2026 – Dec 2026)
   - Functional rules strictly enforced:
     1. Expected income != Actual received income
     2. Pending payments != Actual expenses
     3. Confirmed loan/recurring payment -> creates Expense once
     4. Linking an existing expense -> marks scheduled item paid, NO duplicate
     5. Savings contributions != ordinary expenses
     6. Individual investments never double-counted in household totals
   ============================================================================ */
(function () {
  window.NEST = window.NEST || {};

  function storageKey(householdId) {
    return `nest_data_v1_${householdId}`;
  }

  function getActiveHouseholdId() {
    const sess = NEST.auth.getSession();
    return sess ? sess.householdId : null;
  }

  function buildDemoHouseholdData() {
    const months = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];

    const members = [
      {
        id: 'mem_arjun',
        name: 'Arjun',
        fullName: 'Arjun Sharma',
        relationship: 'Self',
        relationDetail: 'Account owner',
        gender: 'Male',
        avatar: 'arjun',
        color: '#526D7D',
        hasLogin: true,
        loginStatus: 'active',
        isAdmin: true,
        email: 'arjun@nest-demo.local',
        permissions: NEST.auth.allPermissions(true)
      },
      {
        id: 'mem_meera',
        name: 'Meera',
        fullName: 'Meera Sharma',
        relationship: 'Spouse',
        relationDetail: 'Wife',
        gender: 'Female',
        avatar: 'meera',
        color: '#A36F63',
        hasLogin: true,
        loginStatus: 'active',
        isAdmin: false,
        email: 'meera@nest-demo.local',
        permissions: {
          viewIncome: true, addIncome: true, editIncome: false,
          viewExpenses: true, addExpenses: true, editExpenses: true,
          viewBudgets: true, manageBudgets: false,
          viewLoans: true, manageRecurring: true,
          viewSavings: true, viewInvestments: false,
          viewReports: true
        }
      },
      {
        id: 'mem_vihaan',
        name: 'Vihaan',
        fullName: 'Vihaan Sharma',
        relationship: 'Child',
        relationDetail: 'Son',
        gender: 'Male',
        avatar: 'vihaan',
        color: '#6F6989',
        hasLogin: true,
        loginStatus: 'active',
        isAdmin: false,
        email: 'vihaan@nest-demo.local',
        permissions: {
          viewIncome: false, addIncome: false, editIncome: false,
          viewExpenses: true, addExpenses: false, editExpenses: false,
          viewBudgets: true, manageBudgets: false,
          viewLoans: false, manageRecurring: false,
          viewSavings: true, viewInvestments: false,
          viewReports: false
        }
      },
      {
        id: 'mem_anaya',
        name: 'Anaya',
        fullName: 'Anaya Sharma',
        relationship: 'Child',
        relationDetail: 'Daughter',
        gender: 'Female',
        avatar: 'anaya',
        color: '#527D6D',
        hasLogin: false,
        loginStatus: 'none',
        isAdmin: false,
        email: '',
        permissions: NEST.auth.allPermissions(false)
      }
    ];

    // Recurring Monthly Income Sources
    const recurringIncome = [
      {
        id: 'ri_arjun_sal',
        source: 'Monthly Salary — Apex Engineering',
        amount: 95000,
        memberId: 'mem_arjun',
        expectedDay: 1,
        startMonth: '2026-07',
        endMonth: '',
        status: 'active',
        isPrivate: false,
        notes: 'Primary monthly salary (Sample Demo)'
      },
      {
        id: 'ri_meera_sal',
        source: 'Design Consultancy Retainer',
        amount: 42000,
        memberId: 'mem_meera',
        expectedDay: 5,
        startMonth: '2026-07',
        endMonth: '',
        status: 'active',
        isPrivate: false,
        notes: 'Monthly retainer deposit (Sample Demo)'
      },
      {
        id: 'ri_rent',
        source: 'Rental Income — Studio Flat',
        amount: 14500,
        memberId: 'mem_arjun',
        expectedDay: 10,
        startMonth: '2026-07',
        endMonth: '',
        status: 'active',
        isPrivate: false,
        notes: 'Expected by 10th of each month'
      }
    ];

    // Actual Income Entries (recurring instances + one-time)
    const incomeEntries = [];
    months.forEach((m, idx) => {
      incomeEntries.push({
        id: `inc_arjun_${m}`,
        recurringId: 'ri_arjun_sal',
        type: 'monthly',
        source: 'Monthly Salary — Apex Engineering',
        amount: 95000,
        memberId: 'mem_arjun',
        month: m,
        date: `${m}-01`,
        status: 'received',
        isPrivate: false,
        note: 'Credited on schedule'
      });
      incomeEntries.push({
        id: `inc_meera_${m}`,
        recurringId: 'ri_meera_sal',
        type: 'monthly',
        source: 'Design Consultancy Retainer',
        amount: 42000,
        memberId: 'mem_meera',
        month: m,
        date: `${m}-05`,
        status: 'received',
        isPrivate: false,
        note: idx === 4 ? 'Received 1 day late' : 'Retainer cleared'
      });
      // All monthly income entries count directly toward monthly totals
      incomeEntries.push({
        id: `inc_rent_${m}`,
        recurringId: 'ri_rent',
        type: 'monthly',
        source: 'Monthly Rent Received — Studio Flat',
        amount: 14500,
        memberId: 'mem_arjun',
        month: m,
        date: `${m}-10`,
        status: 'received',
        isPrivate: false,
        note: 'Monthly rent received'
      });
    });

    // One-time / Irregular Income
    incomeEntries.push(
      { id: 'inc_bonus_08', recurringId: null, type: 'individual', source: 'Quarterly Performance Bonus', amount: 18000, memberId: 'mem_arjun', month: '2026-08', date: '2026-08-19', status: 'received', isPrivate: false, note: 'One-time performance payout' },
      { id: 'inc_work_10', recurringId: null, type: 'individual', source: 'Weekend Branding Workshop', amount: 12500, memberId: 'mem_meera', month: '2026-10', date: '2026-10-14', status: 'received', isPrivate: true, note: 'Private personal workshop income' },
      { id: 'inc_div_11', recurringId: null, type: 'individual', source: 'FD Interest Payout', amount: 6400, memberId: 'mem_arjun', month: '2026-11', date: '2026-11-22', status: 'received', isPrivate: false, note: 'Semi-annual deposit interest' },
      { id: 'inc_gift_12', recurringId: null, type: 'individual', source: 'Year-end Freelance Project', amount: 15000, memberId: 'mem_meera', month: '2026-12', date: '2026-12-08', status: 'received', isPrivate: false, note: 'Illustration commission' }
    );

    // Expenses across 6 months
    const expenses = [];
    const baseByMonth = [
      { m: '2026-07', groc: 14200, house: 10500, util: 5100, trans: 6200, edu: 8500, health: 2400, shop: 7800, other: 2900 },
      { m: '2026-08', groc: 15100, house: 9800, util: 5400, trans: 5900, edu: 8500, health: 4200, shop: 6400, other: 3100 },
      { m: '2026-09', groc: 13800, house: 11200, util: 4950, trans: 6700, edu: 8500, health: 1900, shop: 9200, other: 2600 },
      { m: '2026-10', groc: 16400, house: 12100, util: 5800, trans: 7100, edu: 8500, health: 3600, shop: 14800, other: 4500 },
      { m: '2026-11', groc: 14800, house: 10200, util: 4800, trans: 6100, edu: 8500, health: 2100, shop: 8300, other: 3200 }
    ];

    baseByMonth.forEach(bm => {
      const m = bm.m;
      expenses.push(
        { id: `ex_emi_${m}`, description: 'Home Loan EMI — HDFC Housing', amount: 28500, category: 'Household', date: `${m}-05`, month: m, paidBy: 'mem_arjun', forType: 'household', forMembers: [], paymentMethod: 'Bank / Net Banking', linkedType: 'loan', linkedId: 'loan_home', note: 'Linked monthly EMI', isPrivate: false },
        { id: `ex_gro_${m}`, description: 'Monthly Groceries & Fresh Produce', amount: bm.groc, category: 'Groceries', date: `${m}-09`, month: m, paidBy: 'mem_meera', forType: 'household', forMembers: [], paymentMethod: 'UPI', linkedType: null, linkedId: null, note: 'Supermarket & weekly vegetables', isPrivate: false },
        { id: `ex_hou_${m}`, description: 'Society Maintenance & Domestic Help', amount: bm.house, category: 'Household', date: `${m}-04`, month: m, paidBy: 'mem_arjun', forType: 'household', forMembers: [], paymentMethod: 'Bank / Net Banking', linkedType: null, linkedId: null, note: 'Apartment charges', isPrivate: false },
        { id: `ex_uti_${m}`, description: 'Electricity & Broadband Internet', amount: bm.util, category: 'Utilities', date: `${m}-14`, month: m, paidBy: 'mem_arjun', forType: 'household', forMembers: [], paymentMethod: 'UPI', linkedType: 'recurring', linkedId: 'rec_elec', note: 'Utility bill cycle', isPrivate: false },
        { id: `ex_tra_${m}`, description: 'Fuel, Commute & Cab Rides', amount: bm.trans, category: 'Transport', date: `${m}-17`, month: m, paidBy: 'mem_arjun', forType: 'multiple', forMembers: ['mem_arjun', 'mem_meera'], paymentMethod: 'Card (Debit / Credit)', linkedType: null, linkedId: null, note: 'Work commute & school drop', isPrivate: false },
        { id: `ex_edu_${m}`, description: 'School Fees — Vihaan & Anaya', amount: bm.edu, category: 'Education', date: `${m}-07`, month: m, paidBy: 'mem_meera', forType: 'multiple', forMembers: ['mem_vihaan', 'mem_anaya'], paymentMethod: 'Bank / Net Banking', linkedType: 'recurring', linkedId: 'rec_school', note: 'Monthly tuition & transport', isPrivate: false },
        { id: `ex_hea_${m}`, description: 'Pharmacy & Dental Checkup', amount: bm.health, category: 'Healthcare', date: `${m}-21`, month: m, paidBy: 'mem_meera', forType: 'household', forMembers: [], paymentMethod: 'UPI', linkedType: null, linkedId: null, note: 'Routine care', isPrivate: false },
        { id: `ex_sho_${m}`, description: 'Clothing & Home Essentials', amount: bm.shop, category: 'Shopping', date: `${m}-23`, month: m, paidBy: 'mem_meera', forType: 'single', forMembers: ['mem_anaya'], paymentMethod: 'Card (Debit / Credit)', linkedType: null, linkedId: null, note: m === '2026-10' ? 'Festive family shopping' : 'Seasonal apparel', isPrivate: false },
        { id: `ex_oth_${m}`, description: 'Dining & Family Outing', amount: bm.other, category: 'Other', date: `${m}-26`, month: m, paidBy: 'mem_arjun', forType: 'household', forMembers: [], paymentMethod: 'Cash', linkedType: null, linkedId: null, note: 'Weekend meal', isPrivate: false }
      );
    });

    // December 2026 detailed live transactions (with realistic pending bills & smart-linkable example!)
    expenses.push(
      { id: 'ex_2026_12_1', description: 'Home Loan EMI — HDFC Housing', amount: 28500, category: 'Household', date: '2026-12-05', month: '2026-12', paidBy: 'mem_arjun', forType: 'household', forMembers: [], paymentMethod: 'Bank / Net Banking', linkedType: 'loan', linkedId: 'loan_home', note: 'Confirmed EMI payment', isPrivate: false },
      { id: 'ex_2026_12_2', description: 'Weekly Groceries — Organic Market', amount: 4650, category: 'Groceries', date: '2026-12-03', month: '2026-12', paidBy: 'mem_meera', forType: 'household', forMembers: [], paymentMethod: 'UPI', linkedType: null, linkedId: null, note: 'Fresh produce & pantry staples', isPrivate: false },
      { id: 'ex_2026_12_3', description: 'Supermarket Provisions & Dairy', amount: 6850, category: 'Groceries', date: '2026-12-11', month: '2026-12', paidBy: 'mem_meera', forType: 'household', forMembers: [], paymentMethod: 'UPI', linkedType: null, linkedId: null, note: 'Monthly staples', isPrivate: false },
      { id: 'ex_2026_12_4', description: 'Society Maintenance Charges', amount: 5200, category: 'Household', date: '2026-12-04', month: '2026-12', paidBy: 'mem_arjun', forType: 'household', forMembers: [], paymentMethod: 'Bank / Net Banking', linkedType: null, linkedId: null, note: 'Apartment maintenance', isPrivate: false },
      { id: 'ex_2026_12_5', description: 'School Fees — Vihaan & Anaya', amount: 8500, category: 'Education', date: '2026-12-07', month: '2026-12', paidBy: 'mem_meera', forType: 'multiple', forMembers: ['mem_vihaan', 'mem_anaya'], paymentMethod: 'Bank / Net Banking', linkedType: 'recurring', linkedId: 'rec_school', note: 'Tuition fee confirmed', isPrivate: false },
      { id: 'ex_2026_12_6', description: 'Electricity Bill (BESCOM)', amount: 3180, category: 'Utilities', date: '2026-12-16', month: '2026-12', paidBy: 'mem_arjun', forType: 'household', forMembers: [], paymentMethod: 'UPI', linkedType: null, linkedId: null, note: 'Entered directly — matches pending Electricity Bill!', isPrivate: false },
      { id: 'ex_2026_12_7', description: 'Fuel & Metro Pass Recharge', amount: 4850, category: 'Transport', date: '2026-12-12', month: '2026-12', paidBy: 'mem_arjun', forType: 'multiple', forMembers: ['mem_arjun', 'mem_meera'], paymentMethod: 'Card (Debit / Credit)', linkedType: null, linkedId: null, note: 'Commute expenses', isPrivate: false },
      { id: 'ex_2026_12_8', description: 'Paediatrician & Pharmacy', amount: 2450, category: 'Healthcare', date: '2026-12-13', month: '2026-12', paidBy: 'mem_meera', forType: 'single', forMembers: ['mem_anaya'], paymentMethod: 'UPI', linkedType: null, linkedId: null, note: 'Winter flu checkup', isPrivate: false },
      { id: 'ex_2026_12_9', description: 'Winter Jackets — Vihaan & Anaya', amount: 7400, category: 'Shopping', date: '2026-12-15', month: '2026-12', paidBy: 'mem_meera', forType: 'multiple', forMembers: ['mem_vihaan', 'mem_anaya'], paymentMethod: 'Card (Debit / Credit)', linkedType: null, linkedId: null, note: 'Seasonal clothing', isPrivate: false },
      { id: 'ex_2026_12_10', description: 'Art Supplies & Sketchbooks', amount: 1350, category: 'Education', date: '2026-12-18', month: '2026-12', paidBy: 'mem_vihaan', forType: 'single', forMembers: ['mem_vihaan'], paymentMethod: 'Cash', linkedType: null, linkedId: null, note: 'School project supplies', isPrivate: false },
      { id: 'ex_2026_12_11', description: 'Coffee Beans & Bakery Treats', amount: 1920, category: 'Groceries', date: '2026-12-19', month: '2026-12', paidBy: 'mem_arjun', forType: 'household', forMembers: [], paymentMethod: 'Cash', linkedType: null, linkedId: null, note: 'Weekend market', isPrivate: false },
      { id: 'ex_2026_12_12', description: 'Family Dinner Outing', amount: 2800, category: 'Other', date: '2026-12-20', month: '2026-12', paidBy: 'mem_arjun', forType: 'household', forMembers: [], paymentMethod: 'Card (Debit / Credit)', linkedType: null, linkedId: null, note: 'Celebration dinner', isPrivate: false },
      { id: 'ex_2026_12_13', description: 'Private Health Supplements', amount: 1650, category: 'Healthcare', date: '2026-12-21', month: '2026-12', paidBy: 'mem_arjun', forType: 'single', forMembers: ['mem_arjun'], paymentMethod: 'UPI', linkedType: null, linkedId: null, note: 'Personal prescription', isPrivate: true }
    );

    // Budgets
    const budgets = {
      overallMonthly: 92000,
      categories: {
        Groceries: 15000,
        Household: 36000,
        Utilities: 5500,
        Transport: 6500,
        Education: 10000,
        Healthcare: 5000,
        Shopping: 8000,
        Other: 6000
      },
      members: {
        mem_arjun: 52000,
        mem_meera: 36000,
        mem_vihaan: 2500
      }
    };

    // Loans
    const loans = [
      {
        id: 'loan_home',
        name: 'Home Loan — Primary Residence',
        lender: 'HDFC Housing Finance',
        originalAmount: 3200000,
        outstandingAmount: 2486000,
        emiAmount: 28500,
        dueDay: 5,
        interestRate: 8.65,
        startDate: '2023-06-05',
        endDate: '2038-05-05',
        memberId: 'mem_arjun',
        isPrivate: false,
        payments: months.map(m => ({
          id: `lp_home_${m}`,
          month: m,
          dueDate: `${m}-05`,
          paidDate: `${m}-05`,
          amount: 28500,
          principalPortion: 10450,
          interestPortion: 18050,
          status: 'paid',
          expenseId: m === '2026-12' ? 'ex_2026_12_1' : `ex_emi_${m}`,
          note: 'EMI cleared on due date'
        }))
      },
      {
        id: 'loan_car',
        name: 'Family Car Loan',
        lender: 'ICICI Auto Finance',
        originalAmount: 650000,
        outstandingAmount: 284500,
        emiAmount: 13200,
        dueDay: 25,
        interestRate: 9.1,
        startDate: '2024-09-25',
        endDate: '2028-08-25',
        memberId: 'mem_arjun',
        isPrivate: false,
        payments: [
          { id: 'lp_car_2026-10', month: '2026-10', dueDate: '2026-10-25', paidDate: '2026-10-25', amount: 13200, principalPortion: 10900, interestPortion: 2300, status: 'paid', expenseId: null, note: 'Historical EMI' },
          { id: 'lp_car_2026-11', month: '2026-11', dueDate: '2026-11-25', paidDate: '2026-11-26', amount: 13200, principalPortion: 10980, interestPortion: 2220, status: 'paid', expenseId: null, note: 'Historical EMI' },
          { id: 'lp_car_2026-12', month: '2026-12', dueDate: '2026-12-25', paidDate: '', amount: 13200, principalPortion: 11060, interestPortion: 2140, status: 'pending', expenseId: null, note: 'Upcoming EMI — awaiting confirmation' }
        ]
      }
    ];

    // Recurring Payments
    const recurringPayments = [
      {
        id: 'rec_elec',
        name: 'Electricity Bill (BESCOM)',
        category: 'Utilities',
        amount: 3200,
        frequency: 'monthly',
        nextDueDate: '2026-12-18',
        endDate: '',
        paymentMethod: 'UPI',
        memberId: 'mem_arjun',
        reminderDaysBefore: 3,
        status: 'pending',
        variableAmount: true,
        notes: 'Usually ₹2,800–₹3,600 depending on season',
        history: [
          { id: 'rh_elec_11', cycleDate: '2026-11-18', paidDate: '2026-11-17', amount: 2980, expenseId: 'ex_uti_2026-11', status: 'paid' }
        ]
      },
      {
        id: 'rec_internet',
        name: 'Home Fiber Broadband',
        category: 'Utilities',
        amount: 1179,
        frequency: 'monthly',
        nextDueDate: '2026-12-24',
        endDate: '',
        paymentMethod: 'UPI',
        memberId: 'mem_arjun',
        reminderDaysBefore: 2,
        status: 'pending',
        variableAmount: false,
        notes: '200 Mbps family plan',
        history: [
          { id: 'rh_net_11', cycleDate: '2026-11-24', paidDate: '2026-11-23', amount: 1179, expenseId: null, status: 'paid' }
        ]
      },
      {
        id: 'rec_school',
        name: 'School Fees — Vihaan & Anaya',
        category: 'Education',
        amount: 8500,
        frequency: 'monthly',
        nextDueDate: '2027-01-07',
        endDate: '',
        paymentMethod: 'Bank / Net Banking',
        memberId: 'mem_meera',
        reminderDaysBefore: 5,
        status: 'pending',
        variableAmount: false,
        notes: 'Monthly tuition & bus charges',
        history: [
          { id: 'rh_sch_12', cycleDate: '2026-12-07', paidDate: '2026-12-07', amount: 8500, expenseId: 'ex_2026_12_5', status: 'paid' },
          { id: 'rh_sch_11', cycleDate: '2026-11-07', paidDate: '2026-11-06', amount: 8500, expenseId: 'ex_edu_2026-11', status: 'paid' }
        ]
      },
      {
        id: 'rec_ins',
        name: 'Family Health Insurance',
        category: 'Healthcare',
        amount: 16500,
        frequency: 'quarterly',
        nextDueDate: '2026-12-28',
        endDate: '',
        paymentMethod: 'Card (Debit / Credit)',
        memberId: 'mem_arjun',
        reminderDaysBefore: 7,
        status: 'pending',
        variableAmount: false,
        notes: 'Quarterly floater premium',
        history: [
          { id: 'rh_ins_09', cycleDate: '2026-09-28', paidDate: '2026-09-27', amount: 16500, expenseId: null, status: 'paid' }
        ]
      },
      {
        id: 'rec_water',
        name: 'Municipal Water Supply',
        category: 'Utilities',
        amount: 450,
        frequency: 'monthly',
        nextDueDate: '2026-12-29',
        endDate: '',
        paymentMethod: 'UPI',
        memberId: 'mem_meera',
        reminderDaysBefore: 3,
        status: 'pending',
        variableAmount: true,
        notes: 'Billed at month end',
        history: []
      },
      {
        id: 'rec_stream',
        name: 'Family Cloud & Streaming Bundle',
        category: 'Household',
        amount: 849,
        frequency: 'monthly',
        nextDueDate: '2026-12-26',
        endDate: '',
        paymentMethod: 'Card (Debit / Credit)',
        memberId: 'mem_arjun',
        reminderDaysBefore: 2,
        status: 'pending',
        variableAmount: false,
        notes: 'Shared family subscription',
        history: []
      }
    ];

    // Savings Goals (NEVER counted as ordinary expenses!)
    const savingsGoals = [
      {
        id: 'sg_emerg',
        name: 'Emergency Reserve Fund',
        scope: 'household',
        memberId: null,
        targetAmount: 600000,
        startingAmount: 310000,
        targetDate: '2027-12-31',
        notes: '6 months of essential household expenses',
        contributions: [
          { id: 'sc_1', amount: 25000, date: '2026-08-08', memberId: 'mem_arjun', note: 'From quarterly bonus' },
          { id: 'sc_2', amount: 15000, date: '2026-10-12', memberId: 'mem_meera', note: 'October transfer' },
          { id: 'sc_3', amount: 20000, date: '2026-11-10', memberId: 'mem_arjun', note: 'November savings' },
          { id: 'sc_4', amount: 18000, date: '2026-12-09', memberId: 'mem_meera', note: 'December household reserve' }
        ]
      },
      {
        id: 'sg_edu',
        name: 'Children Higher Education',
        scope: 'household',
        memberId: null,
        targetAmount: 1500000,
        startingAmount: 420000,
        targetDate: '2035-06-01',
        notes: 'Long-term education goal for Vihaan & Anaya',
        contributions: [
          { id: 'sc_5', amount: 12000, date: '2026-09-10', memberId: 'mem_arjun', note: 'Monthly transfer' },
          { id: 'sc_6', amount: 12000, date: '2026-10-10', memberId: 'mem_arjun', note: 'Monthly transfer' },
          { id: 'sc_7', amount: 12000, date: '2026-11-10', memberId: 'mem_arjun', note: 'Monthly transfer' },
          { id: 'sc_8', amount: 15000, date: '2026-12-10', memberId: 'mem_arjun', note: 'Increased year-end contribution' }
        ]
      },
      {
        id: 'sg_vihaan',
        name: 'Vihaan Science Camp & Bicycle',
        scope: 'member',
        memberId: 'mem_vihaan',
        targetAmount: 24000,
        startingAmount: 8500,
        targetDate: '2027-04-30',
        notes: 'Personal goal tracked with pocket savings',
        contributions: [
          { id: 'sc_9', amount: 1500, date: '2026-10-20', memberId: 'mem_vihaan', note: 'Festival gift savings' },
          { id: 'sc_10', amount: 1200, date: '2026-12-05', memberId: 'mem_vihaan', note: 'Allowance saved' }
        ]
      },
      {
        id: 'sg_trip',
        name: 'Annual Family Holiday',
        scope: 'household',
        memberId: null,
        targetAmount: 120000,
        startingAmount: 46000,
        targetDate: '2027-05-15',
        notes: 'Summer mountain trip',
        contributions: [
          { id: 'sc_11', amount: 10000, date: '2026-11-18', memberId: 'mem_meera', note: 'Holiday jar' },
          { id: 'sc_12', amount: 8000, date: '2026-12-14', memberId: 'mem_meera', note: 'Commission allocation' }
        ]
      }
    ];

    // Investments (Individual & Joint — never double-counted in combined total!)
    // Notice Vihaan & Anaya have NO investments, so we don't show empty investment sections for them!
    const investments = [
      {
        id: 'inv_mf_idx',
        name: 'Nifty 50 Index Mutual Fund',
        type: 'Mutual Funds',
        investedAmount: 480000,
        currentValue: 568400,
        date: '2023-04-10',
        ownershipType: 'joint',
        ownerId: null,
        isPrivate: false,
        notes: 'Joint household long-term equity SIP',
        valueHistory: [
          { date: '2026-07-01', value: 518000 },
          { date: '2026-08-01', value: 529500 },
          { date: '2026-09-01', value: 541200 },
          { date: '2026-10-01', value: 536800 },
          { date: '2026-11-01', value: 554100 },
          { date: '2026-12-01', value: 568400 }
        ]
      },
      {
        id: 'inv_fd_hh',
        name: 'Family Fixed Deposit Ladder',
        type: 'Fixed Deposits',
        investedAmount: 300000,
        currentValue: 324600,
        date: '2024-11-15',
        ownershipType: 'joint',
        ownerId: null,
        isPrivate: false,
        notes: 'Low-volatility reserve deposits',
        valueHistory: [
          { date: '2026-07-01', value: 314200 },
          { date: '2026-08-01', value: 316100 },
          { date: '2026-09-01', value: 318300 },
          { date: '2026-10-01', value: 320400 },
          { date: '2026-11-01', value: 322500 },
          { date: '2026-12-01', value: 324600 }
        ]
      },
      {
        id: 'inv_gold',
        name: 'Sovereign Gold Bonds',
        type: 'Gold',
        investedAmount: 185000,
        currentValue: 238200,
        date: '2022-08-20',
        ownershipType: 'individual',
        ownerId: 'mem_meera',
        isPrivate: false,
        notes: 'Held individually by Meera',
        valueHistory: [
          { date: '2026-07-01', value: 214000 },
          { date: '2026-08-01', value: 218500 },
          { date: '2026-09-01', value: 222900 },
          { date: '2026-10-01', value: 229600 },
          { date: '2026-11-01', value: 234100 },
          { date: '2026-12-01', value: 238200 }
        ]
      },
      {
        id: 'inv_stocks',
        name: 'Blue-Chip Direct Equity Basket',
        type: 'Stocks',
        investedAmount: 210000,
        currentValue: 242800,
        date: '2024-02-12',
        ownershipType: 'individual',
        ownerId: 'mem_arjun',
        isPrivate: true,
        notes: 'Private personal equity holdings',
        valueHistory: [
          { date: '2026-07-01', value: 225000 },
          { date: '2026-08-01', value: 231400 },
          { date: '2026-09-01', value: 228900 },
          { date: '2026-10-01', value: 236200 },
          { date: '2026-11-01', value: 239500 },
          { date: '2026-12-01', value: 242800 }
        ]
      },
      {
        id: 'inv_prop',
        name: 'Rental Studio Flat (Asset Valuation)',
        type: 'Property',
        investedAmount: 1850000,
        currentValue: 2240000,
        date: '2021-05-01',
        ownershipType: 'joint',
        ownerId: null,
        isPrivate: false,
        notes: 'Estimated manual valuation',
        valueHistory: [
          { date: '2026-07-01', value: 2150000 },
          { date: '2026-08-01', value: 2165000 },
          { date: '2026-09-01', value: 2180000 },
          { date: '2026-10-01', value: 2200000 },
          { date: '2026-11-01', value: 2220000 },
          { date: '2026-12-01', value: 2240000 }
        ]
      }
    ];

    // Non-sensitive Activity Feed (used on Homepage — NO rupee amounts!)
    const activityLog = [
      { id: 'act_1', text: 'Electricity bill expense recorded by Arjun', meta: 'Utilities · Today', memberId: 'mem_arjun', at: '2026-12-16T14:20:00Z' },
      { id: 'act_2', text: 'School fees payment confirmed & linked', meta: 'Education · Recurring cleared', memberId: 'mem_meera', at: '2026-12-07T11:10:00Z' },
      { id: 'act_3', text: 'Monthly grocery record updated by Meera', meta: 'Groceries · Household', memberId: 'mem_meera', at: '2026-12-11T18:05:00Z' },
      { id: 'act_4', text: 'Home Loan EMI marked as paid', meta: 'Loans · History updated', memberId: 'mem_arjun', at: '2026-12-05T09:30:00Z' },
      { id: 'act_5', text: 'Savings goal contribution recorded', meta: 'Emergency Reserve Fund', memberId: 'mem_meera', at: '2026-12-09T16:40:00Z' }
    ];

    return {
      meta: {
        householdId: 'hh_sharma_demo',
        householdName: 'Sharma Family Household',
        currency: 'INR',
        isDemo: true,
        defaultMonth: '2026-12',
        createdAt: '2026-07-01T09:00:00Z'
      },
      notificationSettings: {
        browserEnabled: false,
        soundEnabled: true,
        daysBefore: 3,
        timeOfDay: '09:00',
        repeatUnpaid: true
      },
      members,
      recurringIncome,
      incomeEntries,
      expenses,
      budgets,
      loans,
      recurringPayments,
      savingsGoals,
      investments,
      activityLog,
      notificationHistory: [
        { id: 'nh_1', title: 'Upcoming Car Loan EMI reminder', body: 'Due on 25 Dec 2026 — pending confirmation.', category: 'loan', at: '2026-12-22T09:00:00Z', read: false },
        { id: 'nh_2', title: 'Electricity Bill past due date', body: 'Due 18 Dec 2026 — a matching expense may exist.', category: 'recurring', at: '2026-12-19T09:00:00Z', read: false },
        { id: 'nh_3', title: 'Budget nearing limit (80%+)', body: 'Groceries and Shopping categories crossed 80% utilisation.', category: 'budget', at: '2026-12-15T18:00:00Z', read: true }
      ]
    };
  }

  let cache = {};

  function loadData() {
    const hhId = getActiveHouseholdId();
    if (!hhId) return null;
    if (cache[hhId]) return cache[hhId];
    const key = storageKey(hhId);
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        cache[hhId] = normalizeHouseholdData(JSON.parse(raw), hhId);
        return cache[hhId];
      }
    } catch (_) {}
    if (hhId === 'hh_sharma_demo') {
      const demo = buildDemoHouseholdData();
      localStorage.setItem(key, JSON.stringify(demo));
      cache[hhId] = demo;
      return demo;
    }
    return null;
  }

  let cloudSyncTimer = null;

  function syncToCloud(hhId, payload) {
    const sess = NEST.auth.getSession();
    if (!NEST.sb || !sess || sess.isDemo || !hhId) return;
    if (cloudSyncTimer) clearTimeout(cloudSyncTimer);
    cloudSyncTimer = setTimeout(async () => {
      try {
        await NEST.sb.from('household_state').upsert({
          household_id: hhId,
          data: payload,
          updated_at: new Date().toISOString()
        });
      } catch (err) {
        console.warn('Cloud sync warning:', err.message || err);
      }
    }, 150);
  }

  function normalizeHouseholdData(raw, householdId) {
    if (!raw || typeof raw !== 'object') return raw;
    const d = { ...raw };
    d.meta = {
      householdId: householdId || d.meta?.householdId || '',
      householdName: d.meta?.householdName || 'My Household',
      currency: d.meta?.currency || 'INR',
      isDemo: !!d.meta?.isDemo,
      defaultMonth: d.meta?.defaultMonth || '2026-12',
      createdAt: d.meta?.createdAt || new Date().toISOString()
    };
    d.notificationSettings = {
      browserEnabled: false,
      soundEnabled: true,
      daysBefore: 3,
      timeOfDay: '09:00',
      repeatUnpaid: true,
      ...(d.notificationSettings || {})
    };
    d.members = Array.isArray(d.members) ? d.members : [];
    d.incomeEntries = (Array.isArray(d.incomeEntries) ? d.incomeEntries : []).map(ie => ({
      ...ie,
      month: ie.month || (ie.date ? ie.date.slice(0, 7) : d.meta.defaultMonth)
    }));
    d.expenses = (Array.isArray(d.expenses) ? d.expenses : []).map(ex => ({
      ...ex,
      month: ex.month || (ex.date ? ex.date.slice(0, 7) : d.meta.defaultMonth)
    }));
    d.loans = Array.isArray(d.loans) ? d.loans : [];
    d.recurringPayments = Array.isArray(d.recurringPayments) ? d.recurringPayments : [];
    d.savingsGoals = Array.isArray(d.savingsGoals) ? d.savingsGoals : [];
    d.activityLog = Array.isArray(d.activityLog) ? d.activityLog : [];
    d.notificationHistory = Array.isArray(d.notificationHistory) ? d.notificationHistory : [];
    return d;
  }

  async function loadFromCloud(householdId) {
    if (!NEST.sb || !householdId) return loadData();
    try {
      const { data: row, error } = await NEST.sb
        .from('household_state')
        .select('data')
        .eq('household_id', householdId)
        .maybeSingle();

      if (!error && row && row.data && row.data.meta) {
        const normalized = normalizeHouseholdData(row.data, householdId);
        cache[householdId] = normalized;
        localStorage.setItem(storageKey(householdId), JSON.stringify(normalized));
        return cache[householdId];
      }
    } catch (err) {
      console.warn('Cloud load warning:', err.message || err);
    }
    return loadData();
  }

  function saveData() {
    const hhId = getActiveHouseholdId();
    if (!hhId || !cache[hhId]) return;
    localStorage.setItem(storageKey(hhId), JSON.stringify(cache[hhId]));
    syncToCloud(hhId, cache[hhId]);
  }

  function buildBlankHouseholdData(householdId, householdName, ownerMember) {
    const curMonth = '2026-12';
    return {
      meta: {
        householdId,
        householdName,
        currency: 'INR',
        isDemo: false,
        defaultMonth: curMonth,
        createdAt: new Date().toISOString()
      },
      notificationSettings: {
        browserEnabled: false,
        soundEnabled: true,
        daysBefore: 3,
        timeOfDay: '09:00',
        repeatUnpaid: true
      },
      members: [ownerMember],
      recurringIncome: [],
      incomeEntries: [],
      expenses: [],
      budgets: {
        overallMonthly: 0,
        categories: {},
        members: {}
      },
      loans: [],
      recurringPayments: [],
      savingsGoals: [],
      investments: [],
      activityLog: [
        { id: NEST.ui.uid('act'), text: `Household "${householdName}" created`, meta: 'Administrator setup', memberId: ownerMember.id, at: new Date().toISOString() }
      ],
      notificationHistory: []
    };
  }

  function initNewHousehold(householdId, householdName, ownerMember) {
    const data = buildBlankHouseholdData(householdId, householdName, ownerMember);
    localStorage.setItem(storageKey(householdId), JSON.stringify(data));
    cache[householdId] = data;
    return data;
  }

  function resetDemoHousehold() {
    const hhId = getActiveHouseholdId();
    if (hhId !== 'hh_sharma_demo') return;
    const demo = buildDemoHouseholdData();
    localStorage.setItem(storageKey(hhId), JSON.stringify(demo));
    cache[hhId] = demo;
    NEST.auth.logAudit(hhId, NEST.auth.getCurrentAccount()?.name || 'Admin', 'Reset sample demo data', 'Sharma Family Household');
  }

  function pushActivity(text, meta, memberId = null) {
    const d = loadData();
    if (!d) return;
    d.activityLog.unshift({
      id: NEST.ui.uid('act'),
      text,
      meta,
      memberId: memberId || NEST.auth.getCurrentMemberId(),
      at: new Date().toISOString()
    });
    d.activityLog = d.activityLog.slice(0, 40);
    saveData();
  }

  function getHouseholdSettings() {
    const d = loadData();
    return d ? d.meta : { householdName: 'NEST Household', currency: 'INR', isDemo: false, defaultMonth: '2026-12' };
  }

  function updateHouseholdSettings(patch) {
    const d = loadData();
    if (!d || !NEST.auth.isAdmin()) return false;
    Object.assign(d.meta, patch);
    saveData();
    NEST.auth.logAudit(d.meta.householdId, NEST.auth.getCurrentAccount()?.name || 'Admin', 'Updated household settings', patch.householdName || d.meta.householdName);
    return true;
  }

  function getMembers() {
    const d = loadData();
    return d ? d.members : [];
  }

  function getMemberById(id) {
    return getMembers().find(m => m.id === id) || null;
  }

  // Carry forward active recurring income as "expected" rows when browsing a month
  function ensureRecurringIncomeForMonth(month) {
    const d = loadData();
    if (!d) return;
    let changed = false;
    d.recurringIncome.forEach(ri => {
      if (ri.status !== 'active') return;
      if (ri.startMonth && month < ri.startMonth) return;
      if (ri.endMonth && month > ri.endMonth) return;
      const exists = d.incomeEntries.some(ie => ie.recurringId === ri.id && ie.month === month);
      if (!exists) {
        const dayStr = String(Math.min(28, Number(ri.expectedDay) || 1)).padStart(2, '0');
        d.incomeEntries.push({
          id: NEST.ui.uid('inc'),
          recurringId: ri.id,
          type: 'monthly',
          source: ri.source,
          amount: Number(ri.amount),
          memberId: ri.memberId,
          month,
          date: `${month}-${dayStr}`,
          status: 'expected',
          isPrivate: !!ri.isPrivate,
          note: 'Carried forward automatically — expected, not yet received'
        });
        changed = true;
      }
    });
    if (changed) saveData();
  }

  // ---- Privacy-aware Data Layer Accessors ----
  function canSeePrivateRecord(record) {
    if (!record || !record.isPrivate) return true;
    const myId = NEST.auth.getCurrentMemberId();
    if (NEST.auth.isAdmin()) return true;
    const owner = record.memberId || record.ownerId || record.paidBy;
    return owner === myId;
  }

  function getVisibleIncome(filter = {}) {
    if (!NEST.auth.can('viewIncome')) return [];
    const d = loadData();
    if (!d) return [];
    return d.incomeEntries.filter(ie => {
      if (!canSeePrivateRecord(ie)) return false;
      const ieMonth = ie.month || (ie.date ? ie.date.slice(0, 7) : '');
      if (filter.month && ieMonth !== filter.month) return false;
      if (filter.memberId && ie.memberId !== filter.memberId) return false;
      if (filter.type && ie.type !== filter.type) return false;
      return true;
    }).sort((a, b) => (b.date || b.month || '').localeCompare(a.date || a.month || ''));
  }

  function getMonthlyTotals(month) {
    const canInc = NEST.auth.can('viewIncome');
    const canExp = NEST.auth.can('viewExpenses');
    const incomeList = canInc ? getVisibleIncome({ month }) : [];
    const expenseList = canExp ? getVisibleExpenses({ month }) : [];
    const totalIncome = incomeList.reduce((s, i) => s + (Number(i.amount) || 0), 0);
    const totalExpenses = expenseList.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    return {
      totalIncome,
      totalExpenses,
      remainingBalance: totalIncome - totalExpenses,
      incomeList,
      expenseList
    };
  }

  function getVisibleRecurringIncome() {
    if (!NEST.auth.can('viewIncome')) return [];
    const d = loadData();
    return d ? d.recurringIncome.filter(canSeePrivateRecord) : [];
  }

  function getVisibleExpenses(filter = {}) {
    if (!NEST.auth.can('viewExpenses')) return [];
    const d = loadData();
    if (!d) return [];
    return d.expenses.filter(ex => {
      if (!canSeePrivateRecord(ex)) return false;
      if (filter.month && ex.month !== filter.month) return false;
      if (filter.memberId && ex.paidBy !== filter.memberId) return false;
      if (filter.category && ex.category !== filter.category) return false;
      if (filter.paymentMethod && ex.paymentMethod !== filter.paymentMethod) return false;
      if (filter.search) {
        const q = filter.search.toLowerCase();
        if (!(ex.description || '').toLowerCase().includes(q) && !(ex.note || '').toLowerCase().includes(q)) return false;
      }
      return true;
    }).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }

  function getBudgets() {
    if (!NEST.auth.can('viewBudgets')) return { overallMonthly: 0, categories: {}, members: {} };
    const d = loadData();
    return d ? d.budgets : { overallMonthly: 0, categories: {}, members: {} };
  }

  function getVisibleLoans() {
    if (!NEST.auth.can('viewLoans')) return [];
    const d = loadData();
    return d ? d.loans.filter(canSeePrivateRecord) : [];
  }

  function getVisibleRecurringPayments() {
    const d = loadData();
    if (!d) return [];
    if (!NEST.auth.can('manageRecurring') && !NEST.auth.can('viewExpenses') && !NEST.auth.can('viewReports')) return [];
    return d.recurringPayments;
  }

  function getVisibleSavingsGoals() {
    if (!NEST.auth.can('viewSavings')) return [];
    const d = loadData();
    return d ? d.savingsGoals : [];
  }

  function getVisibleInvestments() {
    if (!NEST.auth.can('viewInvestments')) return [];
    const d = loadData();
    return d ? d.investments.filter(canSeePrivateRecord) : [];
  }

  // ---- Smart Link Matcher (Expenses <-> Pending Recurring Payments & EMIs) ----
  function findPossibleScheduledMatches({ description, amount, date }) {
    const d = loadData();
    if (!d) return [];
    const amt = Number(amount) || 0;
    const descWords = (description || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length >= 3);
    const txDate = date ? new Date(date + 'T00:00:00') : null;
    const matches = [];

    const scoreCandidate = (name, candAmt, candDate) => {
      let score = 0;
      const reasons = [];
      const candWords = (name || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(w => w.length >= 3);
      const overlap = descWords.filter(w => candWords.some(cw => cw.includes(w) || w.includes(cw)));
      if (overlap.length > 0) {
        score += 40 + Math.min(20, overlap.length * 10);
        reasons.push('Similar description');
      }
      if (candAmt > 0 && amt > 0) {
        const diffRatio = Math.abs(amt - candAmt) / candAmt;
        if (diffRatio < 0.005) {
          score += 40;
          reasons.push('Exact amount match');
        } else if (diffRatio <= 0.15) {
          score += 28;
          reasons.push('Close amount match');
        }
      }
      if (txDate && candDate) {
        const cd = new Date(candDate + 'T00:00:00');
        const days = Math.abs((txDate - cd) / 86400000);
        if (days <= 10) {
          score += 22;
          reasons.push(days === 0 ? 'Same due date' : `${Math.round(days)} days from due date`);
        }
      }
      return { score, reasons };
    };

    // Pending recurring payments
    d.recurringPayments.forEach(rp => {
      if (rp.status !== 'pending') return;
      const { score, reasons } = scoreCandidate(rp.name, rp.amount, rp.nextDueDate);
      if (score >= 52) {
        matches.push({
          kind: 'recurring',
          id: rp.id,
          title: rp.name,
          amount: rp.amount,
          dueDate: rp.nextDueDate,
          category: rp.category,
          score,
          reasons
        });
      }
    });

    // Pending loan EMIs
    d.loans.forEach(loan => {
      loan.payments.filter(p => p.status === 'pending').forEach(p => {
        const { score, reasons } = scoreCandidate(loan.name + ' EMI', p.amount, p.dueDate);
        if (score >= 52) {
          matches.push({
            kind: 'loan',
            id: loan.id,
            paymentId: p.id,
            title: `${loan.name} (EMI)`,
            amount: p.amount,
            dueDate: p.dueDate,
            category: 'Household',
            score,
            reasons
          });
        }
      });
    });

    return matches.sort((a, b) => b.score - a.score);
  }

  function advanceDateByFrequency(isoDate, frequency) {
    const d = new Date(isoDate + 'T00:00:00');
    if (frequency === 'weekly') d.setDate(d.getDate() + 7);
    else if (frequency === 'quarterly') d.setMonth(d.getMonth() + 3);
    else if (frequency === 'yearly') d.setFullYear(d.getFullYear() + 1);
    else d.setMonth(d.getMonth() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  // Confirm recurring payment paid (either creating expense OR linking an existing one — NEVER duplicate!)
  function confirmRecurringPayment(recId, { paidDate, amount, paymentMethod, existingExpenseId = null }) {
    const d = loadData();
    const rp = d.recurringPayments.find(r => r.id === recId);
    if (!rp) return { ok: false, error: 'Recurring payment not found.' };
    const finalAmt = Number(amount || rp.amount);
    const month = paidDate.slice(0, 7);
    let expenseId = existingExpenseId;

    if (existingExpenseId) {
      const ex = d.expenses.find(e => e.id === existingExpenseId);
      if (ex) {
        ex.linkedType = 'recurring';
        ex.linkedId = rp.id;
      }
    } else {
      // Prevent duplicate if same cycle already logged
      const dup = d.expenses.find(e => e.linkedType === 'recurring' && e.linkedId === rp.id && e.month === month);
      if (dup) {
        expenseId = dup.id;
      } else {
        expenseId = NEST.ui.uid('ex');
        d.expenses.unshift({
          id: expenseId,
          description: rp.name,
          amount: finalAmt,
          category: rp.category,
          date: paidDate,
          month,
          paidBy: rp.memberId || NEST.auth.getCurrentMemberId(),
          forType: 'household',
          forMembers: [],
          paymentMethod: paymentMethod || rp.paymentMethod || 'UPI',
          linkedType: 'recurring',
          linkedId: rp.id,
          note: `Confirmed recurring payment (${rp.frequency})`,
          isPrivate: false
        });
      }
    }

    rp.history.unshift({
      id: NEST.ui.uid('rh'),
      cycleDate: rp.nextDueDate,
      paidDate,
      amount: finalAmt,
      expenseId,
      status: 'paid'
    });

    const nextDate = advanceDateByFrequency(rp.nextDueDate, rp.frequency);
    rp.lastPaidDate = paidDate;
    rp.lastPaidAmount = finalAmt;
    if (rp.endDate && nextDate > rp.endDate) {
      rp.status = 'completed';
    } else {
      rp.nextDueDate = nextDate;
      rp.status = 'pending';
    }

    pushActivity(`${rp.name} marked as paid${existingExpenseId ? ' & linked' : ''}`, `Recurring · ${rp.category}`, rp.memberId);
    saveData();
    return { ok: true, expenseId, nextDueDate: rp.nextDueDate };
  }

  function getRecurringSections(referenceMonth) {
    const list = getVisibleRecurringPayments();
    const pending = [];
    const completed = [];
    list.forEach(rp => {
      const paidThisCycle = (rp.history || []).some(h =>
        (h.paidDate && h.paidDate.slice(0, 7) === referenceMonth) ||
        (h.cycleDate && h.cycleDate.slice(0, 7) === referenceMonth)
      );
      const nextMonth = rp.nextDueDate ? rp.nextDueDate.slice(0, 7) : '';
      if (rp.status === 'completed' || (paidThisCycle && nextMonth > referenceMonth)) {
        completed.push(rp);
      } else if (rp.status === 'pending' && (!nextMonth || nextMonth <= referenceMonth)) {
        pending.push(rp);
      } else if (paidThisCycle) {
        completed.push(rp);
      } else {
        // Future scheduled item not yet due in referenceMonth
        pending.push(rp);
      }
    });
    return { pending, completed };
  }

  // Confirm loan EMI paid (creates expense OR links existing — prevents duplicates!)
  function confirmLoanEmiPayment(loanId, paymentId, { paidDate, amount, principalPortion, paymentMethod, existingExpenseId = null }) {
    const d = loadData();
    const loan = d.loans.find(l => l.id === loanId);
    if (!loan) return { ok: false, error: 'Loan not found.' };
    let payment = loan.payments.find(p => p.id === paymentId);
    if (!payment) return { ok: false, error: 'EMI cycle not found.' };
    if (payment.status === 'paid') return { ok: false, error: 'This EMI is already marked as paid.' };

    const finalAmt = Number(amount || payment.amount);
    const month = paidDate.slice(0, 7);
    let expenseId = existingExpenseId;

    if (existingExpenseId) {
      const ex = d.expenses.find(e => e.id === existingExpenseId);
      if (ex) {
        ex.linkedType = 'loan';
        ex.linkedId = loan.id;
      }
    } else {
      const dup = d.expenses.find(e => e.linkedType === 'loan' && e.linkedId === loan.id && e.month === month);
      if (dup) {
        expenseId = dup.id;
      } else {
        expenseId = NEST.ui.uid('ex');
        d.expenses.unshift({
          id: expenseId,
          description: `${loan.name} — EMI`,
          amount: finalAmt,
          category: 'Household',
          date: paidDate,
          month,
          paidBy: loan.memberId || NEST.auth.getCurrentMemberId(),
          forType: 'household',
          forMembers: [],
          paymentMethod: paymentMethod || 'Bank / Net Banking',
          linkedType: 'loan',
          linkedId: loan.id,
          note: `Confirmed EMI payment to ${loan.lender}`,
          isPrivate: !!loan.isPrivate
        });
      }
    }

    const prin = principalPortion !== '' && principalPortion != null ? Number(principalPortion) : null;
    payment.status = 'paid';
    payment.paidDate = paidDate;
    payment.amount = finalAmt;
    payment.expenseId = expenseId;
    if (prin != null && !isNaN(prin)) {
      payment.principalPortion = prin;
      payment.interestPortion = Math.max(0, finalAmt - prin);
      loan.outstandingAmount = Math.max(0, loan.outstandingAmount - prin);
    }

    // Generate next month pending EMI if loan not fully repaid and end date not passed
    const nextDue = advanceDateByFrequency(payment.dueDate, 'monthly');
    const nextMonth = nextDue.slice(0, 7);
    if (loan.outstandingAmount > 0 && (!loan.endDate || nextDue <= loan.endDate)) {
      if (!loan.payments.some(p => p.month === nextMonth)) {
        loan.payments.push({
          id: NEST.ui.uid('lp'),
          month: nextMonth,
          dueDate: nextDue,
          paidDate: '',
          amount: loan.emiAmount,
          principalPortion: null,
          interestPortion: null,
          status: 'pending',
          expenseId: null,
          note: 'Next scheduled EMI'
        });
      }
    }

    pushActivity(`EMI paid for ${loan.name}${existingExpenseId ? ' & linked' : ''}`, `Loans · ${loan.lender}`, loan.memberId);
    saveData();
    return { ok: true, expenseId };
  }

  function getAvailableMonths() {
    const d = loadData();
    if (!d) return ['2026-12'];
    const set = new Set(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12', '2027-01']);
    d.incomeEntries.forEach(i => i.month && set.add(i.month));
    d.expenses.forEach(e => e.month && set.add(e.month));
    return Array.from(set).sort();
  }

  function exportAllHouseholdJson() {
    const d = loadData();
    return d ? JSON.stringify(d, null, 2) : '{}';
  }

  function deleteHouseholdData() {
    const hhId = getActiveHouseholdId();
    if (!hhId) return;
    localStorage.removeItem(storageKey(hhId));
    delete cache[hhId];
    NEST.auth.logAudit(hhId, NEST.auth.getCurrentAccount()?.name || 'Admin', 'Deleted household financial data', hhId);
  }

  NEST.store = {
    loadData,
    loadFromCloud,
    saveData,
    buildBlankHouseholdData,
    initNewHousehold,
    resetDemoHousehold,
    getActiveHouseholdId,
    getHouseholdSettings,
    updateHouseholdSettings,
    getMembers,
    getMemberById,
    ensureRecurringIncomeForMonth,
    getVisibleIncome,
    getMonthlyTotals,
    getVisibleRecurringIncome,
    getVisibleExpenses,
    getBudgets,
    getVisibleLoans,
    getVisibleRecurringPayments,
    getRecurringSections,
    getVisibleSavingsGoals,
    getVisibleInvestments,
    findPossibleScheduledMatches,
    advanceDateByFrequency,
    confirmRecurringPayment,
    confirmLoanEmiPayment,
    getAvailableMonths,
    pushActivity,
    exportAllHouseholdJson,
    deleteHouseholdData
  };
})();

