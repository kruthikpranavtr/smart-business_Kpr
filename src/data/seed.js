// Start data of the demo businesses.
// mockData.js holds the hand-written records. This file adds the records of the other businesses,
// a sales, expense and attendance history, and moves all dates so that the demo always ends today.

import * as base from './mockData.js';
import { addDays, attendanceByPerson, daysBetween, toDay } from '../utils/metrics.js';

export * from './mockData.js';

// Raise this number whenever the start data changes: visitors then get the new demo records.
export const SEED_VERSION = 3;

export const DEMO_ORG_KEYS = ['org-001', 'org-002', 'org-003', 'org-004', 'org-005',
  'smr-cmp-0001', 'smr-cmp-0002', 'smr-cmp-0003', 'smr-cmp-0004', 'smr-cmp-0005', 'system', 'smartora_platform'];

const WRITTEN_ON = '2026-09-22'; // the day the hand-written records describe
const TODAY = toDay();
const SHIFT = Math.max(0, daysBetween(WRITTEN_ON, TODAY));
const DATE = /^\d{4}-\d{2}-\d{2}(?=$|T)/;

/** Moves every date inside the records by the same number of days */
export const fresh = value => {
  if (typeof value === 'string') return DATE.test(value) ? addDays(value.slice(0, 10), SHIFT) + value.slice(10) : value;
  if (Array.isArray(value)) return value.map(fresh);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fresh(v)]));
  return value;
};

// The same numbers on every computer: a small seeded generator
const generator = seed => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (random, list) => list[Math.floor(random() * list.length)];
const between = (random, low, high) => low + Math.floor(random() * (high - low + 1));
const weekday = day => new Date(`${day}T12:00:00`).getDay();

const HISTORY_DAYS = 184;
const historyDays = (from = HISTORY_DAYS, to = 1) => Array.from({ length: from - to + 1 }, (_, i) => addDays(TODAY, i - from));

// ---------------------------------------------------------------- ABC Retail Store (org-004)
const shopHistory = () => {
  const random = generator(4004);
  const products = base.INITIAL_PRODUCTS;
  const businessCustomers = base.INITIAL_CUSTOMERS.slice(0, 8);
  const homes = base.INITIAL_CUSTOMERS.slice(8);
  const rows = [];
  historyDays(HISTORY_DAYS, 0).forEach((date, dayIndex) => {
    const busy = [1.5, 0.85, 0.9, 0.95, 1, 1.15, 1.45][weekday(date)] * (0.85 + dayIndex / HISTORY_DAYS * 0.3);
    // The counters: one line a day with what each category brought in
    const items = products.filter(() => random() < 0.6).map(p => ({
      productId: p.id, name: p.name, category: p.category, price: p.price,
      quantity: Math.max(1, Math.round(between(random, 2, 6) * busy))
    }));
    rows.push(sale('org-004', `ORD-C${date.slice(2).replaceAll('-', '')}`, date, 'Walk-in customers', `Counter sales of the day (${items.length} products)`, items, pick(random, ['UPI / PhonePe', 'Cash', 'Credit Card'])));
    // A home delivery or a business order
    if (random() < 0.55) {
      const big = random() < 0.35;
      const customer = pick(random, big ? businessCustomers : homes);
      const list = Array.from({ length: between(random, 1, 3) }, () => pick(random, products))
        .map(p => ({ productId: p.id, name: p.name, category: p.category, price: p.price, quantity: big ? between(random, 8, 24) : between(random, 1, 4) }));
      rows.push(sale('org-004', `ORD-B${date.slice(2).replaceAll('-', '')}`, date, customer.name, list.map(i => `${i.name} x ${i.quantity}`).join(', '), list, big ? 'Corporate Wire' : 'UPI / PhonePe'));
    }
  });
  return rows;
};

const sale = (orgId, id, date, customer, product, items, paymentMethod) => ({
  id, orgId, date, customer, product, items, paymentMethod, status: 'Completed',
  amount: items.reduce((t, i) => t + i.quantity * i.price, 0)
});

const itemsOfShopOrders = base.INITIAL_SALES.filter(s => s.orgId === 'org-004').map(s => ({ ...s, category: 'Groceries & Staples' }));

// ---------------------------------------------------------------- the other businesses
const simpleHistory = (orgId, prefix, seed, perWeek, makeSale) => {
  const random = generator(seed);
  return historyDays(HISTORY_DAYS, 15).filter(() => random() < perWeek / 7).map((date, i) => {
    const [customer, product, category, low, high, paymentMethod] = makeSale(random);
    return { id: `${prefix}${String(i + 1).padStart(3, '0')}`, orgId, date, customer, product, category, amount: Math.round(between(random, low, high) / 100) * 100, status: 'Completed', paymentMethod };
  });
};

const TECH_CLIENTS = ['NexaCorp Global', 'Zenith Fintech Labs', 'Horizon Data Systems', 'CloudScale Co-Working', 'Indus Creative Studio', 'Medline Health Apps'];
const TECH_SERVICES = [['Cloud migration, monthly milestone', 'Cloud Services', 60000, 160000], ['DevOps engineering sprint', 'Engineering', 45000, 95000], ['Security review', 'Security', 25000, 60000], ['Support and maintenance', 'Support', 15000, 40000]];
const techSales = simpleHistory('org-001', 'ORD-T', 1001, 1.4, random => {
  const [product, category, low, high] = pick(random, TECH_SERVICES);
  return [pick(random, TECH_CLIENTS), product, category, low, high, 'Bank Transfer'];
});

const kitchenDays = (() => {
  const random = generator(2002);
  return historyDays(HISTORY_DAYS, 0).flatMap(date => {
    const busy = [1.4, 0.75, 0.8, 0.9, 1, 1.3, 1.5][weekday(date)];
    const row = (code, product, category, low, high, paymentMethod) => ({
      id: `ORD-${code}${date.slice(2).replaceAll('-', '')}`, orgId: 'org-002', date, customer: code === 'D' ? 'Dining guests' : 'Online orders',
      product, category, amount: Math.round(between(random, low, high) * busy / 10) * 10, status: 'Completed', paymentMethod
    });
    return [row('D', 'Table service of the day', 'Dine-in', 5200, 8400, 'UPI / GPay'), row('O', 'Delivery orders of the day', 'Delivery', 1800, 3600, 'Bank Settlement')];
  });
})();

const clinicDays = (() => {
  const random = generator(5005);
  return historyDays(HISTORY_DAYS, 0).filter(d => weekday(d) !== 0).map(date => ({
    id: `ORD-K${date.slice(2).replaceAll('-', '')}`, orgId: 'org-005', date, customer: 'Patients of the day',
    product: 'Consultations, tests and pharmacy', category: pick(random, ['Consultations', 'Consultations', 'Lab tests', 'Pharmacy']),
    amount: between(random, 210, 390) * 100, status: 'Completed', paymentMethod: pick(random, ['UPI / GPay', 'Credit Card', 'Cash'])
  }));
})();

export const INITIAL_SALES = [
  ...fresh([...base.INITIAL_SALES.filter(s => s.orgId !== 'org-004'), ...itemsOfShopOrders]),
  ...shopHistory(), ...techSales, ...kitchenDays, ...clinicDays
].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

// Monthly costs of the last five months, before the hand-written ones
const MONTHLY_COSTS = {
  'org-001': [['Office rent, Whitefield', 'Rent', 65000], ['Team salaries', 'Salary', 120000], ['Cloud servers and software', 'Other', 42000], ['Electricity and internet', 'Electricity', 9500]],
  'org-002': [['Restaurant rent, Bandra', 'Rent', 70000], ['Kitchen and service salaries', 'Salary', 88000], ['Vegetables, dairy and coffee', 'Maintenance', 62000], ['Gas and electricity', 'Electricity', 16500]],
  'org-003': [['Lab equipment and supplies', 'Maintenance', 45000], ['Faculty and staff salaries', 'Salary', 310000], ['Electricity and water', 'Electricity', 38000], ['Campus bus fuel', 'Transport', 27000]],
  'org-004': [['Store rent, Indiranagar', 'Rent', 85000], ['Store staff salaries', 'Salary', 145000], ['Electricity and cold storage', 'Electricity', 24500], ['Delivery van fuel', 'Transport', 9200]],
  'org-005': [['Clinic rent, T. Nagar', 'Rent', 90000], ['Doctors and nurses', 'Salary', 260000], ['Medical supplies', 'Maintenance', 54000], ['Electricity', 'Electricity', 17500]]
};
const costHistory = () => {
  const random = generator(77);
  const rows = [];
  for (const [orgId, costs] of Object.entries(MONTHLY_COSTS)) {
    const first = orgId === 'org-004' ? 1 : 0; // the shop has its own hand-written latest month
    for (let month = first; month < 6; month += 1) {
      costs.forEach(([title, category, amount], i) => rows.push({
        id: `EXP-M${orgId.slice(-1)}${month}${i}`, orgId, title, category, status: 'Paid',
        amount: category === 'Rent' || category === 'Salary' ? amount : Math.round(amount * (0.85 + random() * 0.3) / 100) * 100,
        date: addDays(TODAY, -21 + i * 2 - month * 30), paymentRef: `PAY-${orgId.slice(-1)}${month}${i}`
      }));
    }
  }
  return rows;
};
export const INITIAL_EXPENSES = [...fresh(base.INITIAL_EXPENSES), ...costHistory()].sort((a, b) => (a.date < b.date ? 1 : -1));

const customer = (orgId, id, name, contactPerson, city, orders, totalSpent, status) => ({
  id, orgId, name, contactPerson, email: `${id.toLowerCase()}@example.com`, phone: '+91 90000 00000', city, orders, totalSpent, status, joinedDate: '2025-06-10'
});
export const INITIAL_CUSTOMERS = [
  ...base.INITIAL_CUSTOMERS,
  customer('org-001', 'CUST-T01', 'NexaCorp Global', 'Vikramaditya Hegde', 'Bengaluru', 9, 1240000, 'VIP Enterprise'),
  customer('org-001', 'CUST-T02', 'Zenith Fintech Labs', 'Neha Rao', 'Bengaluru', 7, 860000, 'VIP Enterprise'),
  customer('org-001', 'CUST-T03', 'Horizon Data Systems', 'Imran Shaikh', 'Hyderabad', 5, 455000, 'Gold Member'),
  customer('org-001', 'CUST-T04', 'CloudScale Co-Working', 'Reema Das', 'Bengaluru', 4, 210000, 'Gold Member'),
  customer('org-001', 'CUST-T05', 'Indus Creative Studio', 'Arjun Nair', 'Kochi', 3, 98000, 'Silver Member'),
  customer('org-001', 'CUST-T06', 'Medline Health Apps', 'Dr. Leela Menon', 'Chennai', 2, 74000, 'Regular'),
  customer('org-005', 'PAT-01', 'Meenakshi R.', 'Self', 'Chennai', 4, 6200, 'Regular'),
  customer('org-005', 'PAT-02', 'Joseph Kurian', 'Self', 'Chennai', 2, 3400, 'Regular'),
  customer('org-005', 'PAT-03', 'Fathima Begum', 'Self', 'Chennai', 6, 11800, 'Regular'),
  customer('org-005', 'PAT-04', 'Karthik Subbu', 'Self', 'Chennai', 1, 900, 'Regular'),
  customer('org-005', 'PAT-05', 'Annapoorani S.', 'Self', 'Chennai', 3, 4700, 'Regular')
];

const worker = (orgId, id, name, department, role, salary) => ({
  id, orgId, name, department, role, tasks: 0, performance: 'Good', status: 'Active', salary: `₹${salary.toLocaleString('en-IN')}/mo`, joined: '2024-06-01'
});
const MORE_EMPLOYEES = [
  worker('org-001', 'EMP-T01', 'Rahul Verma', 'Enterprise Sales & Accounts', 'Head of Sales', 85000),
  worker('org-001', 'EMP-T02', 'Rohan Mehta', 'Enterprise Sales & Accounts', 'Senior Sales Associate', 48000),
  worker('org-001', 'EMP-T03', 'Priya Sundaram', 'Cloud Engineering & DevOps', 'Engineering Manager', 110000),
  worker('org-001', 'EMP-T04', 'Vikram Sengupta', 'Cloud Engineering & DevOps', 'Cloud Engineer', 72000),
  worker('org-001', 'EMP-T05', 'Sneha Pillai', 'Cloud Engineering & DevOps', 'DevOps Engineer', 68000),
  worker('org-001', 'EMP-T06', 'Ananya Deshmukh', 'Human Resources & Culture', 'HR Manager', 62000),
  worker('org-001', 'EMP-T07', 'Mohit Bansal', 'Corporate Finance & Tax', 'Accountant', 46000),
  worker('org-002', 'EMP-R01', 'Ajay Chopra', 'Dining Floor & Guest Service', 'Floor Manager', 42000),
  worker('org-002', 'EMP-R02', 'Farhan Qureshi', 'Culinary Operations & Pantry', 'Sous Chef', 46000),
  worker('org-002', 'EMP-R03', 'Lina Fernandes', 'Culinary Operations & Pantry', 'Pastry Chef', 34000),
  worker('org-002', 'EMP-R04', 'Suresh Yadav', 'Dining Floor & Guest Service', 'Steward', 21000),
  worker('org-002', 'EMP-R05', 'Tara Pinto', 'Dining Floor & Guest Service', 'Barista', 24000),
  worker('org-003', 'EMP-C01', 'Dr. Priya Sharma', 'Computer Science & Engineering', 'Head of Department', 125000),
  worker('org-003', 'EMP-C02', 'Prof. Ramesh Rao', 'Computer Science & Engineering', 'Associate Professor', 92000),
  worker('org-003', 'EMP-C03', 'Prof. Ananya Sen', 'Information Technology', 'Assistant Professor', 74000),
  worker('org-005', 'EMP-K01', 'Dr. Sudha Raghavan', 'General Medicine', 'Physician', 140000),
  worker('org-005', 'EMP-K02', 'Dr. Prakash Iyer', 'Paediatrics', 'Paediatrician', 135000),
  worker('org-005', 'EMP-K03', 'Selvi Murugan', 'Nursing', 'Head Nurse', 42000),
  worker('org-005', 'EMP-K04', 'Bala Krishnan', 'Pharmacy', 'Pharmacist', 36000),
  worker('org-005', 'EMP-K05', 'Janani Ravi', 'Front Desk', 'Receptionist', 24000)
];

const department = (orgId, id, name, code, managerName, staffCount, budget) => ({
  id, organization_id: orgId, name, code, managerId: null, managerName, staffCount, budget, status: 'Active', allowedModules: ['tasks', 'ai-assistant']
});
export const INITIAL_DEPARTMENTS = [
  ...base.INITIAL_DEPARTMENTS,
  department('org-004', 'DEP-SHOP-01', 'Store Operations', 'STORE', 'Rajeshwari Iyer', 2, 220000),
  department('org-004', 'DEP-SHOP-02', 'Inventory & Stock', 'STOCK', 'Manoj Pillai', 3, 180000),
  department('org-004', 'DEP-SHOP-03', 'Billing & Cash', 'CASH', 'Sunil Gowda', 3, 90000),
  department('org-004', 'DEP-SHOP-04', 'Accounts & GST', 'ACC', 'Kavita Chawla', 1, 75000),
  department('org-005', 'DEP-CLIN-01', 'General Medicine', 'GEN', 'Dr. Sudha Raghavan', 1, 300000),
  department('org-005', 'DEP-CLIN-02', 'Paediatrics', 'PAED', 'Dr. Prakash Iyer', 1, 240000),
  department('org-005', 'DEP-CLIN-03', 'Nursing', 'NUR', 'Selvi Murugan', 1, 120000),
  department('org-005', 'DEP-CLIN-04', 'Pharmacy', 'PHR', 'Bala Krishnan', 1, 160000)
];

const product = (orgId, id, name, category, stock, minStock, price, unit, supplier) => ({
  id, orgId, name, category, sku: id, stock, minStock, price, unit, supplier, status: stock <= 0 ? 'Out of Stock' : stock <= minStock ? 'Low Stock' : 'Healthy'
});
export const INITIAL_PRODUCTS = [
  ...base.INITIAL_PRODUCTS,
  product('org-002', 'PRD-R01', 'Arabica coffee beans', 'Coffee & Tea', 14, 8, 950, '1kg Bag', 'Artisan Roasters Guild'),
  product('org-002', 'PRD-R02', 'Full cream milk', 'Dairy', 22, 25, 66, '1L Pack', 'City Dairy'),
  product('org-002', 'PRD-R03', 'Tomatoes', 'Vegetables', 18, 10, 42, 'kg', 'Vashi Market'),
  product('org-002', 'PRD-R04', 'Paneer', 'Dairy', 0, 6, 390, 'kg', 'City Dairy'),
  product('org-002', 'PRD-R05', 'Olive oil', 'Pantry', 9, 4, 780, '1L Bottle', 'Mediterraneo Foods'),
  product('org-002', 'PRD-R06', 'Basmati rice', 'Pantry', 45, 20, 128, 'kg', 'Vashi Market'),
  product('org-005', 'PRD-K01', 'Paracetamol 500mg', 'Medicines', 240, 80, 18, 'Strip of 10', 'Apollo Wholesale'),
  product('org-005', 'PRD-K02', 'Disposable gloves', 'Supplies', 12, 15, 420, 'Box of 100', 'MediSupply Chennai'),
  product('org-005', 'PRD-K03', 'Glucose test strips', 'Lab', 30, 10, 690, 'Box of 50', 'MediSupply Chennai'),
  product('org-005', 'PRD-K04', 'Surgical masks', 'Supplies', 60, 20, 180, 'Box of 50', 'MediSupply Chennai')
];

export const INITIAL_SUPPLIERS = [
  ...base.INITIAL_SUPPLIERS,
  { id: 'SUP-T01', orgId: 'org-001', name: 'Dell Enterprise India', contactPerson: 'Kiran Shah', phone: '+91 90000 00000', email: 'orders@dell-partner.example.com', category: 'Hardware', productsSupplied: 'Laptops, servers', paymentStatus: 'Cleared', pendingAmount: 0, rating: 4.6, leadTimeDays: 7 },
  { id: 'SUP-T02', orgId: 'org-001', name: 'CloudHost Partners', contactPerson: 'Maya Iyer', phone: '+91 90000 00000', email: 'billing@cloudhost.example.com', category: 'Cloud', productsSupplied: 'Servers and storage', paymentStatus: 'Pending', pendingAmount: 42000, rating: 4.4, leadTimeDays: 1 },
  { id: 'SUP-R01', orgId: 'org-002', name: 'Artisan Roasters Guild', contactPerson: 'Leon Dsouza', phone: '+91 90000 00000', email: 'hello@roasters.example.com', category: 'Coffee & Tea', productsSupplied: 'Coffee beans', paymentStatus: 'Cleared', pendingAmount: 0, rating: 4.8, leadTimeDays: 3 },
  { id: 'SUP-R02', orgId: 'org-002', name: 'City Dairy', contactPerson: 'Mahesh Patil', phone: '+91 90000 00000', email: 'orders@citydairy.example.com', category: 'Dairy', productsSupplied: 'Milk, paneer, butter', paymentStatus: 'Pending', pendingAmount: 8600, rating: 4.3, leadTimeDays: 1 }
];

const invoice = (orgId, n, client, date, dueDate, subtotal, status, description) => {
  const tax = Math.round(subtotal * 0.18);
  return {
    id: `INV-${orgId.slice(-1)}-${n}`, orgId, invoiceNumber: `INV-2026-${String(n).padStart(3, '0')}`, customer: client, customerEmail: '', customerAddress: '',
    date, dueDate, subtotal, tax, total: subtotal + tax, status, paymentMethod: 'Bank Transfer', items: [{ description, quantity: 1, unitPrice: subtotal, total: subtotal }], notes: ''
  };
};
export const INITIAL_INVOICES = fresh([
  ...base.INITIAL_INVOICES,
  invoice('org-001', 1, 'NexaCorp Global', '2026-09-20', '2026-10-20', 185000, 'Paid', 'Cloud migration, phase 2'),
  invoice('org-001', 2, 'Zenith Fintech Labs', '2026-09-18', '2026-10-18', 145000, 'Pending', 'Microservices architecture'),
  invoice('org-001', 3, 'Horizon Data Systems', '2026-09-15', '2026-10-15', 95000, 'Paid', 'DevOps sprint'),
  invoice('org-001', 4, 'CloudScale Co-Working', '2026-08-28', '2026-09-12', 50000, 'Overdue', 'Security review'),
  invoice('org-001', 5, 'Indus Creative Studio', '2026-09-08', '2026-10-08', 25000, 'Pending', 'Storage clean-up'),
  invoice('org-002', 1, 'Bandra Corporate Club', '2026-09-19', '2026-10-04', 95000, 'Paid', 'Dinner for 120 guests'),
  invoice('org-002', 2, 'Artisan Roasters Guild', '2026-09-17', '2026-10-02', 65000, 'Pending', 'Coffee festival stall'),
  invoice('org-005', 1, 'CareFirst Insurance', '2026-09-12', '2026-10-12', 48000, 'Pending', 'Cashless treatments, first half of the month'),
  invoice('org-005', 2, 'PrimeCare Daycare', '2026-09-05', '2026-09-20', 16000, 'Overdue', 'Yearly health check of 32 children')
]);

export const INITIAL_PROJECTS = fresh([
  ...base.INITIAL_PROJECTS,
  { id: 'PRJ-T01', orgId: 'org-001', title: 'Cloud migration, phase 2', client: 'NexaCorp Global', budget: 620000, spent: 410000, progress: 70, deadline: '2026-10-30', status: 'Active', team: ['Priya Sundaram', 'Vikram Sengupta'] },
  { id: 'PRJ-T02', orgId: 'org-001', title: 'Payments microservices', client: 'Zenith Fintech Labs', budget: 480000, spent: 190000, progress: 40, deadline: '2026-11-20', status: 'Active', team: ['Sneha Pillai', 'Vikram Sengupta'] },
  { id: 'PRJ-T03', orgId: 'org-001', title: 'Data platform support', client: 'Horizon Data Systems', budget: 300000, spent: 255000, progress: 85, deadline: '2026-10-08', status: 'Active', team: ['Sneha Pillai'] },
  { id: 'PRJ-T04', orgId: 'org-001', title: 'Single sign-on review', client: 'CloudScale Co-Working', budget: 90000, spent: 82000, progress: 100, deadline: '2026-09-12', status: 'Completed', team: ['Priya Sundaram'] }
]);

export const INITIAL_APPOINTMENTS = fresh([
  ...base.INITIAL_APPOINTMENTS,
  { id: 'APT-T01', orgId: 'org-001', clientName: 'NexaCorp Global (Vikramaditya Hegde)', service: 'Monthly project review', staff: 'Rahul Verma', date: '2026-09-24', time: '11:00 AM', status: 'Confirmed', notes: '' },
  { id: 'APT-T02', orgId: 'org-001', clientName: 'Medline Health Apps (Dr. Leela Menon)', service: 'First meeting', staff: 'Rohan Mehta', date: '2026-09-26', time: '03:00 PM', status: 'Pending', notes: '' },
  { id: 'APT-R01', orgId: 'org-002', clientName: 'Mehra family, table for 6', service: 'Dinner reservation', staff: 'Ajay Chopra', date: '2026-09-22', time: '08:00 PM', status: 'Confirmed', notes: 'Birthday' },
  { id: 'APT-R02', orgId: 'org-002', clientName: 'Pooja Hegde, table for 2', service: 'Lunch reservation', staff: 'Suresh Yadav', date: '2026-09-23', time: '01:00 PM', status: 'Confirmed', notes: '' },
  { id: 'APT-R03', orgId: 'org-002', clientName: 'Bandra Book Club, table for 10', service: 'High tea', staff: 'Ajay Chopra', date: '2026-09-25', time: '04:30 PM', status: 'Pending', notes: '' },
  { id: 'APT-K01', orgId: 'org-005', clientName: 'Meenakshi R.', service: 'General consultation', staff: 'Dr. Sudha Raghavan', date: '2026-09-22', time: '10:00 AM', status: 'Confirmed', notes: '' },
  { id: 'APT-K02', orgId: 'org-005', clientName: 'Fathima Begum', service: 'Follow-up visit', staff: 'Dr. Sudha Raghavan', date: '2026-09-22', time: '11:30 AM', status: 'Confirmed', notes: '' },
  { id: 'APT-K03', orgId: 'org-005', clientName: 'Karthik Subbu', service: 'Child vaccination', staff: 'Dr. Prakash Iyer', date: '2026-09-23', time: '09:30 AM', status: 'Pending', notes: '' }
]);

const task = (orgId, id, title, assignedTo, departmentName, priority, deadline, status, progress) => ({ id, orgId, title, assignedTo, department: departmentName, priority, deadline, status, progress });
const DONE_TITLES = {
  'org-001': [['Send the weekly project report', 'Rahul Verma', 'Enterprise Sales & Accounts'], ['Back up the client servers', 'Vikram Sengupta', 'Cloud Engineering & DevOps'], ['Update the leave register', 'Ananya Deshmukh', 'Human Resources & Culture']],
  'org-002': [['Check fridge temperatures', 'Farhan Qureshi', 'Culinary Operations & Pantry'], ['Clean the coffee machine', 'Tara Pinto', 'Dining Floor & Guest Service']],
  'org-003': [['Upload the attendance sheet', 'Prof. Ramesh Rao', 'Computer Science & Engineering'], ['Check the lab computers', 'Prof. Ananya Sen', 'Information Technology']],
  'org-004': [['Count the stock of one aisle', 'Karthik Raja', 'Inventory & Stock'], ['Match the cash register with UPI', 'Sunil Gowda', 'Billing & Cash'], ['Check expiry dates in the chiller', 'Deepak Thadani', 'Store Operations']],
  'org-005': [['Sterilise the instruments', 'Selvi Murugan', 'Nursing'], ['Count the pharmacy stock', 'Bala Krishnan', 'Pharmacy']]
};
const doneTasks = Object.entries(DONE_TITLES).flatMap(([orgId, titles], o) => {
  const random = generator(300 + o);
  return Array.from({ length: 6 }, (_, week) => titles.filter(() => random() < 0.85).map(([title, who, dep], i) => {
    const deadline = addDays(TODAY, -3 - week * 7 - i);
    const late = random() < 0.15;
    return { ...task(orgId, `TSK-D${o}${week}${i}`, title, who, dep, 'Medium', deadline, 'Completed', 100), completedDate: addDays(deadline, late ? 2 : -between(random, 0, 1)) };
  })).flat();
});
export const INITIAL_TASKS = [
  ...fresh([
    ...base.INITIAL_TASKS.map(t => (t.status === 'Completed' ? { ...t, completedDate: t.deadline } : t)),
    task('org-001', 'TSK-T01', 'Test the migrated database of NexaCorp', 'Vikram Sengupta', 'Cloud Engineering & DevOps', 'High', '2026-09-25', 'In Progress', 60),
    task('org-001', 'TSK-T02', 'Write the proposal for Medline Health Apps', 'Rohan Mehta', 'Enterprise Sales & Accounts', 'High', '2026-09-24', 'Pending', 10),
    task('org-001', 'TSK-T03', 'Call CloudScale about the overdue invoice', 'Rohan Mehta', 'Enterprise Sales & Accounts', 'High', '2026-09-21', 'Overdue', 0),
    task('org-001', 'TSK-T04', 'Plan the interviews for two engineers', 'Ananya Deshmukh', 'Human Resources & Culture', 'Medium', '2026-09-29', 'Pending', 0),
    task('org-001', 'TSK-T05', 'File the GST return', 'Mohit Bansal', 'Corporate Finance & Tax', 'High', '2026-09-28', 'In Progress', 45),
    task('org-001', 'TSK-T06', 'Prepare the demo for Zenith Fintech', 'Rohan Mehta', 'Enterprise Sales & Accounts', 'Medium', '2026-09-26', 'In Progress', 50),
    task('org-002', 'TSK-R01', 'Order paneer and milk', 'Farhan Qureshi', 'Culinary Operations & Pantry', 'High', '2026-09-22', 'Pending', 0),
    task('org-002', 'TSK-R02', 'Plan the menu for the festival week', 'Lina Fernandes', 'Culinary Operations & Pantry', 'Medium', '2026-09-27', 'In Progress', 40),
    task('org-002', 'TSK-R03', 'Repair the outdoor lights', 'Suresh Yadav', 'Dining Floor & Guest Service', 'Low', '2026-09-20', 'Overdue', 20),
    task('org-003', 'TSK-C01', 'Print the hall tickets', 'Prof. Ramesh Rao', 'Computer Science & Engineering', 'High', '2026-09-28', 'Pending', 0),
    task('org-003', 'TSK-C02', 'Review the DBMS question paper', 'Dr. Priya Sharma', 'Computer Science & Engineering', 'High', '2026-09-26', 'In Progress', 50),
    task('org-005', 'TSK-K01', 'Order gloves', 'Bala Krishnan', 'Pharmacy', 'High', '2026-09-23', 'Pending', 0),
    task('org-005', 'TSK-K02', 'Renew the fire safety certificate', 'Janani Ravi', 'Front Desk', 'Medium', '2026-09-30', 'In Progress', 30)
  ]),
  ...doneTasks
];

// ---------------------------------------------------------------- Attendance of the last working days
const allWorkers = [...base.INITIAL_EMPLOYEES, ...MORE_EMPLOYEES];
const attendanceHistory = () => {
  const random = generator(900);
  const people = [
    ...allWorkers.map(e => ({ orgId: e.orgId, name: e.name, department: e.department, target: e.attendance || between(random, 90, 98) })),
    ...base.INITIAL_STUDENTS.map(s => ({ orgId: s.orgId, name: s.name, department: s.department, target: s.attendance })),
    { orgId: 'org-003', name: 'Arun Kumar', department: 'Computer Science & Engineering', target: 94 }
  ];
  const days = historyDays(40, 0).filter(d => weekday(d) !== 0).slice(-24);
  return people.flatMap((p, n) => days.map((date, i) => {
    const excused = random() < 0.02;
    return { id: `ATT-${n}-${i}`, orgId: p.orgId, name: p.name, department: p.department, date, status: excused ? 'Excused Leave' : random() * 100 < p.target ? 'Present' : 'Absent' };
  })).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
};
export const INITIAL_ATTENDANCE_LOGS = attendanceHistory();

const rates = new Map(attendanceByPerson(INITIAL_ATTENDANCE_LOGS).map(p => [p.name, Math.round(p.rate)]));
export const INITIAL_EMPLOYEES = allWorkers.map(e => ({ ...e, attendance: rates.get(e.name) }));
export const INITIAL_STUDENTS = [
  { id: 'ARUN-CS-2026-001', studentId: 'ARUN-CS-2026-001', orgId: 'org-003', name: 'Arun Kumar', email: 'arun.cs@brightfuture.demo', department: 'Computer Science & Engineering', year: '3rd Year', semester: 'Semester 5', status: 'Regular', gpa: '9.0' },
  ...base.INITIAL_STUDENTS
].map(s => ({ ...s, attendance: rates.get(s.name) }));

// ---------------------------------------------------------------- Automation: the same rules for every business, no invented run counts
export const AUTOMATION_KINDS = {
  LOW_STOCK: { name: 'Low stock: alert and restock task', category: 'Inventory', trigger: 'A sale or a stock change', condition: 'Stock is at or below the minimum', action: 'Makes an alert and one restock task for the product' },
  OVERDUE_INVOICE: { name: 'Overdue invoices', category: 'Finance', trigger: 'When the app opens, and when an invoice changes', condition: 'A pending invoice is past its due date', action: 'Marks the invoice overdue and makes an alert' },
  VIP_CUSTOMER: { name: 'VIP customers', category: 'CRM', trigger: 'A completed sale', condition: 'The customer has spent more than ₹50,000 in all', action: 'Changes the customer to VIP and makes an alert' },
  BIG_SALE: { name: 'Big sale', category: 'Sales', trigger: 'A completed sale', condition: 'The sale is ₹15,000 or more', action: 'Makes an alert for the owner' },
  LATE_TASK: { name: 'Late tasks', category: 'Tasks', trigger: 'When the app opens, and when a task changes', condition: 'A task is past its deadline and not finished', action: 'Marks the task overdue with high priority and makes an alert' },
  BIG_EXPENSE: { name: 'Big expense', category: 'Finance', trigger: 'A new expense', condition: 'One expense is ₹20,000 or more', action: 'Makes an alert so that the owner can check it' }
};
export const rulesFor = orgId => Object.entries(AUTOMATION_KINDS).map(([kind, rule]) => ({
  id: `RUL-${orgId}-${kind}`, orgId, kind, ...rule, enabled: true, executionCount: 0, lastRunAt: null
}));
export const INITIAL_AUTOMATION_RULES = ['org-001', 'org-002', 'org-003', 'org-004', 'org-005'].flatMap(rulesFor);

// Alerts are made by the rules themselves from the real records, so none are written by hand
export const INITIAL_NOTIFICATIONS = [];
export const INITIAL_AGENT_RUNS = []; // the same for the assistant: its log shows only what it really did
export const INITIAL_PENDING_APPROVALS = [];
export const INITIAL_AUTOMATION_LOG = [];

export const INITIAL_TRANSACTIONS = fresh(base.INITIAL_TRANSACTIONS);
// The shop, the college and the clinic had no document, so their leave policy question had no answer.
// These are made-up sample documents for the demo; a real business uploads its own.
const sampleLeavePolicy = (id, organization_id, title, content) => ({
  id, organization_id, department_id: null, title, content,
  filename: `${id}_Sample_Leave_Policy.pdf`, category: 'HR', permissions: 'All Employees',
  uploadedBy: 'Sample document', uploadedAt: '2026-09-01', fileSize: '12 KB', chunksCount: 3, status: 'Indexed'
});
export const INITIAL_KNOWLEDGE_DOCS = [
  ...base.INITIAL_KNOWLEDGE_DOCS,
  ...fresh([
    sampleLeavePolicy('DOC-SHOP-01', 'org-004', 'Sample: Store Staff Leave & Shift Policy', `ABC RETAIL STORE - STAFF LEAVE & SHIFT POLICY (SAMPLE)
1. Casual Leave: Every full-time store associate gets 12 days of casual leave in a year. Tell the store manager at least 2 days before. Not more than 3 days at a time.
2. Sick Leave: 8 days of paid sick leave in a year. A doctor's note is needed for more than 2 days in a row.
3. Weekly Off and Shifts: One weekly off, not on Saturday or Sunday. A shift swap needs the floor supervisor's approval 24 hours before.`),
    sampleLeavePolicy('DOC-EDU-01', 'org-003', 'Sample: College Staff Leave Policy', `BRIGHT FUTURE COLLEGE - STAFF LEAVE POLICY (SAMPLE)
1. Casual Leave: Teaching and office staff get 12 days of casual leave in an academic year. Apply to the head of department 2 days before and arrange a class substitute.
2. Sick Leave: 10 days of paid medical leave in a year. A medical certificate is needed for more than 3 days.
3. Exam Weeks: Casual leave is not given during internal and semester exam weeks without the Principal's approval.`),
    sampleLeavePolicy('DOC-CLIN-01', 'org-005', 'Sample: Clinic Staff Leave & Duty Policy', `CLINIC STAFF LEAVE & DUTY POLICY (SAMPLE)
1. Casual Leave: Doctors, nurses and front desk staff get 12 days of casual leave in a year. Ask the clinic manager 3 days before so that duty can be covered.
2. Sick Leave: 10 days of paid sick leave in a year. Inform the front desk before the shift starts.
3. Duty Cover: No leave is final until another person with the same role takes the duty.`)
  ])
];

const admin = (id, orgId, name, email, designation, departmentName) => ({
  id, organization_id: orgId, department_id: null, name, email, role: base.ROLES.COMPANY_ADMIN, designation, department: departmentName, status: 'Active', lastActive: 'Just now',
  permissions: ['company.manage', 'departments.manage', 'staff.manage', 'finance.manage']
});
export const INITIAL_USERS = [
  ...base.INITIAL_USERS,
  admin('usr-admin-004', 'org-004', 'Rajeshwari Iyer', 'admin@abcretail.demo', 'Store Owner', 'Store Management'),
  admin('usr-admin-005', 'org-005', 'Dr. Sudha Raghavan', 'admin@lifecare.demo', 'Clinic Director', 'Clinic Management')
];

export const INITIAL_EXAMS = fresh([
  { id: 'EXM-CS-01', examId: 'EXM-CS-01', title: 'Mid-Term Exam: Algorithms (CS301)', subjectCode: 'CS301', department: 'Computer Science & Engineering', semester: 'Semester 5', date: '2026-10-15', time: '10:00 AM - 01:00 PM', room: 'Hall B-201', maxMarks: 100, type: 'Internal', organizationId: 'SMR-CMP-0003' },
  { id: 'EXM-CS-02', examId: 'EXM-CS-02', title: 'Mid-Term Exam: DBMS (CS302)', subjectCode: 'CS302', department: 'Computer Science & Engineering', semester: 'Semester 5', date: '2026-10-18', time: '10:00 AM - 01:00 PM', room: 'Hall B-204', maxMarks: 100, type: 'Internal', organizationId: 'SMR-CMP-0003' }
]);
