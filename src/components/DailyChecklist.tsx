import React from 'react';
import { AlertCircle, Check, Clock } from 'lucide-react';
import { TaskItem, TaskType, TeamMember } from '../types';
import {
  formatDeadline,
  formatDurationCompact,
  getTaskDelayMs,
  isTaskOverdue,
  TASK_SOURCE_META,
  TASK_STATUS_META,
  TASK_TYPE_META,
} from '../utils/taskHelpers';

interface DailyChecklistProps {
  tasks: TaskItem[];
  members: TeamMember[];
  isAdmin: boolean;
  currentMemberId: string;
  onToggleComplete: (task: TaskItem) => void;
  onUpdateNote: (taskId: string, note: string) => void;
}

export const DailyChecklist: React.FC<DailyChecklistProps> = ({
  tasks,
  isAdmin,
  currentMemberId,
  onToggleComplete,
  onUpdateNote,
}) => {
  const sections: Array<{ type: TaskType; title: string; subtitle: string }> = [
    {
      type: 'regular',
      title: 'Ad-hoc Tasks',
      subtitle: 'Immediate requests and unscheduled assignments.',
    },
    {
      type: 'daily',
      title: 'Recurring Tasks',
      subtitle: 'Weekly, monthly and regularly scheduled work.',
    },
    {
      type: 'bigger',
      title: 'Projects',
      subtitle: 'Major, long-term initiatives and deliverables.',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900">
          DA Team Tasks by Category
        </h2>
        <p className="text-sm text-slate-500">
          Structured breakdown of Ad-hoc Tasks, Recurring Tasks, and Projects across the team.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {sections.map((section) => {
          const items = tasks.filter((t) => t.taskType === section.type);
          const doneCount = items.filter((t) => t.status === 'completed').length;

          return (
            <div
              key={section.type}
              className="bg-white border border-slate-200 rounded-lg overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {section.title}
                  </div>
                  <div className="text-xs text-slate-500">{section.subtitle}</div>
                </div>
                <span className="text-xs font-semibold text-slate-700 tabular-nums whitespace-nowrap">
                  {doneCount}/{items.length}
                </span>
              </div>

              {items.length === 0 ? (
                <div className="px-4 py-10 text-center text-sm text-slate-400">
                  No {TASK_TYPE_META[section.type].shortLabel.toLowerCase()} tasks right now.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {items.map((task) => {
                    const isCompleted = task.status === 'completed';
                    const overdue = isTaskOverdue(task);
                    const canEdit = isAdmin || task.assigneeId === currentMemberId;
                    const delayMs = getTaskDelayMs(task);

                    return (
                      <div key={task.id} className="px-4 py-3 space-y-2">
                        <div className="flex items-start gap-2.5">
                          <button
                            type="button"
                            disabled={!canEdit}
                            onClick={() => onToggleComplete(task)}
                            aria-label={`Toggle ${task.title}`}
                            className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                              isCompleted
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : canEdit
                                  ? 'border-slate-300 bg-white hover:border-yellow-500 cursor-pointer'
                                  : 'border-slate-200 bg-slate-100 cursor-not-allowed opacity-60'
                            }`}
                          >
                            {isCompleted && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                          </button>
                          <div className="flex-1 min-w-0">
                            <div
                              className={`text-sm font-medium ${
                                isCompleted
                                  ? 'line-through text-slate-400'
                                  : 'text-slate-900'
                              }`}
                            >
                              {task.title}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                              <span className="font-medium text-slate-700">
                                {task.assigneeName}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{TASK_SOURCE_META[task.source].shortLabel}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {formatDeadline(task.tatDeadlineMs)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="pl-7 flex items-center justify-between gap-2 text-xs">
                          <span
                            className={`inline-flex items-center gap-1 font-medium ${
                              overdue
                                ? 'text-red-600'
                                : TASK_STATUS_META[task.status].textClass
                            }`}
                          >
                            {overdue ? (
                              <>
                                <AlertCircle className="w-3 h-3" />
                                <span>+{formatDurationCompact(delayMs)} overdue</span>
                              </>
                            ) : (
                              <>
                                <Clock className="w-3 h-3" />
                                <span>{TASK_STATUS_META[task.status].label}</span>
                              </>
                            )}
                          </span>
                          <span className="font-mono text-[11px] text-slate-400">
                            {task.tatLabel}
                          </span>
                        </div>

                        {canEdit && (
                          <div className="pl-7">
                            <input
                              key={`${task.id}-${task.updateNote}`}
                              type="text"
                              maxLength={500}
                              defaultValue={task.updateNote}
                              onBlur={(e) => {
                                const val = e.target.value.trim();
                                if (val !== task.updateNote) onUpdateNote(task.id, val);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  (e.target as HTMLInputElement).blur();
                                }
                              }}
                              placeholder="Add update note..."
                              className="w-full px-2.5 py-1 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded focus:bg-white focus:border-yellow-500 focus:outline-none"
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
