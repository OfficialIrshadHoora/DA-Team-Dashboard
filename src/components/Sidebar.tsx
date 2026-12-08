import React from 'react';
import {
  BarChart3,
  CheckSquare,
  Info,
  LayoutList,
  LogOut,
  Plus,
  Users,
  X,
} from 'lucide-react';
import { TaskType, TeamMember, UserRole, WorkspaceView } from '../types';
import { getInitials, TASK_TYPE_META, TASK_TYPE_ORDER } from '../utils/taskHelpers';

interface SidebarProps {
  activeView: WorkspaceView;
  onSelectView: (view: WorkspaceView) => void;
  members: TeamMember[];
  selectedMemberId: string;
  onSelectMember: (id: string) => void;
  selectedType: 'all' | TaskType;
  onSelectType: (type: 'all' | TaskType) => void;
  isAdmin: boolean;
  currentMemberName: string;
  currentUserEmail: string;
  currentRole: UserRole;
  onOpenTeamModal: () => void;
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  members,
  selectedMemberId,
  onSelectMember,
  selectedType,
  onSelectType,
  isAdmin,
  currentMemberName,
  currentUserEmail,
  currentRole,
  onOpenTeamModal,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}) => {
  const navItems: Array<{ id: WorkspaceView; label: string; icon: React.ReactNode }> = [
    { id: 'tasks', label: 'All Tasks', icon: <LayoutList className="w-4 h-4 shrink-0" /> },
    { id: 'daily', label: 'By Task Type', icon: <CheckSquare className="w-4 h-4 shrink-0" /> },
    { id: 'reports', label: 'Performance Report', icon: <BarChart3 className="w-4 h-4 shrink-0" /> },
    { id: 'team', label: 'Team Roster', icon: <Users className="w-4 h-4 shrink-0" /> },
  ];

  const handleNav = (view: WorkspaceView) => {
    onSelectView(view);
    onCloseMobile();
  };

  const content = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64 select-none">
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/assets/aistudio/image_29569bfd.png"
            alt="Hoora Technologies"
            className="w-8 h-8 rounded-md object-cover shrink-0"
          />
          <span className="font-display text-base font-bold tracking-tight text-slate-900 truncate">
            Hoora · DA Team
          </span>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-5 space-y-7">
        <div>
          <p className="px-2.5 mb-2 text-xs font-medium text-slate-500">Workspace</p>
          <nav className="space-y-0.5">
            {navItems.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-yellow-400/25 text-slate-900 font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className={active ? 'text-slate-900' : 'text-slate-400'}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div>
          <div className="px-2.5 mb-2 flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Team</p>
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenTeamModal}
                className="text-xs font-semibold text-slate-700 hover:text-slate-900 inline-flex items-center gap-0.5 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            )}
          </div>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => {
                onSelectMember('all');
                if (activeView === 'team') onSelectView('tasks');
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 text-sm rounded-md transition-colors whitespace-nowrap ${
                selectedMemberId === 'all'
                  ? 'text-slate-900 font-medium bg-slate-100'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <span className="w-5 h-5 rounded bg-slate-200 text-slate-700 text-[11px] font-semibold flex items-center justify-center shrink-0">
                All
              </span>
              <span className="truncate">Everyone</span>
            </button>
            {members.map((m) => {
              const selected = selectedMemberId === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onSelectMember(selected ? 'all' : m.id);
                    if (activeView === 'team') onSelectView('tasks');
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-sm rounded-md transition-colors whitespace-nowrap ${
                    selected
                      ? 'text-slate-900 font-semibold bg-yellow-400/25'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-5 h-5 rounded text-[11px] font-semibold flex items-center justify-center shrink-0 ${
                        selected
                          ? 'bg-yellow-400 text-slate-900'
                          : 'bg-slate-100 text-slate-700 border border-slate-200'
                      }`}
                    >
                      {getInitials(m.name)}
                    </span>
                    <span className="truncate">{m.name}</span>
                  </span>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {m.role === 'admin' ? 'Admin' : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="px-2.5 mb-2 text-xs font-medium text-slate-500">Task Types</p>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => {
                onSelectType('all');
                if (activeView === 'team') onSelectView('tasks');
                onCloseMobile();
              }}
              className={`w-full text-left px-2.5 py-1.5 text-sm rounded-md transition-colors whitespace-nowrap ${
                selectedType === 'all'
                  ? 'text-slate-900 font-medium bg-slate-100'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              All Task Types
            </button>
            {TASK_TYPE_ORDER.map((type) => {
              const selected = selectedType === type;
              const meta = TASK_TYPE_META[type];
              return (
                <div key={type} className="relative group">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectType(selected ? 'all' : type);
                      if (activeView === 'team') onSelectView('tasks');
                      onCloseMobile();
                    }}
                    className={`w-full flex items-center justify-between gap-2 text-left px-2.5 py-1.5 text-sm rounded-md transition-colors whitespace-nowrap ${
                      selected
                        ? 'text-slate-900 font-semibold bg-yellow-400/25'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span>{meta.label}</span>
                    <Info className="w-3.5 h-3.5 text-slate-400 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity shrink-0" />
                  </button>
                  <div
                    role="tooltip"
                    className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 absolute left-1 right-1 top-full mt-1 z-30 bg-slate-900 text-slate-100 text-[11px] leading-snug rounded-md px-2.5 py-2 shadow-lg"
                  >
                    {meta.hint}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="p-3 border-t border-slate-200 bg-slate-50/60">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-medium text-slate-900 truncate">
              {currentMemberName}
            </div>
            <div className="text-xs text-slate-500 truncate">
              {currentRole === 'admin' ? 'Admin' : 'Resource'} · {currentUserEmail}
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="p-1.5 text-slate-400 hover:text-slate-900 rounded-md hover:bg-slate-200/70 transition-colors shrink-0"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
};
