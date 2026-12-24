// Attendance page: marks per day; every percentage is counted from the marks
import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Download, Plus, XCircle } from 'lucide-react';
import DataTable from '../components/common/DataTable';
import StatCard from '../components/common/StatCard';
import ChartCard from '../components/common/ChartCard';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import Modal from '../components/common/Modal';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { attendanceSummary, lastDays, shortDay, toDay } from '../utils/metrics';
import { Line, Bar } from 'react-chartjs-2';
import '../utils/chartConfig';

const FIELD = 'w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl';
const LABEL = 'block text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1';
const PERIODS = { Today: 1, '7 days': 7, '30 days': 30 };

export default function AttendancePage() {
  const { currentUser } = useAuth();
  const { attendance: everyone, addAttendanceRecord, employees, students, departments, settings, currentOrganization } = useData();
  const { addToast } = useToast();
  // Staff, students and clients see their own days only
  const onlyOwn = ['STAFF', 'STUDENT', 'END_USER'].includes(currentUser?.role);
  const attendance = useMemo(() => (onlyOwn ? everyone.filter(a => a.name === currentUser.name) : everyone), [everyone, onlyOwn, currentUser]);
  const threshold = settings.attendanceThreshold || 75;

  const [period, setPeriod] = useState('30 days');
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState({ name: '', department: '', status: 'Present', date: toDay() });

  const all = useMemo(() => attendanceSummary(attendance, threshold), [attendance, threshold]);
  const rows = useMemo(() => lastDays(attendance, PERIODS[period]), [attendance, period]);
  const figures = useMemo(() => attendanceSummary(rows, threshold), [rows, threshold]);
  const rates = useMemo(() => new Map(all.people.map(p => [p.name, p.rate])), [all]);
  const people = [...employees, ...students];
  const departmentNames = [...new Set([...departments.map(d => d.name), ...attendance.map(a => a.department)])].filter(Boolean);
  const percent = n => (n === null || n === undefined ? '–' : `${n}%`);

  const save = e => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const known = people.find(p => p.name.toLowerCase() === form.name.trim().toLowerCase());
    addAttendanceRecord({ ...form, name: known?.name || form.name.trim(), department: form.department || known?.department || 'Operations' });
    addToast('Attendance saved', `${known?.name || form.name.trim()}: ${form.status} on ${form.date}.`, 'success');
    setIsOpen(false);
    setForm({ name: '', department: '', status: 'Present', date: toDay() });
  };

  const downloadBelow = () => {
    const csv = ['Name,Department,Attendance %', ...all.below.map(p => `"${p.name}","${p.department}",${p.rate}`)].join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    link.download = 'low-attendance.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const options = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { suggestedMin: 50, max: 100 } } };
  const columns = [
    { key: 'name', label: 'Name', sortable: true, render: a => <span className="font-semibold text-slate-900 dark:text-white">{a.name}</span> },
    { key: 'department', label: 'Department', sortable: true },
    { key: 'date', label: 'Date', sortable: true, render: a => <span className="text-xs text-slate-500 font-mono whitespace-nowrap">{a.date}</span> },
    { key: 'status', label: 'Status', sortable: true, render: a => <Badge variant={a.status === 'Present' ? 'success' : a.status === 'Absent' ? 'danger' : 'info'}>{a.status}</Badge> },
    {
      key: 'rate', label: 'All days', render: a => {
        const rate = rates.get(a.name);
        const low = rate !== null && rate < threshold;
        return <span className={`text-xs font-bold ${low ? 'text-rose-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-300'}`}>{percent(rate)}{low && ` · below ${threshold}%`}</span>;
      }
    }
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{onlyOwn ? 'My attendance' : 'Attendance'}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Counted from the daily marks of {currentOrganization?.name}. Excused leave does not lower the percentage.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">
            {Object.keys(PERIODS).map(t => (
              <button key={t} onClick={() => setPeriod(t)} aria-pressed={period === t} className={`px-3 py-1.5 rounded-lg transition-all ${period === t ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'}`}>{t}</button>
            ))}
          </div>
          {!onlyOwn && <Button variant="gradient" size="sm" icon={Plus} onClick={() => setIsOpen(true)}>Mark</Button>}
        </div>
      </div>

      {!onlyOwn && all.below.length > 0 && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm flex items-start gap-2"><AlertTriangle className="w-5 h-5 shrink-0" /><span><strong>{all.below.length} {all.below.length === 1 ? 'person is' : 'people are'} below {threshold}%:</strong> {all.below.slice(0, 4).map(p => `${p.name} (${p.rate}%)`).join(', ')}{all.below.length > 4 && ' and more'}</span></p>
          <Button variant="danger" size="sm" icon={Download} onClick={downloadBelow} className="shrink-0 text-xs font-bold">Download list</Button>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Attendance" value={percent(figures.overall)} icon={Clock} color="blue" subtext={period === 'Today' ? 'today' : `last ${period}`} />
        <StatCard title="Present" value={all.present} icon={CheckCircle2} color="emerald" subtext={all.day ? `of ${all.marked} on ${shortDay(all.day)}` : 'no marks yet'} />
        <StatCard title="Absent" value={all.absent} icon={XCircle} color="amber" subtext={all.day ? `${all.excused} more on excused leave` : 'no marks yet'} />
        <StatCard title={`Below ${threshold}%`} value={all.below.length} icon={AlertTriangle} color="rose" subtext={`of ${all.people.length} people`} />
      </div>

      {attendance.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ChartCard title="Day by day" subtitle="Share of people present">
            <div className="h-60"><Line options={options} data={{ labels: all.byDay.slice(-24).map(([d]) => shortDay(d)), datasets: [{ label: 'Attendance %', data: all.byDay.slice(-24).map(([, r]) => r), borderColor: '#2581eb', backgroundColor: 'rgba(37,129,235,.12)', fill: true, tension: 0.3 }] }} /></div>
          </ChartCard>
          <ChartCard title="By department" subtitle={`Orange is below ${threshold}%`}>
            <div className="h-60"><Bar options={options} data={{ labels: all.byDepartment.map(([n]) => n), datasets: [{ label: 'Attendance %', data: all.byDepartment.map(([, r]) => r), backgroundColor: all.byDepartment.map(([, r]) => (r < threshold ? '#e9660e' : '#2581eb')), borderRadius: 6 }] }} /></div>
          </ChartCard>
        </div>
      )}

      <DataTable columns={columns} data={rows} searchPlaceholder="Search name or department..." searchKeys={['name', 'department']}
        filterKey="department" filterLabel="Department" filterOptions={departmentNames} pageSize={10} />

      <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title="Mark attendance" subtitle="Marking the same person and day again corrects the earlier mark">
        <form onSubmit={save} className="space-y-4">
          <div>
            <label htmlFor="att-name" className={LABEL}>Name *</label>
            <input id="att-name" required list="att-people" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className={FIELD} />
            <datalist id="att-people">{people.map(p => <option key={p.id} value={p.name} />)}</datalist>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="att-date" className={LABEL}>Date</label>
              <input id="att-date" type="date" required max={toDay()} value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} className={FIELD} />
            </div>
            <div>
              <label htmlFor="att-status" className={LABEL}>Status</label>
              <select id="att-status" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })} className={FIELD}>
                <option>Present</option><option>Absent</option><option>Excused Leave</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="att-dep" className={LABEL}>Department</label>
            <select id="att-dep" value={form.department} onChange={e => setForm({ ...form, department: e.target.value })} className={FIELD}>
              <option value="">Department of the person</option>
              {departmentNames.map(d => <option key={d}>{d}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-3">
            <Button type="button" variant="secondary" size="sm" onClick={() => setIsOpen(false)}>Cancel</Button>
            <Button type="submit" variant="gradient" size="sm">Save</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
