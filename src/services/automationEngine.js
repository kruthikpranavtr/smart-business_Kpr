// The automation rules of the app. They look at the real records and change them.
// runRules() is a pure function: it gets the records and returns the changed ones, so it can be tested alone.

import { matchesTenant } from '../utils/tenantUtils.js';
import { newId } from '../utils/ids.js';
import { stockStatus, toDay } from '../utils/metrics.js';

export const BIG_SALE = 15000;
export const BIG_EXPENSE = 20000;
export const VIP_SPEND = 50000;

const money = (amount, org) => `${org.currencySymbol || '₹'}${Number(amount).toLocaleString('en-IN')}`;

// Each rule returns the alerts it makes; it changes `state` directly. Every rule may run again on the
// same records without repeating itself, because it leaves a mark (a status, a task, an alert key).
const RULES = {
  LOW_STOCK: ({ state, own, org, today, seen }) => own(state.products)
    .filter(p => stockStatus(p.stock, p.minStock) !== 'Healthy')
    .flatMap(p => {
      const open = own(state.tasks).some(t => t.productId === p.id && t.status !== 'Completed');
      const key = `stock:${p.id}:${stockStatus(p.stock, p.minStock)}`;
      if (!open) {
        state.tasks = [{
          id: newId('TSK'), orgId: org.id, productId: p.id, title: `Restock ${p.name}`, assignedTo: 'Stock team', department: 'Inventory & Stock',
          priority: 'High', deadline: today, status: 'Pending', progress: 0, madeBy: 'Automation'
        }, ...state.tasks];
      }
      if (open && seen(key)) return [];
      return [{ key, type: 'Inventory Alert', severity: Number(p.stock) <= 0 ? 'danger' : 'warning', targetPage: 'inventory',
        title: `${Number(p.stock) <= 0 ? 'Out of stock' : 'Low stock'}: ${p.name}`, message: `${p.stock} left, the minimum is ${p.minStock}. A restock task is on the task board.` }];
    }),

  OVERDUE_INVOICE: ({ state, own, org, today, seen }) => {
    const late = own(state.invoices).filter(i => (i.status === 'Pending' && i.dueDate < today) || (i.status === 'Overdue' && !seen(`invoice:${i.id}`)));
    const ids = new Set(late.map(i => i.id));
    if (ids.size) state.invoices = state.invoices.map(i => (ids.has(i.id) ? { ...i, status: 'Overdue' } : i));
    return late.map(i => ({ key: `invoice:${i.id}`, type: 'Payment Alert', severity: 'danger', targetPage: 'invoices',
      title: `Overdue: ${i.invoiceNumber || i.id} (${i.customer})`, message: `${money(i.total, org)} was due on ${i.dueDate}.` }));
  },

  LATE_TASK: ({ state, own, today, seen }) => {
    const late = own(state.tasks).filter(t => t.status !== 'Completed' && ((t.deadline && t.deadline < today && t.status !== 'Overdue') || (t.status === 'Overdue' && !seen(`task:${t.id}`))));
    const ids = new Set(late.map(t => t.id));
    if (ids.size) state.tasks = state.tasks.map(t => (ids.has(t.id) ? { ...t, status: 'Overdue', priority: 'High' } : t));
    return late.map(t => ({ key: `task:${t.id}`, type: 'Task Alert', severity: 'warning', targetPage: 'tasks', title: `Late task: ${t.title}`, message: `${t.assignedTo || 'Nobody'} had to finish it by ${t.deadline}.` }));
  },

  VIP_CUSTOMER: ({ state, own, org, event }) => {
    if (!event.sale) return [];
    const customer = own(state.customers).find(c => c.name.toLowerCase() === String(event.sale.customer || '').toLowerCase());
    if (!customer || customer.totalSpent <= VIP_SPEND || customer.status.includes('VIP')) return [];
    state.customers = state.customers.map(c => (c.id === customer.id ? { ...c, status: 'VIP Enterprise' } : c));
    return [{ type: 'Customer Alert', severity: 'success', targetPage: 'customers', title: `New VIP: ${customer.name}`, message: `${customer.name} has now spent ${money(customer.totalSpent, org)}.` }];
  },

  BIG_SALE: ({ org, event }) => (event.sale && event.sale.status === 'Completed' && event.sale.amount >= BIG_SALE
    ? [{ type: 'Sales Alert', severity: 'success', targetPage: 'sales', title: 'Big sale', message: `${event.sale.customer} bought for ${money(event.sale.amount, org)} (${event.sale.id}).` }] : []),

  BIG_EXPENSE: ({ org, event }) => (event.expense && event.expense.amount >= BIG_EXPENSE
    ? [{ type: 'Expense Alert', severity: 'warning', targetPage: 'expenses', title: 'Big expense', message: `${event.expense.title}: ${money(event.expense.amount, org)}. Please check it.` }] : [])
};

/**
 * @param records { products, tasks, invoices, customers, notifications, automationRules, automationLog } of all businesses
 * @param org     the business whose rules run
 * @param event   what just happened: { sale } or { expense }, or empty
 * @param onlyRule run this one rule even when it is switched off (the "Run now" button)
 */
export function runRules(records, org, event = {}, { today = toDay(), now = new Date().toISOString(), onlyRule = null } = {}) {
  const state = { ...records };
  const own = rows => rows.filter(r => matchesTenant(r, org));
  const keys = new Set(own(state.notifications).map(n => n.key).filter(Boolean));
  let fired = 0;

  for (const rule of own(state.automationRules)) {
    if (onlyRule ? rule.id !== onlyRule : !rule.enabled) continue;
    const run = RULES[rule.kind];
    if (!run) continue;
    const alerts = run({ state, own, org, event, today, seen: key => keys.has(key) });
    if (onlyRule || alerts.length) {
      state.automationRules = state.automationRules.map(r => (r.id === rule.id ? { ...r, executionCount: r.executionCount + alerts.length, lastRunAt: now } : r));
    }
    if (!alerts.length) continue;
    fired += alerts.length;
    state.notifications = [...alerts.map(a => ({ ...a, id: newId('NOTIF'), orgId: org.id, createdAt: now, read: false })), ...state.notifications];
    state.automationLog = [...alerts.map(a => ({ id: newId('LOG'), orgId: org.id, rule: rule.name, outcome: `${a.title}. ${a.message}`, at: now })), ...(state.automationLog || [])].slice(0, 200);
  }
  return { state, fired };
}
