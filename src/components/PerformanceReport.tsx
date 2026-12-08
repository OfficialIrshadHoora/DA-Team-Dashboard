import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { TaskItem, TaskSource, TaskType, TeamMember } from '../types';
import {
  computePerformanceReport,
  formatDeadline,
  formatDurationCompact,
  getInitials,
  getTaskDelayMs,
  isTaskTatMissed,
  TASK_SOURCE_META,
  TASK_TYPE_META,
} from '../utils/taskHelpers';

interface PerformanceReportProps {
  members: TeamMember[];
  tasks: TaskItem[];
  isAdmin: boolean;
  currentMemberId: string;
  onOpenImprovement: (task: TaskItem) => void;
  onSelectMemberTasks: (memberId: string) => void;
}

export const PerformanceReport: React.FC<PerformanceReportProps> = ({
  members,
  tasks,
  isAdmin,
  currentMemberId,
  onOpenImprovement,
  onSelectMemberTasks,
}) => {
  const [typeFilter, setTypeFilter] = useState<'all' | TaskType>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | TaskSource>('all');

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (typeFilter !== 'all' && t.taskType !== typeFilter) return false;
      if (sourceFilter !== 'all' && t.source !== sourceFilter) return false;
      return true;
    });
  }, [tasks, typeFilter, sourceFilter]);

  const rows = useMemo(
    () => computePerformanceReport(members, filteredTasks),
    [members, filteredTasks]
  );

  const totalCompletedOnTime = rows.reduce((a, r) => a + r.completedOnTime, 0);
  const totalCompletedLate = rows.reduce((a, r) => a + r.completedLate, 0);
  const totalOverdue = rows.reduce((a, r) => a + r.activeOverdue, 0);
  const totalEvaluated = totalCompletedOnTime + totalCompletedLate + totalOverdue;
  const teamOnTimeRate =
    totalEvaluated > 0
      ? Math.round((totalCompletedOnTime / totalEvaluated) * 100)
      : null;

  const totalSelfInitiatives = filteredTasks.filter(
    (t) => t.source === 'self_initiative' || t.source === 'direct_team'
  ).length;

  const delayedTasks = useMemo(
    () =>
      filteredTasks
        .filter((t) => isTaskTatMissed(t))
        .sort((a, b) => getTaskDelayMs(b) - getTaskDelayMs(a)),
    [filteredTasks]
  );

  const handleExportCsv = () => {
    const header = [
      'Member',
      'Role',
      'Total Tasks',
      'Admin Allotted',
      'Direct/Self Initiative',
      'Recurring Tasks',
      'Ad-hoc Tasks',
      'Projects',
      'Completed On Time',
      'Completed Late',
      'Active Overdue',
      'On-Time TAT %',
      'Avg Delay',
      'Top Delay Reason',
      'Improvement Focus',
    ];
    const csvRows = rows.map((r) => [
      r.member.name,
      r.member.role,
      r.totalTasks,
      r.allottedCount,
      r.selfOrDirectCount,
      r.byType.daily,
      r.byType.regular,
      r.byType.bigger,
      r.completedOnTime,
      r.completedLate,
      r.activeOverdue,
      r.onTimeRate !== null ? `${r.onTimeRate}%` : 'N/A',
      r.avgDelayMs > 0 ? formatDurationCompact(r.avgDelayMs) : '0m',
      r.topDelayReason,
      r.improvementFocus,
    ]);
    const escape = (v: unknown) => `"${String(v).replace(/"/g, '""')}"`;
    const csv = [header, ...csvRows]
      .map((line) => line.map(escape).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hoora-performance-report-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Individual Performance &amp; Improvement Report
          </h2>
          <p className="text-sm text-slate-500">
            Live TAT compliance, allotted vs self-initiated output, and improvement focus per resource.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | TaskType)}
            aria-label="Filter report by task type"
            className="px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-md text-slate-700 focus:border-yellow-500 focus:outline-none"
          >
            <option value="all">All Task Types</option>
            <option value="regular">Ad-hoc Tasks</option>
            <option value="daily">Recurring Tasks</option>
            <option value="bigger">Projects</option>
          </select>

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as 'all' | TaskSource)}
            aria-label="Filter report by task source"
            className="px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-md text-slate-700 focus:border-yellow-500 focus:outline-none"
          >
            <option value="all">All Sources</option>
            <option value="allotted">Allotted by Admin</option>
            <option value="direct_team">Direct from Other Team</option>
            <option value="self_initiative">Self Initiative</option>
          </select>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-sm font-semibold text-slate-900 bg-yellow-400 hover:bg-yellow-300 rounded-md transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Team On-Time TAT</div>
          <div className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900">
            {teamOnTimeRate !== null ? `${teamOnTimeRate}%` : '—'}
          </div>
          <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
            {totalCompletedOnTime} of {totalEvaluated} evaluated on time
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Completed Tasks</div>
          <div className="mt-1.5 font-display text-2xl font-bold tabular-nums text-emerald-700">
            {totalCompletedOnTime + totalCompletedLate}
          </div>
          <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
            {totalCompletedLate} completed past TAT
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Active TAT Breaches</div>
          <div className="mt-1.5 font-display text-2xl font-bold tabular-nums text-red-600">
            {totalOverdue}
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            Open tasks past deadline
          </div>
        </div>
        <div className="px-5 py-4">
          <div className="text-xs font-medium text-slate-500">
            Direct / Self Initiatives
          </div>
          <div className="mt-1.5 font-display text-2xl font-bold tabular-nums text-slate-900">
            {totalSelfInitiatives}
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            Logged directly by resources
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
          <h3 className="text-sm font-semibold text-slate-900">
            Individual Scorecard &amp; Improvement Metrics
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-white">
                <th className="py-2.5 px-4">Resource</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Admin Allotted</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Self / Direct</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Recur / Ad-hoc / Proj</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">On Time</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Late / Overdue</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">On-Time TAT %</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Avg Delay</th>
                <th className="py-2.5 px-4 min-w-[250px]">Improvement Metric &amp; Focus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {rows.map((r) => {
                const lateOrOverdue = r.completedLate + r.activeOverdue;
                const rateColor =
                  r.onTimeRate === null
                    ? 'text-slate-400'
                    : r.onTimeRate >= 85
                      ? 'text-emerald-700'
                      : r.onTimeRate >= 65
                        ? 'text-amber-700'
                        : 'text-red-600';

                return (
                  <tr key={r.member.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 align-middle">
                      <button
                        type="button"
                        onClick={() => onSelectMemberTasks(r.member.id)}
                        className="flex items-center gap-2.5 text-left group"
                      >
                        <span className="w-7 h-7 rounded bg-yellow-100 border border-yellow-300/70 text-slate-900 text-xs font-semibold flex items-center justify-center shrink-0">
                          {getInitials(r.member.name)}
                        </span>
                        <div>
                          <div className="font-medium text-slate-900 group-hover:underline">
                            {r.member.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {r.member.role === 'admin' ? 'Admin' : 'Resource'}
                          </div>
                        </div>
                      </button>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-slate-700">
                      {r.allottedCount}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-slate-700">
                      {r.selfOrDirectCount}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-xs text-slate-600 font-mono">
                      {r.byType.daily} / {r.byType.regular} / {r.byType.bigger}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums font-medium text-emerald-700">
                      {r.completedOnTime}
                    </td>
                    <td
                      className={`py-3 px-3 text-right tabular-nums font-medium ${
                        lateOrOverdue > 0 ? 'text-red-600' : 'text-slate-400'
                      }`}
                    >
                      {lateOrOverdue}
                    </td>
                    <td
                      className={`py-3 px-3 text-right tabular-nums font-semibold ${rateColor}`}
                    >
                      {r.onTimeRate !== null ? `${r.onTimeRate}%` : '—'}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-slate-600">
                      {r.avgDelayMs > 0 ? `+${formatDurationCompact(r.avgDelayMs)}` : '0m'}
                    </td>
                    <td className="py-3 px-4 align-middle text-xs">
                      <div className="font-medium text-slate-800">
                        {r.improvementFocus}
                      </div>
                      {r.topDelayReason !== 'None recorded' && (
                        <div className="text-slate-500 mt-0.5">
                          Top blocker: {r.topDelayReason}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              TAT Missed &amp; Improvement Action Log
            </h3>
            <p className="text-xs text-slate-500">
              Every task not completed within its given TAT appears here with delay duration and improvement notes.
            </p>
          </div>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            {delayedTasks.length} item(s)
          </span>
        </div>

        {delayedTasks.length === 0 ? (
          <div className="px-4 py-10 text-center text-sm text-slate-500">
            No TAT breaches recorded in this filter view.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {delayedTasks.map((task) => {
              const delayMs = getTaskDelayMs(task);
              return (
                <div
                  key={task.id}
                  className="px-4 py-3.5 flex flex-wrap items-start justify-between gap-4"
                >
                  <div className="space-y-1 min-w-[260px] flex-1">
                    <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                      <span>{task.title}</span>
                      <span className="font-mono text-xs text-slate-400">
                        {task.taskCode}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                      <span className="font-medium text-slate-700">
                        {task.assigneeName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{TASK_TYPE_META[task.taskType].shortLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{TASK_SOURCE_META[task.source].shortLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        TAT: {formatDeadline(task.tatDeadlineMs)}
                      </span>
                    </div>
                    {task.delayReason || task.improvementNote ? (
                      <div className="pt-1 text-xs text-slate-700">
                        <span className="font-medium text-slate-900">
                          {task.delayReason || 'Delay noted'}:
                        </span>{' '}
                        {task.improvementNote || 'No action note added yet'}
                      </div>
                    ) : (
                      <div className="pt-1 text-xs text-amber-700">
                        No delay reason or improvement note logged yet.
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs font-semibold text-red-600 tabular-nums">
                      +{formatDurationCompact(delayMs)} over TAT
                    </span>
                    {(isAdmin || task.assigneeId === currentMemberId) && (
                      <button
                        type="button"
                        onClick={() => onOpenImprovement(task)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-md hover:bg-yellow-50 transition-colors"
                      >
                        {task.delayReason ? 'Edit Note' : 'Log Improvement'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
