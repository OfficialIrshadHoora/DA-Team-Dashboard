import React from 'react';
import { Plus } from 'lucide-react';
import { TaskItem, TeamMember } from '../types';
import {
  formatDeadline,
  getInitials,
  isTaskOverdue,
  sortTasks,
} from '../utils/taskHelpers';

interface TeamOverviewProps {
  members: TeamMember[];
  tasks: TaskItem[];
  isAdmin: boolean;
  onFilterMember: (memberId: string) => void;
  onManageTeam: () => void;
}

export const TeamOverview: React.FC<TeamOverviewProps> = ({
  members,
  tasks,
  isAdmin,
  onFilterMember,
  onManageTeam,
}) => {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Hoora Technologies · DA Team Roster
          </h2>
          <p className="text-sm text-slate-500">
            Everyone in the Data Analyst team can view each other’s tasks and current TAT workload.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={onManageTeam}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-slate-900 bg-yellow-400 hover:bg-yellow-300 rounded-md transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Add / Manage Resource</span>
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-4">Team Member</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Role</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Total</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Allotted</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Active / Pending</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Completed</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">TAT Breached</th>
                <th className="py-2.5 px-4 min-w-[220px]">Next Upcoming TAT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {members.map((member) => {
                const mine = tasks.filter((t) => t.assigneeId === member.id);
                const allotted = mine.filter((t) => t.status === 'allotted').length;
                const active = mine.filter(
                  (t) =>
                    (t.status === 'in_progress' || t.status === 'pending') &&
                    !isTaskOverdue(t)
                ).length;
                const completed = mine.filter((t) => t.status === 'completed').length;
                const overdue = mine.filter((t) => isTaskOverdue(t)).length;
                const nextOpen = sortTasks(
                  mine.filter((t) => t.status !== 'completed')
                )[0];

                return (
                  <tr key={member.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 align-middle">
                      <button
                        type="button"
                        onClick={() => onFilterMember(member.id)}
                        className="flex items-center gap-2.5 text-left group"
                      >
                        <span className="w-7 h-7 rounded bg-yellow-100 border border-yellow-300/70 text-slate-900 text-xs font-semibold flex items-center justify-center shrink-0">
                          {getInitials(member.name)}
                        </span>
                        <div>
                          <div className="font-medium text-slate-900 group-hover:underline">
                            {member.name}
                          </div>
                          <div className="text-xs text-slate-500">
                            {member.designation}
                            {member.email ? ` · ${member.email}` : ''}
                          </div>
                        </div>
                      </button>
                    </td>
                    <td className="py-3 px-3 text-xs font-medium text-slate-600 whitespace-nowrap">
                      {member.role === 'admin' ? 'Admin' : 'Resource'}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums font-medium text-slate-900">
                      {mine.length}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums text-slate-600">
                      {allotted}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums font-medium text-amber-700">
                      {active}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums font-medium text-emerald-700">
                      {completed}
                    </td>
                    <td
                      className={`py-3 px-3 text-right tabular-nums font-medium ${
                        overdue > 0 ? 'text-red-600' : 'text-slate-400'
                      }`}
                    >
                      {overdue}
                    </td>
                    <td className="py-3 px-4 align-middle text-sm text-slate-600">
                      {nextOpen ? (
                        <span className="truncate block max-w-[260px]">
                          {nextOpen.title}{' '}
                          <span className="text-xs text-slate-400 tabular-nums">
                            · {formatDeadline(nextOpen.tatDeadlineMs)}
                          </span>
                        </span>
                      ) : (
                        <span className="text-slate-400">All clear</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
