import React from 'react';

export type SummaryFilterKey = 'all' | 'allotted' | 'active' | 'completed' | 'overdue';

interface SummaryStripProps {
  counts: {
    allotted: number;
    active: number;
    completed: number;
    overdue: number;
  };
  activeFilter: SummaryFilterKey;
  onSelectFilter: (filter: SummaryFilterKey) => void;
}

export const SummaryStrip: React.FC<SummaryStripProps> = ({
  counts,
  activeFilter,
  onSelectFilter,
}) => {
  const items: Array<{
    key: SummaryFilterKey;
    label: string;
    value: number;
    hint: string;
    accent: string;
  }> = [
    {
      key: 'allotted',
      label: 'Allotted',
      value: counts.allotted,
      hint: 'Ready to start',
      accent: 'text-slate-800',
    },
    {
      key: 'active',
      label: 'In Progress / Pending',
      value: counts.active,
      hint: 'Within TAT',
      accent: 'text-amber-700',
    },
    {
      key: 'completed',
      label: 'Completed',
      value: counts.completed,
      hint: 'Finished',
      accent: 'text-emerald-700',
    },
    {
      key: 'overdue',
      label: 'TAT Breached',
      value: counts.overdue,
      hint: 'Needs improvement note',
      accent: 'text-red-600',
    },
  ];

  return (
    <div className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 overflow-hidden">
      {items.map((item) => {
        const isActive = activeFilter === item.key;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onSelectFilter(isActive ? 'all' : item.key)}
            className={`text-left px-5 py-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-yellow-500 ${
              isActive ? 'bg-yellow-50' : 'hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap">
                {item.label}
              </span>
              <span className="text-xs text-slate-400 whitespace-nowrap">{item.hint}</span>
            </div>
            <div
              className={`mt-1.5 font-display text-2xl font-bold tabular-nums ${item.accent}`}
            >
              {item.value}
            </div>
          </button>
        );
      })}
    </div>
  );
};
