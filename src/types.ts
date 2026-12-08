export type UserRole = 'admin' | 'resource';

export type TaskType = 'daily' | 'regular' | 'bigger';

export type TaskSource = 'allotted' | 'direct_team' | 'self_initiative';

export type TaskStatus = 'allotted' | 'in_progress' | 'pending' | 'completed';

export type WorkspaceView = 'tasks' | 'daily' | 'reports' | 'team';

export interface TeamMember {
  id: string;
  workspaceId: string;
  name: string;
  role: UserRole;
  designation: string;
  linkedUid: string;
  active: boolean;
  email?: string; // loaded from PII-isolated memberContacts when permitted
}

export interface UserLink {
  uid: string;
  workspaceId: string;
  memberId: string;
  role: UserRole;
  displayName: string;
}

export interface TaskItem {
  id: string;
  workspaceId: string;
  taskCode: string;
  title: string;
  description: string;
  taskType: TaskType;
  source: TaskSource;
  status: TaskStatus;
  assigneeId: string;
  assigneeName: string;
  allottedByName: string;
  createdByUid: string;
  tatLabel: string;
  tatDeadlineMs: number;
  updateNote: string;
  delayReason: string;
  improvementNote: string;
  completedAtMs: number; // 0 when not completed
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PerformanceRow {
  member: TeamMember;
  totalTasks: number;
  allottedCount: number;
  selfOrDirectCount: number;
  completedOnTime: number;
  completedLate: number;
  activeOverdue: number;
  activeOnTrack: number;
  onTimeRate: number | null;
  avgDelayMs: number;
  topDelayReason: string;
  improvementFocus: string;
  byType: {
    daily: number;
    regular: number;
    bigger: number;
  };
}
