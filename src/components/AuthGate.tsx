import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { ArrowRight, LogIn, UserPlus } from 'lucide-react';
import { TeamMember } from '../types';
import { getInitials } from '../utils/taskHelpers';

interface AuthGateProps {
  user: User | null;
  loading: boolean;
  needsOnboarding: boolean;
  availableMembers: TeamMember[];
  authError: string | null;
  onSignIn: () => void;
  onClaimMember: (member: TeamMember) => Promise<void>;
  onJoinAsNew: (name: string, designation: string) => Promise<void>;
  onSignOut: () => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  user,
  loading,
  needsOnboarding,
  availableMembers,
  authError,
  onSignIn,
  onClaimMember,
  onJoinAsNew,
  onSignOut,
}) => {
  const [newName, setNewName] = useState(user?.displayName || '');
  const [newDesignation, setNewDesignation] = useState('Data Analyst');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (user?.displayName && !newName) {
      setNewName(user.displayName);
    }
  }, [user?.displayName, newName]);

  const unlinkedResources = availableMembers.filter(
    (m) => m.role === 'resource' && !m.linkedUid
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <img
            src="/assets/aistudio/image_29569bfd.png"
            alt="Hoora Technologies"
            className="w-12 h-12 rounded-xl object-cover"
          />
          <p className="text-sm text-slate-500">Loading Hoora Technologies workspace...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-6">
        <div className="w-full max-w-md border border-slate-200 rounded-xl p-8 bg-white">
          <div className="flex items-center gap-3.5 mb-6">
            <img
              src="/assets/aistudio/image_29569bfd.png"
              alt="Hoora Technologies logo"
              className="w-11 h-11 rounded-lg object-cover shrink-0"
            />
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900">
                Hoora Technologies
              </h1>
              <p className="text-xs text-slate-500">DA Team · Task &amp; TAT Tracker</p>
            </div>
          </div>

          <h2 className="font-display text-lg font-semibold text-slate-900">
            Sign in to the Data Analyst workspace
          </h2>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
            Track Ad-hoc Tasks, Recurring Tasks, and Projects, manage turnaround
            times (TAT), and review individual analyst performance.
          </p>

          {authError && (
            <div className="mt-4 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-700">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={onSignIn}
            className="mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-900 bg-yellow-400 hover:bg-yellow-300 rounded-md transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign in with Google</span>
          </button>

          <div className="mt-6 pt-5 border-t border-slate-100 text-xs text-slate-500 space-y-1">
            <div>
              <span className="font-medium text-slate-700">Admin:</span> md.irshad@hoora.me
              (allots tasks, sets TAT, manages team)
            </div>
            <div>
              <span className="font-medium text-slate-700">Resources:</span> Add direct or
              self-initiated tasks, update statuses, and view team progress.
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (needsOnboarding) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-6">
        <div className="w-full max-w-lg border border-slate-200 rounded-xl p-7 bg-white">
          <div className="flex items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-3">
              <img
                src="/assets/aistudio/image_29569bfd.png"
                alt="Hoora Technologies logo"
                className="w-9 h-9 rounded-lg object-cover shrink-0"
              />
              <div>
                <h1 className="font-display text-base font-bold text-slate-900">
                  Welcome to Hoora Technologies
                </h1>
                <p className="text-xs text-slate-500">Signed in as {user.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="text-xs font-medium text-slate-500 hover:text-slate-900"
            >
              Sign out
            </button>
          </div>

          {localError && (
            <div className="mb-4 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-700">
              {localError}
            </div>
          )}

          {unlinkedResources.length > 0 && (
            <div className="mb-6">
              <h2 className="text-sm font-semibold text-slate-900 mb-2">
                Select your existing team profile
              </h2>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                {unlinkedResources.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    disabled={submitting}
                    onClick={async () => {
                      setLocalError(null);
                      setSubmitting(true);
                      try {
                        await onClaimMember(m);
                      } catch (err) {
                        setLocalError(
                          err instanceof Error ? err.message : 'Unable to link profile.'
                        );
                      } finally {
                        setSubmitting(false);
                      }
                    }}
                    className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-yellow-50/70 transition-colors text-left"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-8 h-8 rounded bg-yellow-100 text-slate-900 text-xs font-semibold flex items-center justify-center">
                        {getInitials(m.name)}
                      </span>
                      <div>
                        <div className="text-sm font-medium text-slate-900">
                          {m.name}
                        </div>
                        <div className="text-xs text-slate-500">{m.designation}</div>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900">
                      <span>Continue</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newName.trim()) return;
              setLocalError(null);
              setSubmitting(true);
              try {
                await onJoinAsNew(newName, newDesignation);
              } catch (err) {
                setLocalError(
                  err instanceof Error ? err.message : 'Unable to join workspace.'
                );
              } finally {
                setSubmitting(false);
              }
            }}
            className="space-y-3 pt-4 border-t border-slate-200"
          >
            <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <UserPlus className="w-4 h-4 text-slate-700" />
              <span>Or join as a new Resource</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                maxLength={100}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Your name"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md focus:border-yellow-500 focus:outline-none"
              />
              <input
                type="text"
                maxLength={100}
                value={newDesignation}
                onChange={(e) => setNewDesignation(e.target.value)}
                placeholder="Role / Team (e.g. Data Analyst)"
                className="px-3 py-2 text-sm border border-slate-300 rounded-md focus:border-yellow-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-semibold text-slate-900 bg-yellow-400 hover:bg-yellow-300 rounded-md transition-colors disabled:opacity-60"
            >
              {submitting ? 'Joining...' : 'Join Hoora Workspace'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return null;
};
