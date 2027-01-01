interface Chip {
  label: string;
  value: number;
}

export function QuickAmountChips({ chips, current, onPick }: { chips: Chip[]; current: number; onPick: (v: number) => void }) {
  return (
    <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      {chips.map((c) => {
        const active = c.value === current;
        return (
          <button
            key={c.value}
            type="button"
            onClick={() => onPick(c.value)}
            aria-pressed={active}
            className={`num shrink-0 whitespace-nowrap rounded-full border px-3.5 py-2 text-sm font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 sm:flex-1 sm:px-4 ${
              active
                ? 'border-blue-600 bg-blue-600 text-white shadow-md shadow-blue-600/20 dark:border-blue-500 dark:bg-blue-500'
                : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-600 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-300 dark:hover:border-blue-500/60 dark:hover:text-blue-400'
            }`}
          >
            {c.label}
          </button>
        );
      })}
    </div>
  );
}
