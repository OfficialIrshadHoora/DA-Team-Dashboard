import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  TaskItem,
  TaskSource,
  TaskStatus,
  TaskType,
  TeamMember,
} from '../types';
import {
  TASK_TYPE_META,
  TASK_TYPE_ORDER,
  toDatetimeLocalValue,
} from '../utils/taskHelpers';

interface TaskModalProps {
  isOpen: boolean;
  editingTask: TaskItem | null;
  members: TeamMember[];
  isAdmin: boolean;
  currentMember: TeamMember;
  onClose: () => void;
  onSave: (data: {
    title: string;
    description: string;
    taskType: TaskType;
    source: TaskSource;
    status: TaskStatus;
    assigneeId: string;
    tatLabel: string;
    tatDeadlineMs: number;
    updateNote: string;
  }) => Promise<void>;
}

const TAT_PRESETS: Array<{ key: string; label: string; hours: number }> = [
  { key: '2h', label: '2 Hours', hours: 2 },
  { key: '4h', label: '4 Hours', hours: 4 },
  { key: 'eod', label: 'Today EOD', hours: -1 },
  { key: '1d', label: '1 Day', hours: 24 },
  { key: '2d', label: '2 Days', hours: 48 },
  { key: '3d', label: '3 Days', hours: 72 },
  { key: 'custom', label: 'Custom', hours: 0 },
];

function computePresetDeadline(presetKey: string): number {
  const now = new Date();
  if (presetKey === 'eod') {
    const eod = new Date(now);
    eod.setHours(18, 30, 0, 0);
    if (eod.getTime() <= now.getTime()) {
      eod.setDate(eod.getDate() + 1);
    }
    return eod.getTime();
  }
  const found = TAT_PRESETS.find((p) => p.key === presetKey);
  const hours = found && found.hours > 0 ? found.hours : 4;
  return now.getTime() + hours * 3600000;
}

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  editingTask,
  members,
  isAdmin,
  currentMember,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [taskType, setTaskType] = useState<TaskType>('regular');
  const [source, setSource] = useState<TaskSource>('allotted');
  const [status, setStatus] = useState<TaskStatus>('allotted');
  const [assigneeId, setAssigneeId] = useState(currentMember.id);
  const [tatPreset, setTatPreset] = useState('4h');
  const [customDatetime, setCustomDatetime] = useState(
    toDatetimeLocalValue(Date.now() + 4 * 3600000)
  );
  const [updateNote, setUpdateNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description);
      setTaskType(editingTask.taskType);
      setSource(editingTask.source);
      setStatus(editingTask.status);
      setAssigneeId(editingTask.assigneeId);
      setTatPreset('custom');
      setCustomDatetime(toDatetimeLocalValue(editingTask.tatDeadlineMs));
      setUpdateNote(editingTask.updateNote);
    } else {
      const defaultResource =
        members.find((m) => m.role === 'resource')?.id || currentMember.id;
      setTitle('');
      setDescription('');
      setTaskType('regular');
      setSource(isAdmin ? 'allotted' : 'self_initiative');
      setStatus(isAdmin ? 'allotted' : 'in_progress');
      setAssigneeId(isAdmin ? defaultResource : currentMember.id);
      setTatPreset('4h');
      setCustomDatetime(toDatetimeLocalValue(computePresetDeadline('4h')));
      setUpdateNote('');
    }
  }, [isOpen, editingTask, isAdmin, currentMember.id, members]);

  if (!isOpen) return null;

  const handlePresetClick = (key: string) => {
    setTatPreset(key);
    if (key !== 'custom') {
      setCustomDatetime(toDatetimeLocalValue(computePresetDeadline(key)));
    }
  };

  const handleTypeChange = (nextType: TaskType) => {
    setTaskType(nextType);
    if (!editingTask) {
      if (nextType === 'daily') handlePresetClick('eod');
      else if (nextType === 'regular') handlePresetClick('4h');
      else if (nextType === 'bigger') handlePresetClick('3d');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const parsedCustom = new Date(customDatetime).getTime();
      const tatDeadlineMs =
        tatPreset === 'custom' && !Number.isNaN(parsedCustom)
          ? parsedCustom
          : computePresetDeadline(tatPreset);
      const tatLabel =
        tatPreset === 'custom'
          ? editingTask?.tatLabel &&
            toDatetimeLocalValue(editingTask.tatDeadlineMs) === customDatetime
            ? editingTask.tatLabel
            : 'Custom TAT'
          : TAT_PRESETS.find((p) => p.key === tatPreset)?.label || '4 Hours';

      await onSave({
        title: title.trim(),
        description: description.trim(),
        taskType,
        source: isAdmin ? source : source === 'allotted' ? 'self_initiative' : source,
        status,
        assigneeId: isAdmin ? assigneeId : currentMember.id,
        tatLabel,
        tatDeadlineMs,
        updateNote: updateNote.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
      <div className="bg-white border border-slate-200 rounded-lg w-full max-w-lg overflow-hidden shadow-lg max-h-[92vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              {editingTask
                ? 'Edit Task'
                : isAdmin
                  ? 'Allot Task to Team'
                  : 'Add My Task'}
            </h3>
            <p className="text-xs text-slate-500">
              {isAdmin
                ? 'Tag a resource and set the required Turnaround Time (TAT).'
                : 'Log a direct task from another team or a self-initiated task with your TAT.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 rounded"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-sm overflow-y-auto">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Task Title
            </label>
            <input
              type="text"
              required
              autoFocus
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Vendor onboarding verification for Pune launch"
              className="w-full px-3 py-2 border border-slate-300 rounded-md focus:border-yellow-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Details / Instructions (optional)
            </label>
            <textarea
              rows={2}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Any specific deliverable notes or context..."
              className="w-full px-3 py-2 border border-slate-300 rounded-md focus:border-yellow-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Assign To (Resource)
              </label>
              {isAdmin ? (
                <select
                  value={assigneeId}
                  onChange={(e) => setAssigneeId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white focus:border-yellow-500 focus:outline-none"
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.role === 'admin' ? 'Admin' : 'Resource'})
                    </option>
                  ))}
                </select>
              ) : (
                <div className="px-3 py-2 border border-slate-200 rounded-md bg-slate-50 text-slate-700">
                  {currentMember.name} (Self)
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Task Source
              </label>
              <select
                value={source}
                disabled={Boolean(editingTask && !isAdmin)}
                onChange={(e) => setSource(e.target.value as TaskSource)}
                className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white focus:border-yellow-500 focus:outline-none disabled:bg-slate-50 disabled:text-slate-600"
              >
                {isAdmin && <option value="allotted">Allotted by Admin</option>}
                <option value="direct_team">Direct from Other Team</option>
                <option value="self_initiative">Self Initiative</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Task Type
            </label>
            <div className="grid grid-cols-3 gap-2">
              {TASK_TYPE_ORDER.map((type) => {
                const active = taskType === type;
                const meta = TASK_TYPE_META[type];
                return (
                  <button
                    key={type}
                    type="button"
                    title={meta.hint}
                    onClick={() => handleTypeChange(type)}
                    className={`px-2.5 py-2 text-xs font-medium rounded-md border text-center transition-colors ${
                      active
                        ? 'bg-yellow-400 border-yellow-500 text-slate-900 font-semibold'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {meta.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              {TASK_TYPE_META[taskType].hint}
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Initial Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white focus:border-yellow-500 focus:outline-none"
            >
              <option value="allotted">Allotted</option>
              <option value="in_progress">In Progress</option>
              <option value="pending">Pending</option>
              <option value="completed">Completed</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Turnaround Time (TAT)
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {TAT_PRESETS.map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => handlePresetClick(preset.key)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors ${
                    tatPreset === preset.key
                      ? 'bg-yellow-400 border-yellow-500 text-slate-900 font-semibold'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <input
              type="datetime-local"
              required
              value={customDatetime}
              onChange={(e) => {
                setTatPreset('custom');
                setCustomDatetime(e.target.value);
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-md tabular-nums focus:border-yellow-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Initial Update Note (optional)
            </label>
            <input
              type="text"
              maxLength={500}
              value={updateNote}
              onChange={(e) => setUpdateNote(e.target.value)}
              placeholder="e.g. Ticket ID or starting checkpoint"
              className="w-full px-3 py-2 border border-slate-300 rounded-md focus:border-yellow-500 focus:outline-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-slate-900 bg-yellow-400 hover:bg-yellow-300 rounded-md transition-colors disabled:opacity-60"
            >
              {saving
                ? 'Saving...'
                : editingTask
                  ? 'Save Changes'
                  : isAdmin
                    ? 'Allot Task'
                    : 'Add Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
