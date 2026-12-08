import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  CircleDot,
  Clock,
  Pencil,
  Trash2,
} from 'lucide-react';
import { TaskItem, TaskStatus, TeamMember } from '../types';
import {
  formatDeadline,
  formatDurationCompact,
  getInitials,
  getTaskDelayMs,
  isTaskCompletedLate,
  isTaskOverdue,
  isTaskTatMissed,
  TASK_SOURCE_META,
  TASK_STATUS_META,
  TASK_TYPE_META,
} from '../utils/taskHelpers';

interface TaskTableProps {
  tasks: TaskItem[];
  members: TeamMember[];
  isAdmin: boolean;
  currentMemberId: string;
  currentUserUid: string;
  onToggleComplete: (task: TaskItem) => void;
  onChangeStatus: (task: TaskItem, status: TaskStatus) => void;
  onUpdateNote: (taskId: string, note: string) => void;
  onEditTask: (task: TaskItem) => void;
  onDeleteTask: (taskId: string) => void;
  onOpenImprovement: (task: TaskItem) => void;
  onCreateTask: () => void;
}

const StatusIcon: React.FC<{ task: TaskItem }> = ({ task }) => {
  if (isTaskOverdue(task)) {
    return <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />;
  }
  switch (task.status) {
    case 'completed':
      return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
    case 'in_progress':
    case 'pending':
      return <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />;
    default:
      return <CircleDot className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
  }
};

export const TaskTable: React.FC<TaskTableProps> = ({
  tasks,
  members,
  isAdmin,
  currentMemberId,
  currentUserUid,
  onToggleComplete,
  onChangeStatus,
  onUpdateNote,
  onEditTask,
  onDeleteTask,
  onOpenImprovement,
  onCreateTask,
}) => {
  const memberById = new Map(members.map((m) => [m.id, m]));
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  if (tasks.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg px-6 py-14 text-center">
        <p className="text-sm font-medium text-slate-900">
          No tasks match the current filter
        </p>
        <p className="mt-1 text-sm text-slate-500">
          {isAdmin
            ? 'Allot a task to Kunal, Jui, Monika or adjust your filters.'
            : 'Add a direct or self-initiated task for yourself, or clear active filters.'}
        </p>
        <button
          type="button"
          onClick={onCreateTask}
          className="mt-4 inline-flex items-center px-4 py-2 text-sm font-semibold text-slate-900 bg-yellow-400 hover:bg-yellow-300 rounded-md transition-colors whitespace-nowrap"
        >
          {isAdmin ? 'Allot New Task' : 'Add My Task'}
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
              <th className="py-2.5 pl-4 pr-2 w-10">Done</th>
              <th className="py-2.5 px-3 min-w-[260px]">Task, Type &amp; Source</th>
              <th className="py-2.5 px-3 whitespace-nowrap">Resource</th>
              <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
              <th className="py-2.5 px-3 whitespace-nowrap">TAT &amp; Deadline</th>
              <th className="py-2.5 px-3 min-w-[240px]">Update &amp; Improvement</th>
              <th className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {tasks.map((task) => {
              const member = memberById.get(task.assigneeId);
              const isCompleted = task.status === 'completed';
              const overdue = isTaskOverdue(task);
              const completedLate = isTaskCompletedLate(task);
              const tatMissed = isTaskTatMissed(task);
              const delayMs = getTaskDelayMs(task);

              const canEditStatus = isAdmin || task.assigneeId === currentMemberId;
              const canEditDetails =
                isAdmin ||
                (task.assigneeId === currentMemberId && task.source !== 'allotted');
              const canDelete =
                isAdmin ||
                (task.createdByUid === currentUserUid && task.source !== 'allotted');

              const statusMeta = TASK_STATUS_META[task.status];
              const isEditingNote = editingNoteId === task.id;

              return (
                <tr
                  key={task.id}
                  className={`transition-colors ${
                    overdue ? 'bg-red-50/30 hover:bg-red-50/50' : 'hover:bg-slate-50/80'
                  }`}
                >
                  <td className="py-3 pl-4 pr-2 align-top">
                    <button
                      type="button"
                      disabled={!canEditStatus}
                      onClick={() => onToggleComplete(task)}
                      aria-label={`Toggle completion for ${task.title}`}
                      className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center transition-colors ${
                        isCompleted
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : canEditStatus
                            ? 'border-slate-300 bg-white hover:border-yellow-500 cursor-pointer'
                            : 'border-slate-200 bg-slate-100 cursor-not-allowed opacity-60'
                      }`}
                    >
                      {isCompleted && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                    </button>
                  </td>

                  <td className="py-3 px-3 align-top">
                    <div
                      className={`font-medium leading-snug ${
                        isCompleted ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {task.title}
                    </div>
                    {task.description && (
                      <div className="mt-0.5 text-xs text-slate-500 line-clamp-1">
                        {task.description}
                      </div>
                    )}
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {task.taskCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        title={TASK_TYPE_META[task.taskType].hint}
                        className="font-medium text-slate-700 cursor-help underline decoration-dotted decoration-slate-300 underline-offset-2"
                      >
                        {TASK_TYPE_META[task.taskType].shortLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{TASK_SOURCE_META[task.source].shortLabel}</span>
                    </div>
                  </td>

                  <td className="py-3 px-3 align-top whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded bg-yellow-100 border border-yellow-300/70 text-slate-900 text-[11px] font-semibold flex items-center justify-center shrink-0">
                        {getInitials(member?.name || task.assigneeName)}
                      </span>
                      <span className="text-slate-800 font-medium">
                        {member?.name || task.assigneeName}
                      </span>
                    </div>
                  </td>

                  <td className="py-3 px-3 align-top whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <StatusIcon task={task} />
                      {canEditStatus ? (
                        <select
                          value={task.status}
                          onChange={(e) =>
                            onChangeStatus(task, e.target.value as TaskStatus)
                          }
                          aria-label={`Change status for ${task.title}`}
                          className={`bg-transparent text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-500 rounded cursor-pointer ${
                            overdue ? 'text-red-600' : statusMeta.textClass
                          }`}
                        >
                          <option value="allotted" className="text-slate-700">
                            Allotted
                          </option>
                          <option value="in_progress" className="text-amber-700">
                            In Progress
                          </option>
                          <option value="pending" className="text-amber-800">
                            Pending
                          </option>
                          <option value="completed" className="text-emerald-700">
                            Completed
                          </option>
                        </select>
                      ) : (
                        <span
                          className={`text-sm font-medium ${
                            overdue ? 'text-red-600' : statusMeta.textClass
                          }`}
                        >
                          {statusMeta.label}
                        </span>
                      )}
                    </div>
                    {overdue && (
                      <div className="mt-0.5 text-[11px] font-medium text-red-600 tabular-nums">
                        +{formatDurationCompact(delayMs)} overdue
                      </div>
                    )}
                    {completedLate && (
                      <div className="mt-0.5 text-[11px] font-medium text-amber-700 tabular-nums">
                        Done +{formatDurationCompact(delayMs)} late
                      </div>
                    )}
                  </td>

                  <td className="py-3 px-3 align-top whitespace-nowrap tabular-nums">
                    <div className="text-sm font-medium text-slate-800">
                      {task.tatLabel}
                    </div>
                    <div
                      className={`text-xs ${
                        overdue ? 'text-red-600 font-medium' : 'text-slate-500'
                      }`}
                    >
                      {formatDeadline(task.tatDeadlineMs)}
                    </div>
                  </td>

                  <td className="py-3 px-3 align-top">
                    {isEditingNote ? (
                      <input
                        type="text"
                        autoFocus
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        onBlur={() => {
                          onUpdateNote(task.id, noteDraft.trim());
                          setEditingNoteId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            onUpdateNote(task.id, noteDraft.trim());
                            setEditingNoteId(null);
                          }
                          if (e.key === 'Escape') setEditingNoteId(null);
                        }}
                        placeholder="Add status update or note..."
                        className="w-full px-2 py-1 text-xs bg-white border border-yellow-500 rounded focus:outline-none"
                      />
                    ) : canEditStatus ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteId(task.id);
                          setNoteDraft(task.updateNote);
                        }}
                        className="w-full text-left px-2 py-1 -mx-2 rounded hover:bg-slate-100 transition-colors text-xs truncate max-w-[260px]"
                        title={task.updateNote || 'Click to add update note'}
                      >
                        {task.updateNote ? (
                          <span className="text-slate-700">{task.updateNote}</span>
                        ) : (
                          <span className="text-slate-400">Add progress note...</span>
                        )}
                      </button>
                    ) : (
                      <span className="text-xs text-slate-600 block truncate max-w-[260px]">
                        {task.updateNote || '—'}
                      </span>
                    )}

                    {tatMissed && (
                      <div className="mt-1 flex items-center gap-2">
                        {canEditStatus ? (
                          <button
                            type="button"
                            onClick={() => onOpenImprovement(task)}
                            className="text-xs font-medium text-red-600 hover:text-red-700 underline underline-offset-2"
                          >
                            {task.delayReason
                              ? `Improvement: ${task.delayReason}`
                              : 'Log delay reason & improvement'}
                          </button>
                        ) : (
                          task.delayReason && (
                            <span className="text-xs text-red-600">
                              Reason: {task.delayReason}
                            </span>
                          )
                        )}
                      </div>
                    )}
                  </td>

                  <td className="py-3 pl-2 pr-4 align-top text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      {canEditDetails && (
                        <button
                          type="button"
                          onClick={() => onEditTask(task)}
                          className="p-1.5 text-slate-400 hover:text-slate-900 rounded hover:bg-slate-100 transition-colors"
                          aria-label={`Edit ${task.title}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 transition-colors"
                          aria-label={`Delete ${task.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
