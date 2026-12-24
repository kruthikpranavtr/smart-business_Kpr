// Every figure on the dashboards is worked out here from the records of the business.
// Nothing in this file is a fixed "presentation" number.

const DAY = 86400000;

export const toDay = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const addDays = (day, n) => {
  const [y, m, d] = day.split('-').map(Number);
  return toDay(new Date(y, m - 1, d + n));
};

export const daysBetween = (from, to) =>
  Math.round((Date.UTC(...split(to)) - Date.UTC(...split(from))) / DAY);
const split = day => { const [y, m, d] = day.slice(0, 10).split('-').map(Number); return [y, m - 1, d]; };

const sum = (rows, value) => rows.reduce((total, row) => total + (Number(value(row)) || 0), 0);

/** Rows of the last `days` days, or of the same length of time before that with offset 1 */
export const lastDays = (rows, days, offset = 0, today = toDay(), dateOf = r => r.date) => {
  const end = addDays(today, -days * offset);
  const start = addDays(end, -days + 1);
  return rows.filter(row => { const d = String(dateOf(row) || '').slice(0, 10); return d >= start && d <= end; });
};

/** "+12%" against the period before; undefined when there is nothing to compare with */
export const growth = (now, before) => {
  if (!before) return undefined;
  const percent = Math.round(((now - before) / before) * 100);
  return { text: `${percent > 0 ? '+' : ''}${percent}% vs 30 days before`, up: percent >= 0, percent };
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The last `count` calendar months, oldest first: [{ key: '2026-09', label: 'Sep' }] */
export const lastMonths = (count, today = toDay()) => {
  const [y, m] = split(today);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(y, m - (count - 1 - i), 1);
    return { key: toDay(d).slice(0, 7), label: MONTHS[d.getMonth()] };
  });
};

export const monthlyTotals = (rows, value, months, dateOf = r => r.date) =>
  months.map(({ key }) => Math.round(sum(rows.filter(r => String(dateOf(r) || '').startsWith(key)), value)));

export const groupTotals = (rows, keyOf, value) => {
  const totals = new Map();
  for (const row of rows) {
    const key = keyOf(row) || 'Other';
    totals.set(key, (totals.get(key) || 0) + (Number(value(row)) || 0));
  }
  return [...totals].sort((a, b) => b[1] - a[1]);
};

const done = s => s.status === 'Completed';

export const completedSales = sales => sales.filter(done);
export const salesTotal = sales => sum(completedSales(sales), s => s.amount);

export const salesSummary = (sales, today = toDay()) => {
  const good = completedSales(sales);
  const now = lastDays(good, 30, 0, today);
  const before = lastDays(good, 30, 1, today);
  const todayRows = good.filter(s => s.date === today);
  const total = sum(now, s => s.amount);
  const average = now.length ? Math.round(total / now.length) : 0;
  const averageBefore = before.length ? Math.round(sum(before, s => s.amount) / before.length) : 0;
  return {
    today: sum(todayRows, s => s.amount), todayCount: todayRows.length,
    total, count: now.length, growth: growth(total, sum(before, s => s.amount)),
    average, averageGrowth: growth(average, averageBefore),
    pending: sales.filter(s => s.status === 'Pending').length
  };
};

/** Share of each product category in the sales; uses the items of a sale, else its own category */
export const salesByCategory = sales => {
  const rows = completedSales(sales).flatMap(s =>
    s.items?.length ? s.items.map(i => ({ category: i.category, amount: i.quantity * i.price })) : [{ category: s.category, amount: s.amount }]);
  return groupTotals(rows, r => r.category, r => r.amount);
};

/** Average sales of each weekday, Monday first */
export const weekdayAverages = (sales, today = toDay(), weeks = 8) => {
  const rows = lastDays(completedSales(sales), weeks * 7, 0, today);
  const totals = Array(7).fill(0);
  for (const s of rows) totals[(new Date(Date.UTC(...split(s.date))).getUTCDay() + 6) % 7] += Number(s.amount) || 0;
  return totals.map(t => Math.round(t / weeks));
};

export const dailyTotals = (rows, value, days, today = toDay()) =>
  Array.from({ length: days }, (_, i) => {
    const day = addDays(today, i - days + 1);
    return { day, total: sum(rows.filter(r => r.date === day), value) };
  });

// --- Money owed ---
export const invoiceTotals = invoices => {
  const by = status => invoices.filter(i => i.status === status);
  return {
    paid: sum(by('Paid'), i => i.total), pending: sum(by('Pending'), i => i.total), overdue: sum(by('Overdue'), i => i.total),
    paidCount: by('Paid').length, pendingCount: by('Pending').length, overdueCount: by('Overdue').length
  };
};

// --- Tasks ---
export const taskSummary = (tasks, today = toDay()) => {
  const finished = tasks.filter(done);
  const dated = finished.filter(t => t.completedDate && t.deadline);
  const onTime = dated.filter(t => t.completedDate <= t.deadline);
  const late = tasks.filter(t => !done(t) && (t.status === 'Overdue' || (t.deadline && t.deadline < today)));
  return {
    completed: finished.length, open: tasks.length - finished.length, overdue: late.length, overdueTasks: late,
    onTimeRate: dated.length ? Math.round((onTime.length / dated.length) * 100) : null,
    completionRate: tasks.length ? Math.round((finished.length / tasks.length) * 100) : null
  };
};

/** Tasks finished in each of the last weeks, and how many of them were late */
export const weeklyTasks = (tasks, weeks = 6, today = toDay()) =>
  Array.from({ length: weeks }, (_, i) => {
    const end = addDays(today, -7 * (weeks - 1 - i));
    const start = addDays(end, -6);
    const rows = tasks.filter(t => done(t) && t.completedDate >= start && t.completedDate <= end);
    return { label: shortDay(end), done: rows.length, late: rows.filter(t => t.deadline && t.completedDate > t.deadline).length };
  });

export const shortDay = day => { const [, m, d] = split(day); return `${d} ${MONTHS[m]}`; };

// --- Attendance ---
const counted = r => r.status === 'Present' || r.status === 'Absent';
const rate = rows => { const c = rows.filter(counted); return c.length ? Math.round((c.filter(r => r.status === 'Present').length / c.length) * 1000) / 10 : null; };

/** Percentage of each person: days present out of the days counted. Excused leave is not counted. */
export const attendanceByPerson = records => {
  const people = new Map();
  for (const r of records) {
    if (!people.has(r.name)) people.set(r.name, { name: r.name, department: r.department, rows: [] });
    people.get(r.name).rows.push(r);
  }
  return [...people.values()].map(p => ({ name: p.name, department: p.department, days: p.rows.length, rate: rate(p.rows) }));
};

export const attendanceSummary = (records, threshold = 75) => {
  const day = records.reduce((latest, r) => (r.date > latest ? r.date : latest), '');
  const latest = records.filter(r => r.date === day);
  const people = attendanceByPerson(records);
  const count = status => latest.filter(r => r.status === status).length;
  const byDepartment = groupBy(records, r => r.department).map(([name, rows]) => [name, rate(rows)]).filter(([, r]) => r !== null).sort((a, b) => b[1] - a[1]);
  const byDay = groupBy(records, r => r.date).map(([d, rows]) => [d, rate(rows)]).filter(([, r]) => r !== null).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  return {
    overall: rate(records), day, present: count('Present'), absent: count('Absent'), excused: latest.length - count('Present') - count('Absent'), marked: latest.length,
    below: people.filter(p => p.rate !== null && p.rate < threshold), people, byDepartment, byDay
  };
};

const groupBy = (rows, keyOf) => {
  const groups = new Map();
  for (const r of rows) { const k = keyOf(r) || 'Other'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
  return [...groups];
};

// --- Stock ---
export const stockStatus = (stock, minStock) => (Number(stock) <= 0 ? 'Out of Stock' : Number(stock) <= Number(minStock) ? 'Low Stock' : 'Healthy');

/** ₹4.52L style short amounts; small amounts are written in full */
export const shortMoney = (amount, symbol = '₹') => {
  const n = Math.round(Number(amount) || 0);
  if (symbol === '₹' && Math.abs(n) >= 100000) return `${symbol}${(n / 100000).toFixed(2)}L`;
  return `${symbol}${n.toLocaleString(symbol === '₹' ? 'en-IN' : 'en-US')}`;
};

export const timeAgo = (iso, now = Date.now()) => {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60000);
  if (!iso || Number.isNaN(minutes)) return '';
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h ago`;
  return shortDay(toDay(new Date(iso)));
};
