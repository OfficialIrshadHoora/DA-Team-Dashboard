import React, { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { TeamMember } from '../types';
import { getInitials } from '../utils/taskHelpers';

interface TeamModalProps {
  isOpen: boolean;
  members: TeamMember[];
  isAdmin: boolean;
  onClose: () => void;
  onAddMember: (member: {
    name: string;
    designation: string;
    email: string;
  }) => Promise<void>;
  onRemoveMember: (memberId: string) => Promise<void>;
}

export const TeamModal: React.FC<TeamModalProps> = ({
  isOpen,
  members,
  isAdmin,
  onClose,
  onAddMember,
  onRemoveMember,
}) => {
  const [name, setName] = useState('');
  const [designation, setDesignation] = useState('Data Analyst');
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      await onAddMember({
        name: name.trim(),
        designation: designation.trim() || 'Data Analyst',
        email: email.trim(),
      });
      setName('');
      setDesignation('Data Analyst');
      setEmail('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40">
      <div className="bg-white border border-slate-200 rounded-lg w-full max-w-lg overflow-hidden shadow-lg">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Hoora Technologies · DA Team Roster
            </h3>
            <p className="text-xs text-slate-500">
              Add new Data Analyst resources so tasks and TATs can be allotted to them.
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

        <div className="p-5 space-y-5 text-sm">
          {isAdmin && (
            <form
              onSubmit={handleSubmit}
              className="space-y-3 pb-4 border-b border-slate-200"
            >
              <p className="text-xs font-medium text-slate-700">Add New Resource</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Resource name (e.g. Kunal)"
                  className="px-3 py-2 border border-slate-300 rounded-md focus:border-yellow-500 focus:outline-none"
                />
                <input
                  type="text"
                  maxLength={100}
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="Role / Designation"
                  className="px-3 py-2 border border-slate-300 rounded-md focus:border-yellow-500 focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="email"
                  maxLength={200}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email (optional, e.g. kunal@hoora.me)"
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-md focus:border-yellow-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 font-semibold text-slate-900 bg-yellow-400 hover:bg-yellow-300 rounded-md transition-colors whitespace-nowrap disabled:opacity-60"
                >
                  {submitting ? 'Adding...' : 'Add Resource'}
                </button>
              </div>
            </form>
          )}

          <div>
            <p className="text-xs font-medium text-slate-600 mb-2">
              Team Members ({members.length})
            </p>
            <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-md">
              {members.map((m) => {
                const confirming = confirmRemoveId === m.id;
                const removing = removingId === m.id;
                return (
                  <div
                    key={m.id}
                    className="px-3 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded bg-yellow-100 border border-yellow-300/70 text-slate-900 text-xs font-semibold flex items-center justify-center shrink-0">
                        {getInitials(m.name)}
                      </span>
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 truncate">
                          {m.name}{' '}
                          <span className="text-xs font-normal text-slate-500">
                            · {m.role === 'admin' ? 'Admin' : 'Resource'}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {m.designation}
                          {m.email ? ` · ${m.email}` : ''}
                        </div>
                      </div>
                    </div>
                    {isAdmin && m.role !== 'admin' && (
                      confirming ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={removing}
                            onClick={async () => {
                              setRemovingId(m.id);
                              try {
                                await onRemoveMember(m.id);
                                setConfirmRemoveId(null);
                              } finally {
                                setRemovingId(null);
                              }
                            }}
                            className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded transition-colors disabled:opacity-60"
                          >
                            {removing ? 'Removing...' : 'Remove'}
                          </button>
                          <button
                            type="button"
                            disabled={removing}
                            onClick={() => setConfirmRemoveId(null)}
                            className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 rounded hover:bg-slate-100"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(m.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 transition-colors shrink-0"
                          aria-label={`Remove ${m.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 rounded-md hover:bg-slate-200 transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
