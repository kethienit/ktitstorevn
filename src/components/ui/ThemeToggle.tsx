import { Check, Moon, Sparkles, Sun } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ThemeMode } from '../../hooks/useTheme';

interface Props {
  theme: ThemeMode;
  onSelectTheme: (mode: ThemeMode) => void;
}

const THEME_OPTIONS: Array<{
  id: ThemeMode;
  label: string;
  desc: string;
  icon: typeof Sun;
  badge?: string;
}> = [
  {
    id: 'light',
    label: 'Sáng',
    desc: 'Tối giản, sạch rõ',
    icon: Sun,
  },
  {
    id: 'dark',
    label: 'Tối',
    desc: 'Dịu mắt ban đêm',
    icon: Moon,
  },
  {
    id: 'cyber',
    label: 'Cyber',
    desc: 'Kính mờ công nghệ',
    icon: Sparkles,
    badge: 'Mới',
  },
];

export function ThemeToggle({ theme, onSelectTheme }: Props) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const current = THEME_OPTIONS.find((o) => o.id === theme) ?? THEME_OPTIONS[0];
  const CurrentIcon = current.icon;

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Chọn chế độ giao diện (hiện tại: ${current.label})`}
        title={`Giao diện: ${current.label}`}
        className={`flex h-10 shrink-0 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
          theme === 'cyber'
            ? 'border-cyan-500/35 bg-white/5 text-cyan-300 hover:border-cyan-400/60 hover:bg-white/10'
            : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-600 dark:border-gray-800 dark:bg-gray-900 dark:text-slate-200 dark:hover:border-gray-700 dark:hover:text-amber-400'
        }`}
      >
        <CurrentIcon
          className={`h-4 w-4 ${
            theme === 'cyber'
              ? 'text-cyan-400'
              : theme === 'dark'
                ? 'text-amber-400'
                : 'text-slate-600'
          }`}
        />
        <span className="hidden sm:inline">{current.label}</span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Danh sách chế độ giao diện"
          className="cyber-panel absolute right-0 top-full z-50 mt-2 w-52 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/10 dark:border-gray-800 dark:bg-gray-900 dark:shadow-black/50"
        >
          <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Chế độ giao diện
          </div>
          {THEME_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  onSelectTheme(opt.id);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors ${
                  active
                    ? opt.id === 'cyber'
                      ? 'bg-cyan-500/15 text-cyan-300'
                      : 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/5'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg ${
                      opt.id === 'cyber'
                        ? 'bg-cyan-500/15 text-cyan-400'
                        : opt.id === 'dark'
                          ? 'bg-indigo-500/15 text-indigo-400'
                          : 'bg-amber-500/15 text-amber-500'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="flex items-center gap-1.5 text-xs font-bold">
                      {opt.label}
                      {opt.badge && (
                        <span className="rounded-full bg-cyan-500/20 px-1.5 py-0.5 text-[9px] font-bold text-cyan-500 dark:text-cyan-300">
                          {opt.badge}
                        </span>
                      )}
                    </span>
                    <span className="block text-[11px] text-slate-400">{opt.desc}</span>
                  </span>
                </span>
                {active && <Check className="h-4 w-4 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
