// Admin Dashboard for SMARTORA
// Universal Multi-Tenant SaaS Platform with dynamic industry metrics and automated insights

import React, { useState, useMemo } from 'react';
import {
  Users,
  CheckSquare,
  TrendingUp,
  Receipt,
  Bell,
  Sparkles,
  Plus,
  ArrowRight,
  Clock,
  Calendar,
  Package,
  Factory,
  Layers,
  Zap,
  DollarSign,
  Store,
  Utensils,
  Laptop,
  Stethoscope,
  GraduationCap,
  AlertTriangle,
  CheckCircle2,
  BedDouble,
  BookOpen
} from 'lucide-react';
import { worksWithRooms } from '../config/access';
import StatCard from '../components/common/StatCard';
import ChartCard from '../components/common/ChartCard';
import AIInsightCard from '../components/ai/AIInsightCard';
import Button from '../components/common/Button';
import Badge from '../components/common/Badge';
import { useData } from '../context/DataContext';
import { useAuth } from '../context/AuthContext';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import '../utils/chartConfig';
import { completedSales, invoiceTotals, lastMonths, monthlyTotals, salesByCategory, shortMoney, weekdayAverages } from '../utils/metrics';

import CollegeHODDashboard from './college/CollegeHODDashboard';
import CollegeFacultyDashboard from './college/CollegeFacultyDashboard';
import CollegeStudentDashboard from './college/CollegeStudentDashboard';
import HotelFrontDeskPage from './hotel/HotelFrontDeskPage';
import HotelHousekeepingPage from './hotel/HotelHousekeepingPage';

export default function Dashboard({ onNavigate }) {
  const { currentUser } = useAuth();
  const {
    stats,
    tasks,
    sales,
    invoices,
    products,
    suppliers,
    projects,
    appointments,
    currentOrganization,
    students = [],
    courses = [],
    subjects = [],
    exams = [],
    rooms = [],
    reservations = [],
    housekeeping = [],
    expenses = [],
    employees = [],
    transactions = []
  } = useData();

  const [monthCount, setMonthCount] = useState(6);

  const curr = currentOrganization?.currencySymbol || '₹';
  const orgType = currentOrganization?.type || 'Retail Shop';

  // Role-specific automated portal dispatch
  if (currentUser?.role === 'HOD') {
    return <CollegeHODDashboard onNavigate={onNavigate} />;
  }
  if (currentUser?.role === 'FACULTY') {
    return <CollegeFacultyDashboard onNavigate={onNavigate} />;
  }
  if (currentUser?.role === 'STUDENT') {
    return <CollegeStudentDashboard onNavigate={onNavigate} />;
  }
  if (orgType.includes('Hotel') || orgType.includes('Resort') || worksWithRooms(currentUser)) {
    const deptLower = (currentUser?.department || '').toLowerCase();
    const desigLower = (currentUser?.designation || '').toLowerCase();
    if (deptLower.includes('front desk') || desigLower.includes('front desk') || desigLower.includes('receptionist')) {
      return <HotelFrontDeskPage onNavigate={onNavigate} />;
    }
    if (deptLower.includes('housekeeping') || desigLower.includes('housekeeping')) {
      return <HotelHousekeepingPage onNavigate={onNavigate} />;
    }
  }

  // Dynamic Stat Cards based on Organization Type
  const statCardsData = useMemo(() => {
    if (orgType.includes('College') || orgType.includes('Education')) {
      return [
        {
          title: 'Enrolled Scholars',
          value: `${students.length}`,
          change: `${students.filter(s => s.attendance !== null && s.attendance < 75).length} below 75%`,
          isPositive: false,
          subtitle: 'On the student list',
          icon: GraduationCap,
          color: 'blue',
          onClick: () => onNavigate('students')
        },
        {
          title: 'Faculty Mentors',
          value: `${employees.length}`,
          subtitle: 'Teaching staff on record',
          icon: Users,
          color: 'sky',
          onClick: () => onNavigate('employees')
        },
        {
          title: 'Curriculum & Courses',
          value: `${courses.length} Programs`,
          change: `${subjects.length} Subjects`,
          isPositive: true,
          subtitle: 'Degree programs',
          icon: BookOpen,
          color: 'emerald',
          onClick: () => onNavigate('academic')
        },
        {
          title: 'Scheduled Examinations',
          value: `${exams.length} Exams`,
          subtitle: 'On the exam calendar',
          icon: Calendar,
          color: 'amber',
          onClick: () => onNavigate('academic')
        }
      ];
    }

    if (orgType.includes('Hotel') || orgType.includes('Resort')) {
      const occRate = rooms.length > 0 ? Math.round((rooms.filter(r => r.status === 'OCCUPIED').length / rooms.length) * 100) : 0;
      return [
        {
          title: 'Property Occupancy',
          value: `${occRate}%`,
          change: `${rooms.filter(r => r.status === 'OCCUPIED').length} of ${rooms.length} Keys`,
          isPositive: true,
          subtitle: 'Current guest occupancy rate',
          icon: BedDouble,
          color: 'blue',
          onClick: () => onNavigate('rooms')
        },
        {
          title: 'Available Keys',
          value: `${rooms.filter(r => r.status === 'AVAILABLE').length} Rooms`,
          change: 'Clean & Ready',
          isPositive: true,
          subtitle: 'Ready for check-in & walk-ins',
          icon: CheckCircle2,
          color: 'emerald',
          onClick: () => onNavigate('rooms')
        },
        {
          title: 'Arrivals & In-House',
          value: `${reservations.filter(r => r.status === 'CHECKED_IN').length} Guests`,
          change: `${reservations.filter(r => r.status === 'CONFIRMED').length} Pending Arrival`,
          isPositive: true,
          subtitle: 'Front desk guest manifest',
          icon: Users,
          color: 'sky',
          onClick: () => onNavigate('front-desk')
        },
        {
          title: 'Housekeeping Queue',
          value: `${housekeeping.filter(h => h.state === 'DIRTY').length} Rooms`,
          change: `${housekeeping.filter(h => h.state === 'IN_PROGRESS').length} In Progress`,
          isPositive: housekeeping.filter(h => h.state === 'DIRTY').length === 0,
          subtitle: 'Turnover sterilization backlog',
          icon: Clock,
          color: housekeeping.filter(h => h.state === 'DIRTY').length > 0 ? 'amber' : 'emerald',
          onClick: () => onNavigate('housekeeping')
        }
      ];
    }

    if (orgType.includes('Company') || orgType.includes('Startup')) {
      return [
        {
          title: 'Sales, last 30 days',
          value: shortMoney(stats.revenue, curr),
          change: stats.revenueGrowth && `${stats.revenueGrowth.percent > 0 ? '+' : ''}${stats.revenueGrowth.percent}%`,
          isPositive: stats.revenueGrowth?.up,
          subtitle: stats.revenueGrowth ? 'against the 30 days before' : 'completed sales',
          icon: TrendingUp,
          color: 'blue',
          onClick: () => onNavigate('invoices')
        },
        {
          title: 'Active Client Projects',
          value: `${stats.activeProjectsCount}`,
          subtitle: `${projects.length} projects in all`,
          icon: Layers,
          color: 'sky',
          onClick: () => onNavigate('projects')
        },
        {
          title: 'Open Tasks',
          value: `${stats.pendingTasksLive + stats.overdueTasksLive}`,
          change: `${stats.overdueTasksLive} Overdue`,
          isPositive: stats.overdueTasksLive === 0,
          subtitle: `${stats.completedTasksLive} finished so far`,
          icon: CheckSquare,
          color: 'amber',
          onClick: () => onNavigate('tasks')
        },
        {
          title: 'Automation Rules',
          value: `${stats.activeRulesCount} on`,
          change: `${stats.automationRuns} actions`,
          isPositive: true,
          subtitle: 'Watching your records',
          icon: Zap,
          color: 'emerald',
          onClick: () => onNavigate('automation')
        }
      ];
    }

    if (orgType.includes('Restaurant')) {
      return [
        {
          title: 'Sales, last 30 days',
          value: shortMoney(stats.revenue, curr),
          change: stats.revenueGrowth && `${stats.revenueGrowth.percent > 0 ? '+' : ''}${stats.revenueGrowth.percent}%`,
          isPositive: stats.revenueGrowth?.up,
          subtitle: 'Dine-in and delivery',
          icon: TrendingUp,
          color: 'blue',
          onClick: () => onNavigate('sales')
        },
        {
          title: 'Table Reservations',
          value: `${stats.upcomingAppointmentsCount} Tables`,
          subtitle: 'Confirmed and waiting',
          icon: Calendar,
          color: 'sky',
          onClick: () => onNavigate('appointments')
        },
        {
          title: 'Kitchen Inventory Items',
          value: `${stats.totalProducts} Items`,
          change: `${stats.lowStockCount} Low`,
          isPositive: stats.lowStockCount === 0,
          subtitle: `${stats.outOfStockCount} out of stock`,
          icon: Package,
          color: 'amber',
          onClick: () => onNavigate('inventory')
        },
        {
          title: 'Automation Rules',
          value: `${stats.activeRulesCount} on`,
          change: `${stats.automationRuns} actions`,
          isPositive: true,
          subtitle: 'Watching your records',
          icon: Zap,
          color: 'emerald',
          onClick: () => onNavigate('automation')
        }
      ];
    }

    // Default: Retail Shop / Supermarket (e.g. ABC Retail Store)
    return [
      {
        title: 'Sales, last 30 days',
        value: shortMoney(stats.revenue, curr),
        change: stats.revenueGrowth && `${stats.revenueGrowth.percent > 0 ? '+' : ''}${stats.revenueGrowth.percent}%`,
        isPositive: stats.revenueGrowth?.up,
        subtitle: stats.revenueGrowth ? 'against the 30 days before' : 'completed sales',
        icon: TrendingUp,
        color: 'blue',
        onClick: () => onNavigate('sales')
      },
      {
        title: 'Open Invoices',
        value: shortMoney(stats.pendingInvoicesTotal, curr),
        change: `${invoices.filter(i => i.status === 'Overdue').length} Overdue`,
        isPositive: false,
        subtitle: 'Invoices not paid yet',
        icon: Receipt,
        color: 'amber',
        onClick: () => onNavigate('invoices')
      },
      {
        title: 'Products',
        value: stats.totalProducts,
        change: `${stats.lowStockCount} Low Stock`,
        isPositive: false,
        subtitle: `${stats.outOfStockCount} out of stock`,
        icon: Package,
        color: 'rose',
        onClick: () => onNavigate('inventory')
      },
      {
        title: 'Automation Rules',
        value: `${stats.activeRulesCount} on`,
        change: `${stats.automationRuns} actions`,
        isPositive: true,
        subtitle: 'Watching your records',
        icon: Zap,
        color: 'emerald',
        onClick: () => onNavigate('automation')
      }
    ];
  }, [stats, currentOrganization, orgType, curr, sales, invoices, students, employees, courses, subjects, exams, rooms, reservations, housekeeping, projects]);

  // The charts are worked out from the records of this business
  const months = lastMonths(monthCount);
  const income = sales.length
    ? completedSales(sales).map(s => ({ date: s.date, amount: s.amount }))
    : invoices.length
      ? invoices.filter(i => i.status === 'Paid').map(i => ({ date: i.date, amount: i.total }))
      : transactions.filter(t => t.transactionType === 'INCOME').map(t => ({ date: t.transactionDate, amount: t.amount }));
  const revenueExpensesData = {
    labels: months.map(m => m.label),
    datasets: [
      {
        label: `Income (${curr})`,
        data: monthlyTotals(income, r => r.amount, months),
        borderColor: '#2581eb',
        backgroundColor: 'rgba(37, 129, 235, 0.12)',
        fill: true,
        tension: 0.3,
        borderWidth: 2.5
      },
      {
        label: `Costs (${curr})`,
        data: monthlyTotals(expenses, e => e.amount, months),
        borderColor: '#e9660e',
        backgroundColor: 'rgba(233, 102, 14, 0.05)',
        fill: true,
        tension: 0.3,
        borderWidth: 2
      }
    ]
  };

  const categories = salesByCategory(sales);
  const categoryChartData = {
    labels: categories.map(([name]) => name),
    datasets: [{ data: categories.map(([, amount]) => amount), backgroundColor: ['#2581eb', '#e9660e', '#7bb2f5', '#f69a5c', '#1b5fae', '#b95410', '#64748b'], borderWidth: 0 }]
  };

  const ordersTrendData = {
    labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    datasets: [{ label: curr, data: weekdayAverages(sales), backgroundColor: '#2581eb', borderRadius: 8 }]
  };

  const owed = invoiceTotals(invoices);
  const invoiceStatusData = {
    labels: ['Paid', 'Pending', 'Overdue'],
    datasets: [{ data: [owed.paidCount, owed.pendingCount, owed.overdueCount], backgroundColor: ['#2581eb', '#f69a5c', '#b95410'], borderWidth: 0 }]
  };

  // Quick action items based on enabled modules
  const enabledModules = currentOrganization?.enabledModules || [];

  return (
    <div className="space-y-6">
      
      {/* Welcome Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-3xl bg-gradient-to-r from-blue-600 via-blue-700 to-blue-600 text-white shadow-xl shadow-blue-500/20">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-white/20 text-white backdrop-blur-xs tracking-wider">
              {currentOrganization?.type || 'Retail Shop'} Workspace
            </span>
            <span className="text-xs text-blue-100">
              • {currentOrganization?.location?.city || 'Bengaluru'}, {currentOrganization?.location?.country || 'India'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            {currentOrganization?.name || 'ABC Retail Store'}
          </h1>
          <p className="text-xs sm:text-sm text-blue-100 max-w-xl mt-1">
            {currentOrganization?.tagline || 'Manage Smarter. Automate Faster. Grow Better.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {orgType.includes('College') ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate('students')}
                className="bg-white/10 hover:bg-white/20 text-white border-white/20 text-xs font-bold"
              >
                Enroll Scholar
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate('academic')}
                className="bg-white/10 hover:bg-white/20 text-white border-white/20 text-xs font-bold"
              >
                Academic Directorate
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate('employees')}
                className="bg-white/10 hover:bg-white/20 text-white border-white/20 text-xs font-bold"
              >
                Faculty Roster
              </Button>
            </>
          ) : (orgType.includes('Hotel') || orgType.includes('Resort')) ? (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate('rooms')}
                className="bg-white/10 hover:bg-white/20 text-white border-white/20 text-xs font-bold"
              >
                Rooms Matrix
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate('front-desk')}
                className="bg-white/10 hover:bg-white/20 text-white border-white/20 text-xs font-bold"
              >
                Front Desk
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate('housekeeping')}
                className="bg-white/10 hover:bg-white/20 text-white border-white/20 text-xs font-bold"
              >
                Housekeeping
              </Button>
            </>
          ) : (
            <>
              {enabledModules.includes('sales') && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onNavigate('sales')}
                  className="bg-white/10 hover:bg-white/20 text-white border-white/20 text-xs font-bold"
                >
                  New POS Sale
                </Button>
              )}

              {enabledModules.includes('invoices') && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onNavigate('invoices')}
                  className="bg-white/10 hover:bg-white/20 text-white border-white/20 text-xs font-bold"
                >
                  Create Invoice
                </Button>
              )}
            </>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() => onNavigate('ai-assistant')}
            icon={Sparkles}
            className="bg-white text-blue-700 hover:bg-blue-50 font-black border-transparent shadow-md text-xs"
          >
            Ask AI Copilot
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCardsData.map((card, idx) => (
          <StatCard
            key={idx}
            title={card.title}
            value={card.value}
            change={card.change}
            isPositive={card.isPositive}
            subtext={card.subtitle}
            icon={card.icon}
            color={card.color}
            onClick={card.onClick}
          />
        ))}
      </div>

      {/* Prominent AI Insights Widget */}
      <AIInsightCard onOpenAnalysis={() => onNavigate('ai-assistant')} />

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Revenue vs Expenses Line Chart */}
        <div className="lg:col-span-2">
          <ChartCard
            title="Income and costs by month"
            subtitle="The current month is not over yet"
            actions={
              <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs font-bold">
                {[3, 6].map(n => (
                  <button key={n} onClick={() => setMonthCount(n)} aria-pressed={monthCount === n} className={`px-2 py-0.5 rounded ${monthCount === n ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-2xs' : 'text-slate-500'}`}>
                    {n} months
                  </button>
                ))}
              </div>
            }
          >
            <div className="h-64 sm:h-72">
              <Line
                data={revenueExpensesData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { position: 'top' } },
                  scales: { y: { beginAtZero: true } }
                }}
              />
            </div>
          </ChartCard>
        </div>

        {/* Category Contribution Doughnut Chart */}
        {sales.length > 0 && <div>
          <ChartCard
            title="Sales by Category"
            subtitle="All completed sales"
          >
            <div className="h-64 sm:h-72 flex items-center justify-center">
              <Doughnut
                data={categoryChartData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { position: 'bottom' } }
                }}
              />
            </div>
          </ChartCard>
        </div>}

        {/* Weekly Transactions Bar Chart */}
        {sales.length > 0 && <div className="lg:col-span-2">
          <ChartCard
            title="Average sales by weekday"
            subtitle="Last 8 weeks"
          >
            <div className="h-60">
              <Bar
                data={ordersTrendData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { display: false } }
                }}
              />
            </div>
          </ChartCard>
        </div>}

        {/* Invoicing Status Doughnut */}
        {invoices.length > 0 && <div>
          <ChartCard
            title="Invoice Payment Status"
            subtitle="Number of invoices"
          >
            <div className="h-60 flex items-center justify-center">
              <Doughnut
                data={invoiceStatusData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { position: 'bottom' } }
                }}
              />
            </div>
          </ChartCard>
        </div>}

      </div>

      {/* Two Column Section: Recent Sales / Invoices + Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Recent Invoices / Sales Table */}
        {invoices.length > 0 && <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-blue-600" />
                  Recent Invoices & Transactions
                </h3>
                <p className="text-xs text-slate-500">
                  Latest customer billing statements
                </p>
              </div>
              <button
                onClick={() => onNavigate('invoices')}
                className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {invoices.slice(0, 5).map((inv) => (
                <div key={inv.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="font-bold text-slate-900 dark:text-white block truncate">
                      {inv.customer}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {inv.invoiceNumber} • {inv.date}
                    </span>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-extrabold text-slate-900 dark:text-white block">
                      {curr}{inv.total?.toLocaleString()}
                    </span>
                    <Badge
                      variant={
                        inv.status === 'Paid'
                          ? 'success'
                          : inv.status === 'Overdue'
                          ? 'danger'
                          : 'warning'
                      }
                    >
                      {inv.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>}

        {/* Low Stock & Inventory Action List */}
        {products.length > 0 && <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  <Package className="w-4 h-4 text-rose-500" />
                  Critical Stock Alerts
                </h3>
                <p className="text-xs text-slate-500">
                  Items below configured replenishment threshold
                </p>
              </div>
              <button
                onClick={() => onNavigate('inventory')}
                className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
              >
                <span>Inventory</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {products
                .filter(p => p.status === 'Low Stock' || p.status === 'Out of Stock')
                .slice(0, 5)
                .map((prod) => (
                  <div key={prod.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-bold text-slate-900 dark:text-white block truncate">
                        {prod.name}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        SKU: {prod.sku || prod.id} • Min: {prod.minStock} units
                      </span>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="font-bold text-slate-900 dark:text-white block">
                        {prod.stock} in stock
                      </span>
                      <Badge variant={prod.status === 'Out of Stock' ? 'danger' : 'warning'}>
                        {prod.status}
                      </Badge>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>}

      </div>

    </div>
  );
}
