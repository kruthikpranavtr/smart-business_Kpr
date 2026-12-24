// Automation page: the rules that watch the records, switches, and the log of what they did
import React from 'react';
import { Activity, CheckCircle2, Play, ToggleLeft, ToggleRight, Zap } from 'lucide-react';
import Button from '../components/common/Button';
import StatCard from '../components/common/StatCard';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { timeAgo } from '../utils/metrics';

export default function AutomationPage() {
  const { automationRules, automationLog, toggleAutomationRule, runAutomationRuleManually } = useData();
  const { addToast } = useToast();
  const active = automationRules.filter(r => r.enabled).length;
  const runs = automationRules.reduce((n, r) => n + (r.executionCount || 0), 0);

  const runNow = rule => {
    const done = runAutomationRuleManually(rule.id);
    addToast(rule.name, done ? `Acted on ${done} ${done === 1 ? 'record' : 'records'}. See the log below.` : 'Checked: nothing new to do.', done ? 'success' : 'info');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">Automation</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">These rules check your records while you work. They change the records and make alerts; they send no email or SMS.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard title="Rules on" value={`${active} of ${automationRules.length}`} icon={Zap} color="blue" subtext="switch them below" />
        <StatCard title="Actions done" value={runs} icon={Activity} color="emerald" subtext="counted for this business" />
        <StatCard title="Last action" value={automationLog[0] ? timeAgo(automationLog[0].at) : '–'} icon={CheckCircle2} color="blue" subtext={automationLog[0]?.rule || 'nothing yet'} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {automationRules.map(rule => (
          <div key={rule.id} className={`p-5 rounded-3xl border flex flex-col ${rule.enabled ? 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 shadow-sm' : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200/50 dark:border-slate-800/50'}`}>
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <span className="text-xs font-bold text-blue-600 dark:text-blue-400">{rule.category}</span>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">{rule.name}</h3>
              </div>
              <button role="switch" aria-checked={rule.enabled} aria-label={rule.name} onClick={() => toggleAutomationRule(rule.id)}>
                {rule.enabled ? <ToggleRight className="w-9 h-9 text-blue-600" /> : <ToggleLeft className="w-9 h-9 text-slate-400" />}
              </button>
            </div>
            <dl className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/50 space-y-2 text-xs mb-4 flex-1">
              {[['When', rule.trigger], ['If', rule.condition], ['Then', rule.action]].map(([k, v]) => (
                <div key={k} className="flex gap-2"><dt className="font-bold text-slate-500 w-12 shrink-0">{k}</dt><dd className="text-slate-800 dark:text-slate-200">{v}</dd></div>
              ))}
            </dl>
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{rule.executionCount} {rule.executionCount === 1 ? 'action' : 'actions'}{rule.lastRunAt && `, last ${timeAgo(rule.lastRunAt).toLowerCase()}`}</span>
              <Button variant="outline" size="sm" onClick={() => runNow(rule)} icon={Play} className="text-xs font-bold">Run now</Button>
            </div>
          </div>
        ))}
      </div>

      <section className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
        <h3 className="text-base font-extrabold text-slate-900 dark:text-white mb-4">What the rules did</h3>
        {automationLog.length === 0 && <p className="text-sm text-slate-500">Nothing yet. Make a sale that empties a shelf and it appears here.</p>}
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {automationLog.slice(0, 15).map(log => (
            <li key={log.id} className="py-3 flex items-start justify-between gap-3 text-sm">
              <div className="min-w-0"><span className="font-bold text-slate-900 dark:text-white">{log.rule}</span><p className="text-slate-600 dark:text-slate-400 mt-0.5">{log.outcome}</p></div>
              <span className="text-xs text-slate-500 shrink-0">{timeAgo(log.at)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
