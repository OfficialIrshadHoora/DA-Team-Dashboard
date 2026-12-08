import {
  PerformanceRow,
  TaskItem,
  TaskSource,
  TaskStatus,
  TaskType,
  TeamMember,
} from '../types';

export const ADMIN_EMAILS = ['md.irshad@hoora.me', 'irshad.hoora@gmail.com'];

export function isAdminEmailAddress(email?: string | null): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.includes(email.trim().toLowerCase());
}

export const TASK_TYPE_ORDER: TaskType[] = ['regular', 'daily', 'bigger'];

export const TASK_TYPE_META: Record<
  TaskType,
  { label: string; shortLabel: string; hint: string }
> = {
  regular: {
    label: 'Ad-hoc Tasks',
    shortLabel: 'Ad-hoc Tasks',
    hint: 'Immediate requests and unscheduled assignments.',
  },
  daily: {
    label: 'Recurring Tasks',
    shortLabel: 'Recurring Tasks',
    hint: 'Weekly, monthly and regularly scheduled work.',
  },
  bigger: {
    label: 'Projects',
    shortLabel: 'Projects',
    hint: 'Major, long-term initiatives and deliverables.',
  },
};

export const TASK_SOURCE_META: Record<
  TaskSource,
  { label: string; shortLabel: string }
> = {
  allotted: {
    label: 'Allotted by Admin',
    shortLabel: 'Admin Allotted',
  },
  direct_team: {
    label: 'Direct from Other Team',
    shortLabel: 'Direct Team',
  },
  self_initiative: {
    label: 'Self Initiative',
    shortLabel: 'Self Initiative',
  },
};

export const TASK_STATUS_META: Record<
  TaskStatus,
  { label: string; textClass: string; order: number }
> = {
  allotted: {
    label: 'Allotted',
    textClass: 'text-slate-600',
    order: 2,
  },
  in_progress: {
    label: 'In Progress',
    textClass: 'text-amber-700',
    order: 1,
  },
  pending: {
    label: 'Pending',
    textClass: 'text-amber-800',
    order: 1,
  },
  completed: {
    label: 'Completed',
    textClass: 'text-emerald-700',
    order: 3,
  },
};

export const DELAY_REASONS = [
  'Dependency on another team',
  'Scope expanded mid-task',
  'Bandwidth / competing priorities',
  'Technical or portal blocker',
  'Needs better TAT estimation',
  'Other',
];

export function isTaskOverdue(task: TaskItem, nowMs = Date.now()): boolean {
  return task.status !== 'completed' && nowMs > task.tatDeadlineMs;
}

export function isTaskCompletedLate(task: TaskItem): boolean {
  return (
    task.status === 'completed' &&
    task.completedAtMs > 0 &&
    task.completedAtMs > task.tatDeadlineMs
  );
}

export function isTaskTatMissed(task: TaskItem, nowMs = Date.now()): boolean {
  return isTaskOverdue(task, nowMs) || isTaskCompletedLate(task);
}

export function getTaskDelayMs(task: TaskItem, nowMs = Date.now()): number {
  if (task.status === 'completed') {
    return task.completedAtMs > task.tatDeadlineMs
      ? task.completedAtMs - task.tatDeadlineMs
      : 0;
  }
  return nowMs > task.tatDeadlineMs ? nowMs - task.tatDeadlineMs : 0;
}

export function formatDurationCompact(ms: number): string {
  if (ms <= 0) return '0m';
  const totalMin = Math.max(1, Math.round(ms / 60000));
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

export function formatDeadline(ms: number): string {
  if (!ms) return '—';
  const d = new Date(ms);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  const timeStr = d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  if (sameDay) return `Today, ${timeStr}`;

  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const isTomorrow =
    d.getFullYear() === tomorrow.getFullYear() &&
    d.getMonth() === tomorrow.getMonth() &&
    d.getDate() === tomorrow.getDate();
  if (isTomorrow) return `Tomorrow, ${timeStr}`;

  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  }) + `, ${timeStr}`;
}

export function toDatetimeLocalValue(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function sortTasks(tasks: TaskItem[], nowMs = Date.now()): TaskItem[] {
  return [...tasks].sort((a, b) => {
    const aOver = isTaskOverdue(a, nowMs) ? 0 : 1;
    const bOver = isTaskOverdue(b, nowMs) ? 0 : 1;
    if (aOver !== bOver) return aOver - bOver;

    const orderDiff =
      TASK_STATUS_META[a.status].order - TASK_STATUS_META[b.status].order;
    if (orderDiff !== 0) return orderDiff;

    return a.tatDeadlineMs - b.tatDeadlineMs;
  });
}

export function computePerformanceReport(
  members: TeamMember[],
  tasks: TaskItem[],
  nowMs = Date.now()
): PerformanceRow[] {
  return members.map((member) => {
    const mine = tasks.filter((t) => t.assigneeId === member.id);
    const allottedCount = mine.filter((t) => t.source === 'allotted').length;
    const selfOrDirectCount = mine.filter(
      (t) => t.source === 'direct_team' || t.source === 'self_initiative'
    ).length;

    const completed = mine.filter((t) => t.status === 'completed');
    const completedOnTime = completed.filter((t) => !isTaskCompletedLate(t)).length;
    const completedLate = completed.filter((t) => isTaskCompletedLate(t)).length;
    const activeOverdue = mine.filter((t) => isTaskOverdue(t, nowMs)).length;
    const activeOnTrack = mine.filter(
      (t) => t.status !== 'completed' && !isTaskOverdue(t, nowMs)
    ).length;

    const evaluatedTotal = completedOnTime + completedLate + activeOverdue;
    const onTimeRate =
      evaluatedTotal > 0 ? Math.round((completedOnTime / evaluatedTotal) * 100) : null;

    const delayedTasks = mine.filter((t) => isTaskTatMissed(t, nowMs));
    const totalDelayMs = delayedTasks.reduce(
      (acc, t) => acc + getTaskDelayMs(t, nowMs),
      0
    );
    const avgDelayMs =
      delayedTasks.length > 0 ? Math.round(totalDelayMs / delayedTasks.length) : 0;

    const reasonCounts: Record<string, number> = {};
    delayedTasks.forEach((t) => {
      if (t.delayReason) {
        reasonCounts[t.delayReason] = (reasonCounts[t.delayReason] || 0) + 1;
      }
    });
    const topDelayReason =
      Object.entries(reasonCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'None recorded';

    let improvementFocus = 'On track';
    if (mine.length === 0) {
      improvementFocus = 'No tasks assigned yet';
    } else if (activeOverdue > 0) {
      const biggerDelayed = delayedTasks.filter((t) => t.taskType === 'bigger').length;
      if (biggerDelayed > 0) {
        improvementFocus = `Clear ${activeOverdue} overdue task(s); break Projects into daily milestones`;
      } else {
        improvementFocus = `Clear ${activeOverdue} overdue item(s) and log delay reason`;
      }
    } else if (onTimeRate !== null && onTimeRate < 80) {
      improvementFocus =
        topDelayReason !== 'None recorded'
          ? `Address recurring blocker: ${topDelayReason}`
          : 'Improve TAT estimation & mid-day status updates';
    } else if (completedOnTime > 0 && selfOrDirectCount > 0) {
      improvementFocus = 'Consistent TAT compliance & strong self-initiative';
    } else if (completedOnTime > 0) {
      improvementFocus = 'Meeting TAT targets consistently';
    }

    return {
      member,
      totalTasks: mine.length,
      allottedCount,
      selfOrDirectCount,
      completedOnTime,
      completedLate,
      activeOverdue,
      activeOnTrack,
      onTimeRate,
      avgDelayMs,
      topDelayReason,
      improvementFocus,
      byType: {
        daily: mine.filter((t) => t.taskType === 'daily').length,
        regular: mine.filter((t) => t.taskType === 'regular').length,
        bigger: mine.filter((t) => t.taskType === 'bigger').length,
      },
    };
  });
}
