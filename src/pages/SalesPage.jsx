// Sales page: counter sale with stock, order list and the trend of the last 30 days
import React, { useMemo, useState } from 'react';
import { CreditCard, IndianRupee, Plus, ShoppingBag, Trash2, TrendingUp } from 'lucide-react';
import DataTable from '../components/common/DataTable';
import StatCard from '../components/common/StatCard';
import ChartCard from '../components/common/ChartCard';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { completedSales, dailyTotals, salesSummary, shortDay, shortMoney } from '../utils/metrics';
import { Line } from 'react-chartjs-2';
import '../utils/chartConfig';

const FIELD = 'w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl';
const LABEL = 'block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1';
const EMPTY = { customer: '', note: '', amount: '', paymentMethod: 'UPI', status: 'Completed', items: [] };

export default function SalesPage() {
  const { sales, products, customers, addSale, updateSaleStatus, currentOrganization } = useData();
  const { addToast } = useToast();
  const curr = currentOrganization?.currencySymbol || '₹';
  const money = n => `${curr}${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');

  const itemsTotal = form.items.reduce((t, i) => t + i.quantity * i.price, 0);
  const total = form.items.length ? itemsTotal : Number(form.amount) || 0;

  const addItem = id => {
    const p = products.find(x => x.id === id);
    if (!p || form.items.some(i => i.productId === id)) return;
    setForm({ ...form, items: [...form.items, { productId: p.id, name: p.name, category: p.category, price: p.price, quantity: 1 }] });
  };
  const setQuantity = (id, value) => setForm({ ...form, items: form.items.map(i => (i.productId === id ? { ...i, quantity: Math.max(1, Math.floor(Number(value)) || 1) } : i)) });

  const handleSave = e => {
    e.preventDefault();
    if (!form.items.length && !form.note.trim()) return setError('Choose a product, or write what was sold.');
    if (total <= 0) return setError('The amount must be more than 0.');
    const sale = addSale({
      customer: form.customer.trim() || 'Walk-in customer',
      product: form.items.length ? form.items.map(i => `${i.name} x ${i.quantity}`).join(', ') : form.note.trim(),
      items: form.items, amount: total, paymentMethod: form.paymentMethod, status: form.status
    });
    if (sale.error) return setError(sale.error);
    addToast('Sale saved', `${money(sale.amount)} from ${sale.customer}.${form.items.length && sale.status === 'Completed' ? ' The stock is updated.' : ''}`, 'success');
    setForm(EMPTY);
    setError('');
    setIsOpen(false);
  };

  const handleStatus = (sale, status) => {
    updateSaleStatus(sale.id, status);
    addToast('Order changed', `${sale.id} is now ${status}.`, 'info');
  };

  const summary = useMemo(() => salesSummary(sales), [sales]);
  const trend = useMemo(() => dailyTotals(completedSales(sales), s => s.amount, 30), [sales]);
  const chart = {
    labels: trend.map(d => shortDay(d.day)),
    datasets: [{ label: `Sales (${curr})`, data: trend.map(d => d.total), borderColor: '#2581eb', backgroundColor: 'rgba(37, 129, 235, 0.12)', fill: true, tension: 0.3, borderWidth: 2.5, pointRadius: 2 }]
  };

  const columns = [
    { key: 'id', label: 'Order ID', sortable: true, render: s => <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">{s.id}</span> },
    { key: 'customer', label: 'Customer', sortable: true, render: s => <span className="font-semibold text-slate-900 dark:text-white">{s.customer}</span> },
    { key: 'product', label: 'Sold', sortable: true, render: s => <span title={s.product} className="text-xs text-slate-600 dark:text-slate-300 max-w-xs truncate block">{s.product}</span> },
    { key: 'amount', label: 'Amount', sortable: true, render: s => <span className="font-bold text-xs text-slate-900 dark:text-white">{money(s.amount)}</span> },
    { key: 'date', label: 'Date', sortable: true, render: s => <span className="text-xs text-slate-500 font-mono whitespace-nowrap">{s.date}</span> },
    {
      key: 'status', label: 'Status', sortable: true, render: s => (
        <div className="flex items-center gap-2">
          <Badge variant={s.status === 'Completed' ? 'success' : s.status === 'Cancelled' ? 'danger' : 'info'}>{s.status}</Badge>
          {s.status === 'Pending' && <button onClick={() => handleStatus(s, 'Completed')} className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-semibold">Mark paid</button>}
          {s.status !== 'Cancelled' && <button onClick={() => handleStatus(s, 'Cancelled')} className="text-xs text-slate-500 hover:text-rose-600 hover:underline">Cancel</button>}
        </div>
      )
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Sales</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Every order of {currentOrganization?.name}. A sale with products takes them out of the stock.</p>
        </div>
        <Button variant="gradient" size="sm" icon={Plus} onClick={() => { setError(''); setIsOpen(true); }} className="shadow-sm shadow-blue-500/20">New sale</Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Today" value={shortMoney(summary.today, curr)} icon={TrendingUp} color="blue" subtext={`${summary.todayCount} ${summary.todayCount === 1 ? 'order' : 'orders'} today`} />
        <StatCard title="Last 30 days" value={shortMoney(summary.total, curr)} icon={ShoppingBag} color="emerald" change={summary.growth && `${summary.growth.percent > 0 ? '+' : ''}${summary.growth.percent}%`} isPositive={summary.growth?.up} subtext={summary.growth ? 'against the 30 days before' : 'completed orders'} />
        <StatCard title="Orders" value={summary.count} icon={CreditCard} color="blue" subtext={`last 30 days, ${summary.pending} pending`} />
        <StatCard title="Average order" value={shortMoney(summary.average, curr)} icon={IndianRupee} color="blue" change={summary.averageGrowth && `${summary.averageGrowth.percent > 0 ? '+' : ''}${summary.averageGrowth.percent}%`} isPositive={summary.averageGrowth?.up} subtext="last 30 days" />
      </div>

      <ChartCard title="Sales of the last 30 days" subtitle="Completed orders, day by day">
        <div className="h-64">
          <Line data={chart} options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true }, x: { ticks: { maxTicksLimit: 8 } } } }} />
        </div>
      </ChartCard>

      <DataTable columns={columns} data={sales} searchPlaceholder="Search order, customer, product..." searchKeys={['id', 'customer', 'product']}
        filterKey="status" filterLabel="Status" filterOptions={['Completed', 'Pending', 'Cancelled']} pageSize={8} />

      <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title="New sale" subtitle="Choose products, or write a service with its amount">
        <form onSubmit={handleSave} className="space-y-4">
          {error && <p role="alert" className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-semibold">{error}</p>}
          <div>
            <label htmlFor="sale-customer" className={LABEL}>Customer</label>
            <input id="sale-customer" list="sale-customers" value={form.customer} onChange={e => setForm({ ...form, customer: e.target.value })} placeholder="Walk-in customer" className={FIELD} />
            <datalist id="sale-customers">{customers.map(c => <option key={c.id} value={c.name} />)}</datalist>
          </div>

          {products.length > 0 && (
            <div>
              <label htmlFor="sale-product" className={LABEL}>Add a product</label>
              <select id="sale-product" value="" onChange={e => addItem(e.target.value)} className={FIELD}>
                <option value="">Choose...</option>
                {products.map(p => <option key={p.id} value={p.id} disabled={p.stock <= 0}>{p.name} · {money(p.price)} · {p.stock > 0 ? `${p.stock} in stock` : 'out of stock'}</option>)}
              </select>
            </div>
          )}

          {form.items.map(i => (
            <div key={i.productId} className="flex items-center gap-2 text-sm">
              <span className="flex-1 min-w-0 truncate text-slate-800 dark:text-slate-200">{i.name}</span>
              <input type="number" min="1" aria-label={`Quantity of ${i.name}`} value={i.quantity} onChange={e => setQuantity(i.productId, e.target.value)} className={`${FIELD} !w-20`} />
              <span className="w-20 text-right font-semibold text-slate-900 dark:text-white">{money(i.quantity * i.price)}</span>
              <button type="button" aria-label={`Remove ${i.name}`} onClick={() => setForm({ ...form, items: form.items.filter(x => x.productId !== i.productId) })} className="p-2 text-slate-400 hover:text-rose-600"><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}

          {!form.items.length && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="sale-note" className={LABEL}>{products.length ? 'Or a service' : 'What was sold'}</label>
                <input id="sale-note" value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} placeholder="e.g. Website support, one month" className={FIELD} />
              </div>
              <div>
                <label htmlFor="sale-amount" className={LABEL}>Amount ({curr})</label>
                <input id="sale-amount" type="number" min="0" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} className={FIELD} />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="sale-payment" className={LABEL}>Paid by</label>
              <select id="sale-payment" value={form.paymentMethod} onChange={e => setForm({ ...form, paymentMethod: e.target.value })} className={FIELD}>
                {['UPI', 'Cash', 'Card', 'Bank Transfer', 'Pay later'].map(m => <option key={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="sale-status" className={LABEL}>Status</label>
              <select id="sale-status" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })} className={FIELD}>
                <option value="Completed">Completed (paid)</option>
                <option value="Pending">Pending</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-3">
            <span className="text-lg font-bold text-slate-900 dark:text-white" data-testid="sale-total">{money(total)}</span>
            <div className="flex gap-3">
              <Button type="button" variant="secondary" size="sm" onClick={() => setIsOpen(false)}>Cancel</Button>
              <Button type="submit" variant="gradient" size="sm">Save sale</Button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
