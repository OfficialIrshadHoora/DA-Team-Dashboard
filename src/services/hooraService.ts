import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  TaskItem,
  TaskSource,
  TaskStatus,
  TaskType,
  TeamMember,
  UserLink,
  UserRole,
} from '../types';
import { isAdminEmailAddress } from '../utils/taskHelpers';

const WORKSPACE_ID = 'hoora-tech';

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

export async function fetchUserLink(uid: string): Promise<UserLink | null> {
  const path = `userLinks/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'userLinks', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid),
      workspaceId: String(d.workspaceId),
      memberId: String(d.memberId),
      role: d.role as UserRole,
      displayName: String(d.displayName),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureAdminSetup(user: User): Promise<UserLink> {
  const memberId = 'mem_irshad';
  const displayName = (user.displayName || 'Irshad').trim().slice(0, 100) || 'Irshad';

  const memberRef = doc(db, 'members', memberId);
  try {
    const memberSnap = await getDoc(memberRef);
    if (!memberSnap.exists()) {
      await setDoc(memberRef, {
        workspaceId: WORKSPACE_ID,
        name: 'Irshad',
        role: 'admin',
        designation: 'Admin · Hoora Technologies',
        linkedUid: user.uid,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (memberSnap.data().linkedUid !== user.uid) {
      await updateDoc(memberRef, {
        linkedUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `members/${memberId}`);
  }

  if (user.email) {
    try {
      await setDoc(doc(db, 'memberContacts', memberId), {
        memberId,
        linkedUid: user.uid,
        email: user.email.slice(0, 200),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `memberContacts/${memberId}`);
    }
  }

  const linkRef = doc(db, 'userLinks', user.uid);
  try {
    const existingLink = await getDoc(linkRef);
    if (!existingLink.exists()) {
      await setDoc(linkRef, {
        uid: user.uid,
        workspaceId: WORKSPACE_ID,
        memberId,
        role: 'admin',
        displayName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `userLinks/${user.uid}`);
  }

  return {
    uid: user.uid,
    workspaceId: WORKSPACE_ID,
    memberId,
    role: 'admin',
    displayName,
  };
}

export async function fetchAvailableMembersForClaim(): Promise<TeamMember[]> {
  try {
    const q = query(
      collection(db, 'members'),
      where('workspaceId', '==', WORKSPACE_ID),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        workspaceId: String(data.workspaceId),
        name: String(data.name),
        role: data.role as UserRole,
        designation: String(data.designation),
        linkedUid: String(data.linkedUid || ''),
        active: Boolean(data.active),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'members');
  }
}

export async function claimExistingMember(
  user: User,
  member: TeamMember
): Promise<UserLink> {
  try {
    await updateDoc(doc(db, 'members', member.id), {
      linkedUid: user.uid,
      updatedAt: serverTimestamp(),
    });

    await setDoc(doc(db, 'userLinks', user.uid), {
      uid: user.uid,
      workspaceId: WORKSPACE_ID,
      memberId: member.id,
      role: 'resource',
      displayName: member.name,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      uid: user.uid,
      workspaceId: WORKSPACE_ID,
      memberId: member.id,
      role: 'resource',
      displayName: member.name,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `members/${member.id}`);
  }
}

export async function joinAsNewResource(
  user: User,
  name: string,
  designation: string
): Promise<UserLink> {
  const memberId = `mem_${user.uid}`;
  const cleanName = (name.trim() || user.displayName || 'Team Member').slice(0, 100);
  const cleanRole = (designation.trim() || 'Resource').slice(0, 100);

  try {
    await setDoc(doc(db, 'members', memberId), {
      workspaceId: WORKSPACE_ID,
      name: cleanName,
      role: 'resource',
      designation: cleanRole,
      linkedUid: user.uid,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (user.email) {
      await setDoc(doc(db, 'memberContacts', memberId), {
        memberId,
        linkedUid: user.uid,
        email: user.email.slice(0, 200),
        updatedAt: serverTimestamp(),
      });
    }

    await setDoc(doc(db, 'userLinks', user.uid), {
      uid: user.uid,
      workspaceId: WORKSPACE_ID,
      memberId,
      role: 'resource',
      displayName: cleanName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      uid: user.uid,
      workspaceId: WORKSPACE_ID,
      memberId,
      role: 'resource',
      displayName: cleanName,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `members/${memberId}`);
  }
}

export function subscribeMembers(
  onData: (members: TeamMember[]) => void
): () => void {
  const q = query(
    collection(db, 'members'),
    where('workspaceId', '==', WORKSPACE_ID),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: TeamMember[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          workspaceId: String(data.workspaceId),
          name: String(data.name),
          role: data.role as UserRole,
          designation: String(data.designation),
          linkedUid: String(data.linkedUid || ''),
          active: Boolean(data.active),
        };
      });
      list.sort((a, b) => {
        if (a.role !== b.role) return a.role === 'admin' ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'members');
    }
  );
}

export function subscribeMemberContacts(
  isAdmin: boolean,
  onData: (emailByMemberId: Record<string, string>) => void
): () => void {
  if (!isAdmin) {
    onData({});
    return () => {};
  }
  const q = query(collection(db, 'memberContacts'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, string> = {};
      snap.docs.forEach((d) => {
        const data = d.data();
        if (data.memberId && data.email) {
          map[String(data.memberId)] = String(data.email);
        }
      });
      onData(map);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'memberContacts');
    }
  );
}

export function subscribeTasks(onData: (tasks: TaskItem[]) => void): () => void {
  const q = query(
    collection(db, 'tasks'),
    where('workspaceId', '==', WORKSPACE_ID),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: TaskItem[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          workspaceId: String(data.workspaceId),
          taskCode: String(data.taskCode),
          title: String(data.title),
          description: String(data.description || ''),
          taskType: data.taskType as TaskType,
          source: data.source as TaskSource,
          status: data.status as TaskStatus,
          assigneeId: String(data.assigneeId),
          assigneeName: String(data.assigneeName),
          allottedByName: String(data.allottedByName),
          createdByUid: String(data.createdByUid),
          tatLabel: String(data.tatLabel),
          tatDeadlineMs: Number(data.tatDeadlineMs),
          updateNote: String(data.updateNote || ''),
          delayReason: String(data.delayReason || ''),
          improvementNote: String(data.improvementNote || ''),
          completedAtMs: Number(data.completedAtMs || 0),
          createdAtMs: toMillis(data.createdAt),
          updatedAtMs: toMillis(data.updatedAt),
        };
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'tasks');
    }
  );
}

export async function initializeHooraStarterTeam(user: User): Promise<void> {
  const now = Date.now();
  const hour = 3600000;
  const day = 86400000;

  const starterMembers: Array<{ id: string; name: string; designation: string }> = [
    { id: 'mem_kunal', name: 'Kunal', designation: 'Data Analyst' },
    { id: 'mem_jui', name: 'Jui', designation: 'Data Analyst' },
    { id: 'mem_monika', name: 'Monika', designation: 'Data Analyst' },
  ];

  const memberSnaps = await Promise.all(
    starterMembers.map((m) => getDoc(doc(db, 'members', m.id)))
  );
  const missingMembers = starterMembers.filter((_, idx) => !memberSnaps[idx].exists());

  if (missingMembers.length > 0) {
    const memberBatch = writeBatch(db);
    missingMembers.forEach((m) => {
      memberBatch.set(doc(db, 'members', m.id), {
        workspaceId: WORKSPACE_ID,
        name: m.name,
        role: 'resource',
        designation: m.designation,
        linkedUid: '',
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    try {
      await memberBatch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'members');
    }
  }

  const starterTasks = [
    {
      id: 'task_seed_101',
      taskCode: 'HR-101',
      title: 'Daily morning MIS pulse & booking conversion check',
      description: 'Validate morning metrics dashboard and publish daily pulse summary.',
      taskType: 'daily',
      source: 'allotted',
      status: 'in_progress',
      assigneeId: 'mem_kunal',
      assigneeName: 'Kunal',
      allottedByName: 'Irshad',
      tatLabel: '4 Hours',
      tatDeadlineMs: now + 3 * hour,
      updateNote: 'Verified city-level funnel numbers; finalizing deck',
      delayReason: '',
      improvementNote: '',
      completedAtMs: 0,
    },
    {
      id: 'task_seed_102',
      taskCode: 'HR-102',
      title: 'Ad-hoc partner payout variance query',
      description: 'Cross-check weekly vendor payouts and isolate outlier discrepancies.',
      taskType: 'regular',
      source: 'allotted',
      status: 'pending',
      assigneeId: 'mem_jui',
      assigneeName: 'Jui',
      allottedByName: 'Irshad',
      tatLabel: '6 Hours',
      tatDeadlineMs: now - 2 * hour,
      updateNote: 'Waiting on finance SQL table refresh for 2 zones',
      delayReason: 'Dependency on another team',
      improvementNote: 'Ping finance data owner 2 hours prior to TAT cutoff',
      completedAtMs: 0,
    },
    {
      id: 'task_seed_103',
      taskCode: 'HR-103',
      title: 'Customer retention cohort deep-dive & dashboard',
      description: 'Build 90-day cohort retention breakdown for city expansion review.',
      taskType: 'bigger',
      source: 'allotted',
      status: 'allotted',
      assigneeId: 'mem_monika',
      assigneeName: 'Monika',
      allottedByName: 'Irshad',
      tatLabel: '3 Days',
      tatDeadlineMs: now + 3 * day,
      updateNote: 'Draft outline started',
      delayReason: '',
      improvementNote: '',
      completedAtMs: 0,
    },
    {
      id: 'task_seed_104',
      taskCode: 'HR-104',
      title: 'Customer support escalation audit (Marketing team request)',
      description: 'Direct request from Marketing to audit yesterday feedback tags.',
      taskType: 'regular',
      source: 'direct_team',
      status: 'completed',
      assigneeId: 'mem_kunal',
      assigneeName: 'Kunal',
      allottedByName: 'Kunal',
      tatLabel: '4 Hours',
      tatDeadlineMs: now - 1 * hour,
      updateNote: 'Shared audited sheet with Marketing lead',
      delayReason: '',
      improvementNote: '',
      completedAtMs: now - 2 * hour,
    },
  ];

  const taskSnaps = await Promise.all(
    starterTasks.map((t) => getDoc(doc(db, 'tasks', t.id)))
  );
  const missingTasks = starterTasks.filter((_, idx) => !taskSnaps[idx].exists());

  if (missingTasks.length > 0) {
    const taskBatch = writeBatch(db);
    missingTasks.forEach((t) => {
      taskBatch.set(doc(db, 'tasks', t.id), {
        workspaceId: WORKSPACE_ID,
        ...t,
        createdByUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    try {
      await taskBatch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'tasks');
    }
  }
}

export async function addTeamMember(input: {
  name: string;
  designation: string;
  email: string;
  role: UserRole;
}): Promise<void> {
  const cleanName = input.name.trim().slice(0, 100);
  const slug = cleanName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  const memberId = `mem_${slug || 'member'}_${Date.now().toString(36)}`;

  try {
    await setDoc(doc(db, 'members', memberId), {
      workspaceId: WORKSPACE_ID,
      name: cleanName,
      role: input.role,
      designation: (input.designation.trim() || 'Data Analyst').slice(0, 100),
      linkedUid: '',
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (input.email.trim()) {
      await setDoc(doc(db, 'memberContacts', memberId), {
        memberId,
        linkedUid: '',
        email: input.email.trim().toLowerCase().slice(0, 200),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `members/${memberId}`);
  }
}

export async function removeTeamMember(memberId: string): Promise<void> {
  try {
    const memberRef = doc(db, 'members', memberId);
    const snap = await getDoc(memberRef);
    const linkedUid = snap.exists() ? String(snap.data().linkedUid || '') : '';

    const batch = writeBatch(db);
    batch.delete(memberRef);
    batch.delete(doc(db, 'memberContacts', memberId));
    if (linkedUid) {
      batch.delete(doc(db, 'userLinks', linkedUid));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `members/${memberId}`);
  }
}

export async function createTaskDoc(input: {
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
}): Promise<void> {
  const id = `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const completedAtMs = input.status === 'completed' ? Date.now() : 0;

  try {
    await setDoc(doc(db, 'tasks', id), {
      workspaceId: WORKSPACE_ID,
      taskCode: input.taskCode.trim().slice(0, 32) || 'HR-101',
      title: input.title.trim().slice(0, 200),
      description: input.description.trim().slice(0, 1000),
      taskType: input.taskType,
      source: input.source,
      status: input.status,
      assigneeId: input.assigneeId,
      assigneeName: input.assigneeName.trim().slice(0, 100) || 'Team Member',
      allottedByName: input.allottedByName.trim().slice(0, 100) || 'Admin',
      createdByUid: input.createdByUid,
      tatLabel: input.tatLabel.trim().slice(0, 60) || 'Custom TAT',
      tatDeadlineMs: input.tatDeadlineMs,
      updateNote: input.updateNote.trim().slice(0, 500),
      delayReason: '',
      improvementNote: '',
      completedAtMs,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `tasks/${id}`);
  }
}

export async function updateTaskDoc(
  taskId: string,
  patch: Partial<{
    title: string;
    description: string;
    taskType: TaskType;
    source: TaskSource;
    status: TaskStatus;
    assigneeId: string;
    assigneeName: string;
    tatLabel: string;
    tatDeadlineMs: number;
    updateNote: string;
    delayReason: string;
    improvementNote: string;
    completedAtMs: number;
  }>
): Promise<void> {
  const sanitized: Record<string, unknown> = { ...patch };
  if (typeof patch.title === 'string') {
    sanitized.title = patch.title.trim().slice(0, 200);
  }
  if (typeof patch.description === 'string') {
    sanitized.description = patch.description.trim().slice(0, 1000);
  }
  if (typeof patch.assigneeName === 'string') {
    sanitized.assigneeName = patch.assigneeName.trim().slice(0, 100) || 'Team Member';
  }
  if (typeof patch.tatLabel === 'string') {
    sanitized.tatLabel = patch.tatLabel.trim().slice(0, 60) || 'Custom TAT';
  }
  if (typeof patch.updateNote === 'string') {
    sanitized.updateNote = patch.updateNote.trim().slice(0, 500);
  }
  if (typeof patch.delayReason === 'string') {
    sanitized.delayReason = patch.delayReason.trim().slice(0, 200);
  }
  if (typeof patch.improvementNote === 'string') {
    sanitized.improvementNote = patch.improvementNote.trim().slice(0, 500);
  }

  try {
    await updateDoc(doc(db, 'tasks', taskId), {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tasks/${taskId}`);
  }
}

export async function deleteTaskDoc(taskId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `tasks/${taskId}`);
  }
}

export function isUserAdmin(user: User | null, link: UserLink | null): boolean {
  if (!user) return false;
  if (isAdminEmailAddress(user.email)) return true;
  return link?.role === 'admin';
}
