// Analytics page: every chart is worked out from the records of the business
import React, { useMemo, useState } from 'react';
import { AlertTriangle, BarChart3, CheckSquare, Clock, Download, GraduationCap, IndianRupee, Package, TrendingUp, Users } from 'lucide-react';
import ChartCard from '../components/common/ChartCard';
import StatCard from '../components/common/StatCard';
import Button from '../components/common/Button';
import { useData } from '../context/DataContext';
import { attendanceSummary, completedSales, groupTotals, lastMonths, monthlyTotals, salesByCategory, shortMoney, taskSummary, weekdayAverages, weeklyTasks } from '../utils/metrics';
import { Bar, Doughnut } from 'react-chartjs-2';
import '../utils/chartConfig';

const COLORS = ['#2581eb', '#e9660e', '#7bb2f5', '#f69a5c', '#1b5fae', '#b95410', '#b9d6fa', '#64748b'];
const BASE = { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'top' } } };
const PLAIN = { ...BASE, plugins: { legend: { display: false } } };

const Nothing = ({ children }) => <div className="h-full flex items-center justify-center text-sm text-slate-500 text-center px-6">{children}</div>;

export default function AnalyticsPage({ onNavigate }) {
  const { sales, invoices, expenses, transactions, tasks, products, attendance, employees, students, customers, settings, stats, currentOrganization } = useData();
  const curr = currentOrganization?.currencySymbol || '₹';
  const threshold = settings.attendanceThreshold || 75;
  const [monthCount, setMonthCount] = useState(6);
  const [tab, setTab] = useState('financial');

  const money = useMemo(() => {
    const months = lastMonths(monthCount);
    const income = sales.length ? completedSales(sales).map(s => ({ date: s.date, amount: s.amount }))
      : invoices.length ? invoices.filter(i => i.status === 'Paid').map(i => ({ date: i.date, amount: i.total }))
        : transactions.filter(t => t.transactionType === 'INCOME').map(t => ({ date: t.transactionDate, amount: t.amount }));
    return { months, income: monthlyTotals(income, r => r.amount, months), costs: monthlyTotals(expenses, e => e.amount, months) };
  }, [sales, invoices, transactions, expenses, monthCount]);
  const work = useMemo(() => ({ ...taskSummary(tasks), weeks: weeklyTasks(tasks, 6) }), [tasks]);
  const present = useMemo(() => attendanceSummary(attendance, threshold), [attendance, threshold]);
  const stock = useMemo(() => groupTotals(products, p => p.category, p => p.price * p.stock), [products]);
  const categories = useMemo(() => salesByCategory(sales), [sales]);
  const weekdays = useMemo(() => weekdayAverages(sales), [sales]);

  const profit = stats.revenue - stats.expenses;
  const margin = stats.revenue ? Math.round((profit / stats.revenue) * 100) : null;
  const best = present.byDepartment[0];

  const tabs = [
    { id: 'financial', label: 'Money', icon: IndianRupee },
    { id: 'tasks', label: 'Tasks', icon: CheckSquare },
    { id: 'attendance', label: 'Attendance', icon: GraduationCap },
    ...(products.length ? [{ id: 'inventory', label: 'Stock', icon: Package }] : []),
    { id: 'people', label: 'People', icon: Users }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Analytics</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Worked out live from the records of {currentOrganization?.name}.</p>
        </div>
        <Button variant="gradient" size="sm" icon={Download} onClick={() => onNavigate('reports')}>Reports</Button>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-200 dark:border-slate-800">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} aria-pressed={tab === t.id} className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${tab === t.id ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
            <t.icon className="w-4 h-4" /><span>{t.label}</span>
          </button>
        ))}
      </div>

      {tab === 'financial' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard title="Income, 30 days" value={shortMoney(stats.revenue, curr)} icon={TrendingUp} color="emerald" change={stats.revenueGrowth && `${stats.revenueGrowth.percent > 0 ? '+' : ''}${stats.revenueGrowth.percent}%`} isPositive={stats.revenueGrowth?.up} subtext="against the 30 days before" />
            <StatCard title="Costs, 30 days" value={shortMoney(stats.expenses, curr)} icon={BarChart3} color="amber" subtext="all recorded expenses" />
            <StatCard title={profit >= 0 ? 'Left over' : 'Loss'} value={shortMoney(profit, curr)} icon={IndianRupee} color={profit >= 0 ? 'blue' : 'rose'} subtext={margin === null ? 'no income yet' : `${margin}% of the income`} />
          </div>
          <ChartCard title="Income and costs by month" subtitle="The current month is not over yet" actions={
            <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs font-bold">
              {[3, 6].map(n => <button key={n} onClick={() => setMonthCount(n)} aria-pressed={monthCount === n} className={`px-2.5 py-1 rounded ${monthCount === n ? 'bg-white dark:bg-slate-900 text-blue-600' : 'text-slate-500'}`}>{n} months</button>)}
            </div>}>
            <div className="h-72"><Bar options={BASE} data={{ labels: money.months.map(m => m.label), datasets: [
              { label: `Income (${curr})`, data: money.income, backgroundColor: '#2581eb', borderRadius: 6 }, { label: `Costs (${curr})`, data: money.costs, backgroundColor: '#e9660e', borderRadius: 6 }] }} /></div>
          </ChartCard>
          {sales.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <ChartCard title="Sales by category" subtitle="All completed sales"><div className="h-64"><Doughnut options={{ ...BASE, plugins: { legend: { position: 'bottom' } } }} data={{ labels: categories.map(([n]) => n), datasets: [{ data: categories.map(([, v]) => v), backgroundColor: COLORS, borderWidth: 0 }] }} /></div></ChartCard>
              <ChartCard title="Average sales by weekday" subtitle="Last 8 weeks"><div className="h-64"><Bar options={PLAIN} data={{ labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], datasets: [{ label: curr, data: weekdays, backgroundColor: '#2581eb', borderRadius: 6 }] }} /></div></ChartCard>
            </div>
          )}
        </div>
      )}

      {tab === 'tasks' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard title="Finished" value={work.completed} icon={CheckSquare} color="emerald" subtext={work.completionRate === null ? 'no tasks yet' : `${work.completionRate}% of all tasks`} />
            <StatCard title="Finished on time" value={work.onTimeRate === null ? '–' : `${work.onTimeRate}%`} icon={Clock} color="blue" subtext="of the finished tasks with a deadline" />
            <StatCard title="Late now" value={work.overdue} icon={AlertTriangle} color="rose" subtext={work.overdueTasks[0]?.title || 'nothing is late'} />
          </div>
          <ChartCard title="Tasks finished each week" subtitle="Orange: finished after the deadline">
            <div className="h-72">{work.completed ? <Bar options={{ ...BASE, scales: { x: { stacked: true }, y: { stacked: true, ticks: { precision: 0 } } } }} data={{ labels: work.weeks.map(w => `to ${w.label}`), datasets: [
              { label: 'On time', data: work.weeks.map(w => w.done - w.late), backgroundColor: '#2581eb', borderRadius: 6 }, { label: 'Late', data: work.weeks.map(w => w.late), backgroundColor: '#e9660e', borderRadius: 6 }] }} /> : <Nothing>Finish a task on the task board to see it here.</Nothing>}</div>
          </ChartCard>
        </div>
      )}

      {tab === 'attendance' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard title="Attendance" value={present.overall === null ? '–' : `${present.overall}%`} icon={Clock} color="blue" subtext={`${attendance.length} marks`} />
            <StatCard title={`Below ${threshold}%`} value={present.below.length} icon={AlertTriangle} color="rose" subtext={present.below.slice(0, 2).map(p => p.name).join(', ') || 'nobody'} />
            <StatCard title="Best department" value={best ? `${best[1]}%` : '–'} icon={GraduationCap} color="emerald" subtext={best?.[0] || 'no marks yet'} />
          </div>
          <ChartCard title="Attendance by department" subtitle={`Orange is below ${threshold}%`}>
            <div className="h-72">{present.byDepartment.length ? <Bar options={{ ...PLAIN, scales: { y: { suggestedMin: 50, max: 100 } } }} data={{ labels: present.byDepartment.map(([n]) => n), datasets: [{ label: '%', data: present.byDepartment.map(([, r]) => r), backgroundColor: present.byDepartment.map(([, r]) => (r < threshold ? '#e9660e' : '#2581eb')), borderRadius: 6 }] }} /> : <Nothing>No attendance has been marked yet.</Nothing>}</div>
          </ChartCard>
        </div>
      )}

      {tab === 'inventory' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard title="Stock value" value={shortMoney(stats.inventoryValuation, curr)} icon={Package} color="blue" subtext={`${products.length} products`} />
            <StatCard title="Enough stock" value={`${Math.round((products.filter(p => p.status === 'Healthy').length / products.length) * 100)}%`} icon={Package} color="emerald" subtext={`${stats.lowStockCount} low`} />
            <StatCard title="Out of stock" value={stats.outOfStockCount} icon={AlertTriangle} color="rose" subtext={products.filter(p => p.stock <= 0).map(p => p.name).slice(0, 2).join(', ') || 'nothing is missing'} />
          </div>
          <ChartCard title="Stock value by category" subtitle="Price x pieces in stock">
            <div className="h-72"><Doughnut options={{ ...BASE, plugins: { legend: { position: 'bottom' } } }} data={{ labels: stock.map(([n]) => n), datasets: [{ data: stock.map(([, v]) => v), backgroundColor: COLORS, borderWidth: 0 }] }} /></div>
          </ChartCard>
        </div>
      )}

      {tab === 'people' && (() => {
        const list = students.length ? students : customers;
        const groups = students.length ? groupTotals(students, s => s.department, () => 1) : groupTotals(customers, c => c.status, () => 1);
        const staff = groupTotals(employees, e => e.department, () => 1);
        const name = currentOrganization?.terminology?.customerTerm || 'Customers';
        return (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <StatCard title={name} value={list.length} icon={Users} color="blue" subtext="on record" />
              <StatCard title="Staff" value={employees.length} icon={Users} color="emerald" subtext={`${staff.length} departments`} />
              <StatCard title="Accounts" value={stats.actualUsersCount} icon={Clock} color="blue" subtext={`${stats.activeUsers} active`} />
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <ChartCard title={`${name} by ${students.length ? 'department' : 'level'}`}><div className="h-64">{groups.length ? <Doughnut options={{ ...BASE, plugins: { legend: { position: 'bottom' } } }} data={{ labels: groups.map(([n]) => n), datasets: [{ data: groups.map(([, v]) => v), backgroundColor: COLORS, borderWidth: 0 }] }} /> : <Nothing>Nobody is on record yet.</Nothing>}</div></ChartCard>
              <ChartCard title="Staff by department"><div className="h-64">{staff.length ? <Bar options={{ ...PLAIN, indexAxis: 'y', scales: { x: { ticks: { precision: 0 } } } }} data={{ labels: staff.map(([n]) => n), datasets: [{ data: staff.map(([, v]) => v), backgroundColor: '#2581eb', borderRadius: 6 }] }} /> : <Nothing>No staff yet.</Nothing>}</div></ChartCard>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
