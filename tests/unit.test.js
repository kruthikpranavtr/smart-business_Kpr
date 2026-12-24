// Rules, figures and start data, without a browser. Run: node --test tests/unit.test.js
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as seed from '../src/data/seed.js';
import { runRules } from '../src/services/automationEngine.js';
import { newId, nextNumber } from '../src/utils/ids.js';
import { hashPasswordSync, sha256, verifyPassword } from '../src/services/cryptoService.js';
import * as m from '../src/utils/metrics.js';

const org = { id: 'o1', currencySymbol: '₹' };
const today = '2026-12-24';
const base = (over = {}) => ({ products: [], tasks: [], invoices: [], customers: [], notifications: [], automationLog: [], automationRules: seed.rulesFor('o1'), ...over });
const run = (records, event) => runRules(records, org, event, { today });

test('figures come from the records', () => {
  const s = (date, amount, status = 'Completed') => ({ date, amount, status });
  const sum = m.salesSummary([s(today, 100), s('2026-11-25', 300), s('2026-11-24', 200), s(today, 999, 'Pending')], today);
  assert.deepEqual([sum.today, sum.total, sum.count, sum.growth.percent, sum.average, sum.pending], [100, 400, 2, 100, 200, 1]);
  assert.equal(m.growth(5, 0), undefined);
  assert.deepEqual(m.lastMonths(3, '2026-01-31').map(x => x.key), ['2025-11', '2025-12', '2026-01']);
  assert.equal(m.addDays('2026-02-28', 1), '2026-03-01');
  assert.deepEqual(m.weekdayAverages([s('2026-12-21', 80)], today, 1), [80, 0, 0, 0, 0, 0, 0]); // 21 December 2026 is a Monday
  assert.equal(m.shortMoney(1234567), '₹12.35L');
  const a = m.attendanceSummary([['A', 'Present'], ['A', 'Absent'], ['B', 'Excused Leave'], ['B', 'Present']].map(([name, status], i) => ({ name, status, department: 'X', date: `2026-12-2${i % 2}` })));
  assert.deepEqual([a.overall, a.below.map(p => p.name), a.people.find(p => p.name === 'B').rate], [66.7, ['A'], 100]);
  const t = m.taskSummary([{ status: 'Completed', completedDate: '2026-12-02', deadline: '2026-12-01' }, { status: 'Completed', completedDate: '2026-12-01', deadline: '2026-12-01' }, { status: 'Pending', deadline: '2026-12-01' }], today);
  assert.deepEqual([t.onTimeRate, t.overdue, t.completionRate], [50, 1, 67]);
});

test('ids and invoice numbers do not repeat', () => {
  assert.equal(new Set(Array.from({ length: 1000 }, () => newId('T'))).size, 1000);
  assert.equal(nextNumber('INV-2026', ['INV-2026-009', 'INV-2025-500', 'INV-2026-020', undefined]), 'INV-2026-021');
  assert.equal(nextNumber('INV-2026', []), 'INV-2026-001');
});

test('low stock makes one alert and one task, and does not repeat', () => {
  let { state, fired } = run(base({ products: [{ id: 'p', orgId: 'o1', name: 'Rice', stock: 3, minStock: 5 }, { id: 'q', orgId: 'other', name: 'X', stock: 0, minStock: 5 }] }));
  assert.equal(fired, 1); assert.equal(state.tasks.length, 1); assert.equal(state.tasks[0].title, 'Restock Rice');
  ({ state, fired } = run(state)); assert.equal(fired, 0);
  state.products = state.products.map(p => ({ ...p, stock: 0 })); ({ state, fired } = run(state));
  assert.equal(fired, 1); assert.match(state.notifications[0].title, /Out of stock/); assert.equal(state.tasks.length, 1);
  assert.equal(state.automationRules.find(r => r.kind === 'LOW_STOCK').executionCount, 2);
});

test('late invoices and tasks change their status once', () => {
  let { state, fired } = run(base({
    invoices: [{ id: 'i', orgId: 'o1', status: 'Pending', dueDate: '2026-12-23', customer: 'A', total: 5 }, { id: 'j', orgId: 'o1', status: 'Pending', dueDate: today, customer: 'B', total: 5 }],
    tasks: [{ id: 't', orgId: 'o1', title: 'T', status: 'Pending', deadline: '2026-12-23' }, { id: 'u', orgId: 'o1', title: 'U', status: 'Completed', deadline: '2026-12-01' }]
  }));
  assert.deepEqual([fired, state.invoices.map(i => i.status), state.tasks.map(t => t.status)], [2, ['Overdue', 'Pending'], ['Overdue', 'Completed']]);
  assert.equal(run(state).fired, 0);
});

test('sale and expense rules, switched-off rules', () => {
  const customers = [{ id: 'c', orgId: 'o1', name: 'Asha', status: 'Regular', totalSpent: 60000 }];
  const sale = { id: 's', customer: 'asha', amount: 15000, status: 'Completed' };
  const { state, fired } = run(base({ customers }), { sale });
  assert.equal(fired, 2); assert.equal(state.customers[0].status, 'VIP Enterprise');
  assert.equal(run(base(), { expense: { title: 'Rent', amount: 19999 } }).fired, 0);
  assert.equal(run(base(), { expense: { title: 'Rent', amount: 20000 } }).fired, 1);
  const off = base({ customers, automationRules: seed.rulesFor('o1').map(r => ({ ...r, enabled: false })) });
  assert.equal(run(off, { sale }).fired, 0);
});

test('start data: every record belongs to a business, ids are unique, dates end today', () => {
  const orgs = new Set(seed.INITIAL_ORGANIZATIONS.map(o => o.id));
  for (const name of ['CUSTOMERS', 'EMPLOYEES', 'PRODUCTS', 'SALES', 'INVOICES', 'SUPPLIERS', 'PROJECTS', 'APPOINTMENTS', 'TASKS', 'EXPENSES', 'STUDENTS', 'ATTENDANCE_LOGS']) {
    const rows = seed[`INITIAL_${name}`];
    assert.ok(rows.every(r => orgs.has(r.orgId)), name);
    assert.equal(new Set(rows.map(r => r.id)).size, rows.length, `${name} ids`);
  }
  const now = m.toDay();
  assert.ok(seed.INITIAL_SALES.every(s => s.date <= now && s.amount > 0));
  assert.ok(seed.INITIAL_INVOICES.filter(i => i.status === 'Overdue').every(i => i.dueDate < now));
  assert.ok(seed.INITIAL_INVOICES.filter(i => i.status === 'Pending').every(i => i.dueDate >= now));
  assert.ok(seed.INITIAL_PRODUCTS.every(p => p.status === m.stockStatus(p.stock, p.minStock)));
});

test('passwords: real SHA-256, and "admin" opens only the sample users', () => {
  for (const text of ['', 'abc', 'நன்றி', 'x'.repeat(200)]) assert.equal(sha256(text), createHash('sha256').update(text).digest('hex'));
  const hash = hashPasswordSync('Kadai#2026', 'salt');
  assert.deepEqual([verifyPassword('Kadai#2026', hash, 'salt'), verifyPassword('admin', hash, 'salt'), verifyPassword(hash, hash, 'salt'), verifyPassword('admin', 'admin'), verifyPassword('x', 'admin')], [true, false, false, true, false]);
});

test('every demo account of the login page exists on the server', () => {
  const server = JSON.parse(readFileSync(new URL('../server/data/users.json', import.meta.url))).map(u => u.userId);
  const page = readFileSync(new URL('../src/pages/Login.jsx', import.meta.url), 'utf8');
  const shown = [...page.matchAll(/roleKey: '[^']+',\s*id: '([^']+)'/g)].map(m => m[1]);
  assert.ok(shown.length >= 13);
  assert.deepEqual(shown.filter(id => !server.includes(id)), []);
});
