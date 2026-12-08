import React, { useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import { Menu, Plus, Search, Sparkles } from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { DailyChecklist } from './components/DailyChecklist';
import { ImprovementModal } from './components/ImprovementModal';
import { PerformanceReport } from './components/PerformanceReport';
import { Sidebar } from './components/Sidebar';
import { SummaryFilterKey, SummaryStrip } from './components/SummaryStrip';
import { TaskModal } from './components/TaskModal';
import { TaskTable } from './components/TaskTable';
import { TeamModal } from './components/TeamModal';
import { TeamOverview } from './components/TeamOverview';
import { auth, googleProvider } from './firebase';
import {
  addTeamMember,
  claimExistingMember,
  createTaskDoc,
  deleteTaskDoc,
  ensureAdminSetup,
  fetchAvailableMembersForClaim,
  fetchUserLink,
  initializeHooraStarterTeam,
  isUserAdmin,
  joinAsNewResource,
  removeTeamMember,
  subscribeMemberContacts,
  subscribeMembers,
  subscribeTasks,
  updateTaskDoc,
} from './services/hooraService';
import {
  TaskItem,
  TaskSource,
  TaskStatus,
  TaskType,
  TeamMember,
  UserLink,
  WorkspaceView,
} from './types';
import {
  isAdminEmailAddress,
  isTaskOverdue,
  sortTasks,
} from './utils/taskHelpers';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [userLink, setUserLink] = useState<UserLink | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [claimOptions, setClaimOptions] = useState<TeamMember[]>([]);

  const [members, setMembers] = useState<TeamMember[]>([]);
  const [contactMap, setContactMap] = useState<Record<string, string>>({});
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [activeView, setActiveView] = useState<WorkspaceView>('tasks');
  const [selectedMemberId, setSelectedMemberId] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<'all' | TaskType>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | TaskSource>('all');
  const [summaryFilter, setSummaryFilter] = useState<SummaryFilterKey>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [improvementTask, setImprovementTask] = useState<TaskItem | null>(null);
  const [seedingTeam, setSeedingTeam] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setErrorNotice(null);
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((cur) => (cur === msg ? null : cur));
    }, 3200);
  };

  const showError = (err: unknown, fallback: string) => {
    let message = fallback;
    if (err instanceof Error && err.message) {
      try {
        const parsed = JSON.parse(err.message);
        if (parsed?.error) message = String(parsed.error);
      } catch {
        message = err.message;
      }
    }
    setErrorNotice(message);
    window.setTimeout(() => {
      setErrorNotice((cur) => (cur === message ? null : cur));
    }, 5500);
  };

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthError(null);
      if (!firebaseUser) {
        setUserLink(null);
        setNeedsOnboarding(false);
        setMembers([]);
        setTasks([]);
        setAuthReady(true);
        return;
      }

      try {
        let link = await fetchUserLink(firebaseUser.uid);
        if (!link && isAdminEmailAddress(firebaseUser.email)) {
          link = await ensureAdminSetup(firebaseUser);
        }

        if (link) {
          setUserLink(link);
          setNeedsOnboarding(false);
        } else {
          const available = await fetchAvailableMembersForClaim();
          setClaimOptions(available);
          setNeedsOnboarding(true);
        }
      } catch (err) {
        setAuthError(
          err instanceof Error ? err.message : 'Unable to verify account.'
        );
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, []);

  const adminUser = isUserAdmin(user, userLink);

  useEffect(() => {
    if (!authReady || !user || !userLink) return;
    const unsubMembers = subscribeMembers(setMembers);
    const unsubTasks = subscribeTasks(setTasks);
    const unsubContacts = subscribeMemberContacts(adminUser, setContactMap);
    return () => {
      unsubMembers();
      unsubTasks();
      unsubContacts();
    };
  }, [authReady, user, userLink, adminUser]);

  const enrichedMembers = useMemo(() => {
    return members.map((m) => ({
      ...m,
      email: contactMap[m.id] || m.email,
    }));
  }, [members, contactMap]);

  const currentMember: TeamMember = useMemo(() => {
    const found = enrichedMembers.find((m) => m.id === userLink?.memberId);
    if (found) return found;
    return {
      id: userLink?.memberId || 'mem_self',
      workspaceId: 'hoora-tech',
      name: userLink?.displayName || user?.displayName || 'Team Member',
      role: adminUser ? 'admin' : 'resource',
      designation: adminUser ? 'Admin' : 'Resource',
      linkedUid: user?.uid || '',
      active: true,
      email: user?.email || undefined,
    };
  }, [enrichedMembers, userLink, user, adminUser]);

  const scopedTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (selectedMemberId !== 'all' && t.assigneeId !== selectedMemberId) {
        return false;
      }
      if (selectedType !== 'all' && t.taskType !== selectedType) return false;
      return true;
    });
  }, [tasks, selectedMemberId, selectedType]);

  const counts = useMemo(
    () => ({
      all: scopedTasks.length,
      allotted: scopedTasks.filter(
        (t) => t.status === 'allotted' && !isTaskOverdue(t, nowMs)
      ).length,
      active: scopedTasks.filter(
        (t) =>
          (t.status === 'in_progress' || t.status === 'pending') &&
          !isTaskOverdue(t, nowMs)
      ).length,
      completed: scopedTasks.filter((t) => t.status === 'completed').length,
      overdue: scopedTasks.filter((t) => isTaskOverdue(t, nowMs)).length,
    }),
    [scopedTasks, nowMs]
  );

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = scopedTasks.filter((t) => {
      if (sourceFilter !== 'all' && t.source !== sourceFilter) return false;

      if (summaryFilter === 'allotted') {
        if (t.status !== 'allotted' || isTaskOverdue(t, nowMs)) return false;
      } else if (summaryFilter === 'active') {
        if (
          (t.status !== 'in_progress' && t.status !== 'pending') ||
          isTaskOverdue(t, nowMs)
        ) {
          return false;
        }
      } else if (summaryFilter === 'completed') {
        if (t.status !== 'completed') return false;
      } else if (summaryFilter === 'overdue') {
        if (!isTaskOverdue(t, nowMs)) return false;
      }

      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.taskCode.toLowerCase().includes(q) ||
        t.assigneeName.toLowerCase().includes(q) ||
        t.updateNote.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    });
    return sortTasks(list, nowMs);
  }, [scopedTasks, sourceFilter, summaryFilter, searchQuery, nowMs]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google sign-in failed.'
      );
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleClaimMember = async (member: TeamMember) => {
    if (!user) return;
    const link = await claimExistingMember(user, member);
    setUserLink(link);
    setNeedsOnboarding(false);
    showNotice(`Welcome to Hoora Technologies, ${member.name}.`);
  };

  const handleJoinAsNew = async (name: string, designation: string) => {
    if (!user) return;
    const link = await joinAsNewResource(user, name, designation);
    setUserLink(link);
    setNeedsOnboarding(false);
    showNotice(`Welcome to Hoora Technologies, ${link.displayName}.`);
  };

  const handleSeedStarterTeam = async () => {
    if (!user || !adminUser) return;
    setSeedingTeam(true);
    try {
      await initializeHooraStarterTeam(user);
      showNotice('Added Kunal, Jui, Monika and starter Hoora tasks.');
    } catch (err) {
      showError(err, 'Unable to initialize starter team.');
    } finally {
      setSeedingTeam(false);
    }
  };

  const nextTaskCode = () => {
    const nums = tasks
      .map((t) => Number(t.taskCode.replace(/\D/g, '')))
      .filter((n) => !Number.isNaN(n) && n > 0);
    const next = nums.length ? Math.max(...nums) + 1 : 101;
    return `HR-${next}`;
  };

  const handleStatusChange = async (task: TaskItem, nextStatus: TaskStatus) => {
    if (task.status === nextStatus) return;
    const completedAtMs = nextStatus === 'completed' ? Date.now() : 0;
    try {
      await updateTaskDoc(task.id, { status: nextStatus, completedAtMs });

      if (
        nextStatus === 'completed' &&
        completedAtMs > task.tatDeadlineMs &&
        !task.delayReason
      ) {
        setImprovementTask({ ...task, status: nextStatus, completedAtMs });
        showNotice('Task completed after TAT — please log an improvement note.');
      } else {
        showNotice(`Status updated to ${nextStatus.replace('_', ' ')}.`);
      }
    } catch (err) {
      showError(err, 'Unable to update task status.');
    }
  };

  const handleToggleComplete = async (task: TaskItem) => {
    await handleStatusChange(
      task,
      task.status === 'completed' ? 'in_progress' : 'completed'
    );
  };

  const handleSaveTask = async (data: {
    title: string;
    description: string;
    taskType: TaskType;
    source: TaskSource;
    status: TaskStatus;
    assigneeId: string;
    tatLabel: string;
    tatDeadlineMs: number;
    updateNote: string;
  }) => {
    if (!user) return;
    const assignee =
      enrichedMembers.find((m) => m.id === data.assigneeId) || currentMember;

    try {
      if (editingTask) {
        await updateTaskDoc(editingTask.id, {
          title: data.title,
          description: data.description,
          taskType: data.taskType,
          ...(adminUser
            ? {
                source: data.source,
                assigneeId: assignee.id,
                assigneeName: assignee.name,
              }
            : {}),
          status: data.status,
          tatLabel: data.tatLabel,
          tatDeadlineMs: data.tatDeadlineMs,
          updateNote: data.updateNote,
          completedAtMs:
            data.status === 'completed'
              ? editingTask.completedAtMs || Date.now()
              : 0,
        });
        showNotice(`Updated "${data.title}".`);
      } else {
        await createTaskDoc({
          taskCode: nextTaskCode(),
          title: data.title,
          description: data.description,
          taskType: data.taskType,
          source: data.source,
          status: data.status,
          assigneeId: assignee.id,
          assigneeName: assignee.name,
          allottedByName: currentMember.name,
          createdByUid: user.uid,
          tatLabel: data.tatLabel,
          tatDeadlineMs: data.tatDeadlineMs,
          updateNote: data.updateNote,
        });
        showNotice(
          adminUser
            ? `Allotted "${data.title}" to ${assignee.name}.`
            : `Added "${data.title}" with TAT ${data.tatLabel}.`
        );
      }

      setTaskModalOpen(false);
      setEditingTask(null);
    } catch (err) {
      showError(err, 'Unable to save task.');
    }
  };

  if (!authReady || !user || needsOnboarding) {
    return (
      <AuthGate
        user={user}
        loading={!authReady}
        needsOnboarding={needsOnboarding}
        availableMembers={claimOptions}
        authError={authError}
        onSignIn={handleSignIn}
        onClaimMember={handleClaimMember}
        onJoinAsNew={handleJoinAsNew}
        onSignOut={handleSignOut}
      />
    );
  }

  const activeMemberName =
    selectedMemberId === 'all'
      ? null
      : enrichedMembers.find((m) => m.id === selectedMemberId)?.name || null;

  const viewTitle =
    activeView === 'tasks'
      ? 'All Team Tasks'
      : activeView === 'daily'
        ? 'By Task Type'
        : activeView === 'reports'
          ? 'Performance Report'
          : 'Team Roster';

  const summaryTabs: Array<{ id: SummaryFilterKey; label: string; count: number }> = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'allotted', label: 'Allotted', count: counts.allotted },
    { id: 'active', label: 'In Progress / Pending', count: counts.active },
    { id: 'completed', label: 'Completed', count: counts.completed },
    { id: 'overdue', label: 'TAT Breached', count: counts.overdue },
  ];

  const showStarterBanner =
    adminUser &&
    enrichedMembers.filter((m) => m.role === 'resource').length === 0;

  return (
    <div className="min-h-screen flex bg-white text-slate-900">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        members={enrichedMembers}
        selectedMemberId={selectedMemberId}
        onSelectMember={setSelectedMemberId}
        selectedType={selectedType}
        onSelectType={setSelectedType}
        isAdmin={adminUser}
        currentMemberName={currentMember.name}
        currentUserEmail={user.email || ''}
        currentRole={adminUser ? 'admin' : 'resource'}
        onOpenTeamModal={() => setTeamModalOpen(true)}
        onSignOut={handleSignOut}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0 bg-slate-50/40">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-6 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-400 hidden sm:inline">
                Hoora Technologies · DA Team
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <h1 className="font-display text-base font-semibold text-slate-900 truncate">
                {viewTitle}
              </h1>
              {activeMemberName && (
                <>
                  <span className="text-slate-300">/</span>
                  <span className="text-slate-900 font-medium truncate">
                    {activeMemberName}
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingTask(null);
              setTaskModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-slate-900 bg-yellow-400 hover:bg-yellow-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{adminUser ? 'Allot Task' : 'Add My Task'}</span>
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1380px] w-full mx-auto space-y-5">
          {showStarterBanner && (
            <div className="bg-yellow-50 border border-yellow-300 rounded-lg px-5 py-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  Initialize your Hoora DA Team starter workspace
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  Add Kunal, Jui, and Monika with sample Recurring Tasks, Ad-hoc Tasks, and Projects in one click.
                </div>
              </div>
              <button
                type="button"
                disabled={seedingTeam}
                onClick={handleSeedStarterTeam}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-slate-900 bg-yellow-400 hover:bg-yellow-300 rounded-md transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {seedingTeam
                    ? 'Setting up...'
                    : 'Set Up Kunal, Jui & Monika'}
                </span>
              </button>
            </div>
          )}

          {activeView !== 'reports' && (
            <SummaryStrip
              counts={{
                allotted: counts.allotted,
                active: counts.active,
                completed: counts.completed,
                overdue: counts.overdue,
              }}
              activeFilter={summaryFilter}
              onSelectFilter={(next) => {
                setSummaryFilter(next);
                if (activeView !== 'tasks') setActiveView('tasks');
              }}
            />
          )}

          {activeView === 'tasks' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
                  {summaryTabs.map((tab) => {
                    const active = summaryFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setSummaryFilter(tab.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                          active
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {tab.label} ({tab.count})
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search tasks, resource, or note..."
                      className="pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-200 rounded-md w-56 sm:w-64 focus:border-yellow-500 focus:outline-none"
                    />
                  </div>

                  <select
                    value={selectedType}
                    onChange={(e) =>
                      setSelectedType(e.target.value as 'all' | TaskType)
                    }
                    aria-label="Filter by task type"
                    className="px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-md text-slate-700 focus:border-yellow-500 focus:outline-none"
                  >
                    <option value="all">All Task Types</option>
                    <option value="regular" title="Immediate requests and unscheduled assignments.">
                      Ad-hoc Tasks
                    </option>
                    <option value="daily" title="Weekly, monthly and regularly scheduled work.">
                      Recurring Tasks
                    </option>
                    <option value="bigger" title="Major, long-term initiatives and deliverables.">
                      Projects
                    </option>
                  </select>

                  <select
                    value={sourceFilter}
                    onChange={(e) =>
                      setSourceFilter(e.target.value as 'all' | TaskSource)
                    }
                    aria-label="Filter by task source"
                    className="px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-md text-slate-700 focus:border-yellow-500 focus:outline-none"
                  >
                    <option value="all">All Sources</option>
                    <option value="allotted">Allotted by Admin</option>
                    <option value="direct_team">Direct from Other Team</option>
                    <option value="self_initiative">Self Initiative</option>
                  </select>
                </div>
              </div>

              <TaskTable
                tasks={filteredTasks}
                members={enrichedMembers}
                isAdmin={adminUser}
                currentMemberId={currentMember.id}
                currentUserUid={user.uid}
                onToggleComplete={handleToggleComplete}
                onChangeStatus={handleStatusChange}
                onUpdateNote={async (taskId, note) => {
                  try {
                    await updateTaskDoc(taskId, { updateNote: note });
                    showNotice('Progress note saved.');
                  } catch (err) {
                    showError(err, 'Unable to save progress note.');
                  }
                }}
                onEditTask={(task) => {
                  setEditingTask(task);
                  setTaskModalOpen(true);
                }}
                onDeleteTask={async (taskId) => {
                  try {
                    await deleteTaskDoc(taskId);
                    showNotice('Task deleted.');
                  } catch (err) {
                    showError(err, 'Unable to delete task.');
                  }
                }}
                onOpenImprovement={(task) => setImprovementTask(task)}
                onCreateTask={() => {
                  setEditingTask(null);
                  setTaskModalOpen(true);
                }}
              />
            </div>
          )}

          {activeView === 'daily' && (
            <DailyChecklist
              tasks={scopedTasks}
              members={enrichedMembers}
              isAdmin={adminUser}
              currentMemberId={currentMember.id}
              onToggleComplete={handleToggleComplete}
              onUpdateNote={async (taskId, note) => {
                try {
                  await updateTaskDoc(taskId, { updateNote: note });
                  showNotice('Update note saved.');
                } catch (err) {
                  showError(err, 'Unable to save update note.');
                }
              }}
            />
          )}

          {activeView === 'reports' && (
            <PerformanceReport
              members={enrichedMembers}
              tasks={tasks}
              isAdmin={adminUser}
              currentMemberId={currentMember.id}
              onOpenImprovement={(task) => setImprovementTask(task)}
              onSelectMemberTasks={(memberId) => {
                setSelectedMemberId(memberId);
                setActiveView('tasks');
              }}
            />
          )}

          {activeView === 'team' && (
            <TeamOverview
              members={enrichedMembers}
              tasks={tasks}
              isAdmin={adminUser}
              onFilterMember={(memberId) => {
                setSelectedMemberId(memberId);
                setActiveView('tasks');
              }}
              onManageTeam={() => setTeamModalOpen(true)}
            />
          )}
        </main>
      </div>

      {errorNotice && (
        <div
          role="alert"
          className="fixed bottom-4 right-4 z-50 px-4 py-2.5 bg-red-600 text-white text-sm rounded-md shadow-md border border-red-700 max-w-md"
        >
          {errorNotice}
        </div>
      )}

      {!errorNotice && notice && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-40 px-4 py-2.5 bg-slate-900 text-white text-sm rounded-md shadow-md border border-slate-800"
        >
          {notice}
        </div>
      )}

      <TaskModal
        isOpen={taskModalOpen}
        editingTask={editingTask}
        members={enrichedMembers}
        isAdmin={adminUser}
        currentMember={currentMember}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        onSave={handleSaveTask}
      />

      <TeamModal
        isOpen={teamModalOpen}
        members={enrichedMembers}
        isAdmin={adminUser}
        onClose={() => setTeamModalOpen(false)}
        onAddMember={async (m) => {
          try {
            await addTeamMember({ ...m, role: 'resource' });
            showNotice(`Added ${m.name} to Hoora Technologies.`);
          } catch (err) {
            showError(err, 'Unable to add team member.');
          }
        }}
        onRemoveMember={async (memberId) => {
          try {
            await removeTeamMember(memberId);
            if (selectedMemberId === memberId) setSelectedMemberId('all');
            showNotice('Resource removed from roster.');
          } catch (err) {
            showError(err, 'Unable to remove team member.');
          }
        }}
      />

      <ImprovementModal
        isOpen={Boolean(improvementTask)}
        task={improvementTask}
        onClose={() => setImprovementTask(null)}
        onSave={async (delayReason, improvementNote) => {
          if (!improvementTask) return;
          try {
            await updateTaskDoc(improvementTask.id, {
              delayReason,
              improvementNote,
            });
            showNotice('Improvement metric saved.');
          } catch (err) {
            showError(err, 'Unable to save improvement note.');
          }
        }}
      />
    </div>
  );
}
