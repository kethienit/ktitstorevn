import { Check, ChevronDown, MonitorSmartphone, Moon, Sparkles, Sun } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import {
  isThemeEnabled,
  type DefaultThemeSetting,
  type ThemeMode,
  type ThemePolicyConfig,
} from '../../../hooks/useTheme';

interface DefaultThemeOption {
  value: DefaultThemeSetting;
  label: string;
  desc: string;
  icon?: typeof Sun;
  emoji?: string;
  badge?: string;
}

interface DefaultThemeGroup {
  id: string;
  heading: string;
  items: DefaultThemeOption[];
}

const GROUPS: DefaultThemeGroup[] = [
  {
    id: 'auto',
    heading: 'Tự động theo máy khách',
    items: [
      {
        value: 'system',
        label: 'Theo máy (Sáng / Tối)',
        desc: 'Tự động chọn Sáng hoặc Tối theo thiết bị',
        icon: MonitorSmartphone,
        badge: 'Auto',
      },
      {
        value: 'tet-auto',
        label: 'Tự động Sáng / Tối Tết 2027',
        desc: 'Máy sáng → Tết Sáng · Máy tối → Tết Tối',
        emoji: '🧧',
        badge: 'Auto',
      },
      {
        value: 'noel-auto',
        label: 'Tự động Sáng / Tối Giáng Sinh 2026',
        desc: 'Máy sáng → Noel Sáng · Máy tối → Noel Tối',
        emoji: '🎄',
        badge: 'Auto',
      },
    ],
  },
  {
    id: 'basic',
    heading: 'Cố định — Cơ bản',
    items: [
      { value: 'light', label: 'Sáng', desc: 'Tối giản, sạch rõ', icon: Sun },
      { value: 'dark', label: 'Tối', desc: 'Dịu mắt ban đêm', icon: Moon },
      { value: 'cyber', label: 'Cyber', desc: 'Kính mờ công nghệ', icon: Sparkles },
    ],
  },
  {
    id: 'festive',
    heading: 'Cố định — Lễ hội',
    items: [
      { value: 'tet-light', label: 'Tết Sáng', desc: 'Giấy dó ấm · Hoa đào', emoji: '🧧', badge: 'Tết' },
      { value: 'tet-dark', label: 'Tết Tối', desc: 'Sơn mài đỏ · Hoa mai', emoji: '🧧', badge: 'Tết' },
      { value: 'noel-light', label: 'Giáng Sinh Sáng', desc: 'Tuyết trắng · Noel 2026', emoji: '🎄', badge: 'Noel' },
      { value: 'noel-dark', label: 'Giáng Sinh Tối', desc: 'Đêm đông · Noel 2026', emoji: '🎄', badge: 'Noel' },
    ],
  },
];

const ALL_ITEMS = GROUPS.flatMap((g) => g.items);

function isSettingHidden(setting: DefaultThemeSetting, policy: ThemePolicyConfig): boolean {
  if (setting === 'system') return false;
  if (setting === 'tet-auto') return !policy.enableTet2027;
  if (setting === 'noel-auto') return !policy.enableNoel2026;
  return !isThemeEnabled(setting, policy);
}

interface Props {
  value: DefaultThemeSetting;
  onChange: (next: DefaultThemeSetting) => void;
  theme: ThemeMode;
  policy: ThemePolicyConfig;
  isDirty: boolean;
  dirtyClassName: string;
}

export function DefaultThemePicker({
  value,
  onChange,
  theme,
  policy,
  isDirty,
  dirtyClassName,
}: Props) {
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [hlStyle, setHlStyle] = useState<{ y: number; h: number; instant: boolean }>({
    y: 6,
    h: 44,
    instant: true,
  });

  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const hadHlRef = useRef(false);

  const closeMenu = useCallback((returnFocus = false) => {
    setOpen(false);
    setActiveIdx(-1);
    hadHlRef.current = false;
    if (returnFocus) {
      triggerRef.current?.focus({ preventScroll: true });
    }
  }, []);

  const markItem = useCallback((idx: number, focus = false) => {
    setActiveIdx(idx);
    if (idx < 0) {
      hadHlRef.current = false;
      return;
    }
    const list = listRef.current;
    const item = itemRefs.current[idx];
    if (list && item) {
      let y = 0;
      let node: HTMLElement | null = item;
      while (node && node !== list) {
        y += node.offsetTop;
        node = node.offsetParent as HTMLElement | null;
      }
      const isFirst = !hadHlRef.current;
      hadHlRef.current = true;
      setHlStyle({
        y,
        h: item.offsetHeight,
        instant: isFirst,
      });
    }
    if (focus) {
      item?.focus({ preventScroll: true });
      item?.scrollIntoView({ block: 'nearest' });
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        closeMenu(false);
      }
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMenu(true);
      }
    };
    document.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, closeMenu]);

  const handleTriggerKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      const selectedPos = ALL_ITEMS.findIndex((i) => i.value === value);
      const target =
        selectedPos >= 0 ? selectedPos : e.key === 'ArrowDown' ? 0 : ALL_ITEMS.length - 1;
      window.requestAnimationFrame(() => markItem(target, true));
    } else if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation();
      closeMenu(true);
    }
  };

  const handlePanelKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closeMenu(true);
      return;
    }
    const cur = activeIdx >= 0 ? activeIdx : 0;
    let next: number | null = null;
    if (e.key === 'ArrowDown') next = (cur + 1) % ALL_ITEMS.length;
    else if (e.key === 'ArrowUp') next = (cur - 1 + ALL_ITEMS.length) % ALL_ITEMS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = ALL_ITEMS.length - 1;

    if (next !== null) {
      e.preventDefault();
      markItem(next, true);
    }
  };

  const selectedOpt = ALL_ITEMS.find((o) => o.value === value) ?? ALL_ITEMS[0];
  const SelectedIcon = selectedOpt.icon;

  const triggerBaseCls =
    theme === 'tet-light'
      ? 'border-[#EAD8C5] bg-[#FAF3EA] text-[#1F1414] hover:border-[#C81E2B]/50'
      : theme === 'tet-dark'
        ? 'border-[#D4AF37]/30 bg-[#2A1217] text-[#FAF5F0] hover:border-[#F5C451]/60'
        : theme === 'noel-light'
          ? 'border-[#E2D6C8] bg-[#F6F1EA] text-[#1C1917] hover:border-[#166534]/50'
          : theme === 'noel-dark'
            ? 'border-[#A7C4B8]/35 bg-[#162C25] text-[#F8FAFC] hover:border-[#A7C4B8]/65'
            : theme === 'cyber'
              ? 'border-white/10 bg-white/[0.04] text-zinc-100 hover:border-sky-400/50'
              : 'border-slate-200 bg-white text-slate-900 hover:border-blue-400 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:hover:border-cyan-400/50';

  const popoverCls =
    theme === 'tet-light'
      ? 'border-[#EAD8C3] bg-[#FFFDF9] shadow-xl shadow-[#7C3E20]/12'
      : theme === 'tet-dark'
        ? 'border-[#D4AF37]/35 bg-[#1E0B0F] shadow-2xl shadow-black/80'
        : theme === 'noel-light'
          ? 'border-[#E8DFD3] bg-[#FFFDFA] shadow-xl shadow-[#57401E]/12'
          : theme === 'noel-dark'
            ? 'border-[#A7C4B8]/35 bg-[#10201A] shadow-2xl shadow-black/75'
            : 'cyber-panel border-slate-200 bg-white shadow-xl shadow-slate-900/12 dark:border-white/15 dark:bg-zinc-900 dark:shadow-black/60';

  const highlightBgCls =
    theme === 'tet-light'
      ? 'bg-[#F3E4D2] ring-1 ring-[#E4CCA8]/70'
      : theme === 'tet-dark'
        ? 'bg-[#D4AF37]/[0.16] ring-1 ring-[#D4AF37]/30'
        : theme === 'noel-light'
          ? 'bg-[#EFE7DC] ring-1 ring-[#E2D6C8]'
          : theme === 'noel-dark'
            ? 'bg-[#A7C4B8]/[0.12] ring-1 ring-[#A7C4B8]/25'
            : theme === 'cyber'
              ? 'bg-sky-400/[0.15] ring-1 ring-sky-400/25'
              : 'bg-slate-200/75 dark:bg-white/[0.09]';

  const getIconBoxCls = (val: DefaultThemeSetting) => {
    if (val === 'cyber') return 'bg-sky-500/15 text-sky-400';
    if (val === 'dark') return 'bg-indigo-500/15 text-indigo-400';
    if (val === 'system') return 'bg-blue-500/15 text-blue-500 dark:text-sky-400';
    if (val === 'tet-light') return 'bg-[#FDECEB] text-[#C81E2B] dark:bg-[#C81E2B]/20';
    if (val === 'tet-dark' || val === 'tet-auto')
      return 'bg-[#36161B] text-[#F5C451] border border-[#D4AF37]/35';
    if (val === 'noel-light' || val === 'noel-auto')
      return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300';
    if (val === 'noel-dark')
      return 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/35';
    return 'bg-amber-500/15 text-amber-500';
  };

  const getActiveRowCls = (val: DefaultThemeSetting) => {
    if (val === 'cyber') return 'bg-sky-500/15 text-sky-300';
    if (val === 'tet-light')
      return 'bg-[#C81E2B]/10 text-[#B81D27] dark:bg-[#C81E2B]/20 dark:text-[#FCA5A5]';
    if (val === 'tet-dark' || val === 'tet-auto')
      return 'bg-[#D4AF37]/15 text-[#A16207] dark:text-[#F5C451]';
    if (val === 'noel-light' || val === 'noel-dark' || val === 'noel-auto')
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
    return 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400';
  };

  let runningIndex = 0;

  return (
    <div
      ref={wrapRef}
      className={`ktit-tm-root relative${open ? ' is-open' : ''}`}
      onBlur={(e) => {
        if (open && e.relatedTarget && !wrapRef.current?.contains(e.relatedTarget as Node)) {
          closeMenu(false);
        }
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          if (open) closeMenu(false);
          else setOpen(true);
        }}
        onKeyDown={handleTriggerKeyDown}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`ktit-tm-trigger flex h-11 w-full items-center justify-between gap-2.5 rounded-xl border px-3 text-left text-xs font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
          isDirty ? dirtyClassName : triggerBaseCls
        }`}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span
            className={`tet-preserve grid h-7 w-7 shrink-0 place-items-center rounded-lg ${getIconBoxCls(selectedOpt.value)}`}
          >
            {selectedOpt.emoji ? (
              <span className="text-sm leading-none" aria-hidden="true">
                {selectedOpt.emoji}
              </span>
            ) : SelectedIcon ? (
              <SelectedIcon className="h-4 w-4" />
            ) : null}
          </span>
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="truncate">{selectedOpt.label}</span>
              {isSettingHidden(selectedOpt.value, policy) && (
                <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-700 dark:text-amber-300">
                  Đang tắt ẩn
                </span>
              )}
            </span>
          </span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 opacity-70 transition-transform duration-500 ease-[cubic-bezier(0.3,1.6,0.5,1)] ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      <div
        role="listbox"
        aria-label="Chọn Theme mặc định khi truy cập web"
        aria-hidden={!open}
        onKeyDown={handlePanelKeyDown}
        style={{ transformOrigin: '50% -8px' }}
        className={`ktit-tm-panel absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-2xl border ${popoverCls}${
          activeIdx >= 0 ? ' is-hl' : ''
        }`}
      >
        <div
          ref={listRef}
          onPointerLeave={() => markItem(-1)}
          className="relative max-h-[min(420px,62dvh)] overflow-y-auto p-1.5"
        >
          {/* Thanh highlight trượt lò xo */}
          <span
            aria-hidden="true"
            className={`ktit-tm-hl${hlStyle.instant ? ' is-instant' : ''} ${highlightBgCls}`}
            style={
              {
                '--hy': `${hlStyle.y}px`,
                '--hh': `${hlStyle.h}px`,
              } as CSSProperties
            }
          />

          {GROUPS.map((group, groupIdx) => (
            <div
              key={group.id}
              className={
                groupIdx > 0
                  ? `relative z-[1] mt-1.5 border-t pt-1.5 ${
                      theme === 'tet-light'
                        ? 'border-[#EFE0D0]'
                        : theme === 'tet-dark'
                          ? 'border-[#D4AF37]/20'
                          : theme === 'noel-light'
                            ? 'border-[#E8DFD3]'
                            : theme === 'noel-dark'
                              ? 'border-[#A7C4B8]/20'
                              : 'border-slate-100 dark:border-white/10'
                    }`
                  : 'relative z-[1]'
              }
            >
              <div
                className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                  theme === 'tet-light'
                    ? 'text-[#9A7B69]'
                    : theme === 'tet-dark'
                      ? 'text-[#B5A0A4]'
                      : theme === 'noel-light'
                        ? 'text-[#8A817A]'
                        : theme === 'noel-dark'
                          ? 'text-[#8CA69C]'
                          : 'text-slate-400'
                }`}
              >
                {group.heading}
              </div>

              <div className="space-y-0.5">
                {group.items.map((opt) => {
                  const idx = runningIndex++;
                  const Icon = opt.icon;
                  const active = opt.value === value;
                  const isOn = activeIdx === idx;
                  const hidden = isSettingHidden(opt.value, policy);

                  return (
                    <button
                      key={opt.value}
                      ref={(el) => {
                        itemRefs.current[idx] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={active}
                      tabIndex={open ? 0 : -1}
                      style={{ '--i': Math.min(idx, 7) } as CSSProperties}
                      onPointerEnter={() => markItem(idx)}
                      onFocus={() => markItem(idx)}
                      onClick={() => {
                        onChange(opt.value);
                        closeMenu(true);
                      }}
                      className={`ktit-tm-item flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left${
                        isOn ? ' is-on' : ''
                      } ${
                        active
                          ? getActiveRowCls(opt.value)
                          : theme === 'tet-light'
                            ? 'text-[#2B1D1A]'
                            : theme === 'tet-dark'
                              ? 'text-[#EFE4E6]'
                              : theme === 'noel-light'
                                ? 'text-[#292524]'
                                : theme === 'noel-dark'
                                  ? 'text-[#E2ECE8]'
                                  : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <span
                          className={`ktit-tm-ic tet-preserve grid h-7 w-7 shrink-0 place-items-center rounded-lg ${getIconBoxCls(opt.value)}`}
                        >
                          {opt.emoji ? (
                            <span className="text-sm leading-none" aria-hidden="true">
                              {opt.emoji}
                            </span>
                          ) : Icon ? (
                            <Icon className="h-4 w-4" />
                          ) : null}
                        </span>
                        <span className="min-w-0">
                          <span className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
                            <span className="truncate">{opt.label}</span>
                            {opt.badge && (
                              <span
                                className={`rounded-full px-1.5 py-0.5 text-[9px] font-extrabold leading-none ${
                                  opt.value === 'tet-dark' || opt.value === 'tet-auto'
                                    ? 'bg-[#D4AF37]/20 text-[#A16207] dark:text-[#F5C451]'
                                    : opt.value === 'noel-light' ||
                                        opt.value === 'noel-dark' ||
                                        opt.value === 'noel-auto'
                                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                      : opt.value === 'tet-light'
                                        ? 'bg-[#C81E2B]/15 text-[#C81E2B] dark:text-[#FCA5A5]'
                                        : 'bg-blue-500/15 text-blue-600 dark:text-sky-300'
                                }`}
                              >
                                {opt.badge}
                              </span>
                            )}
                            {hidden && (
                              <span className="rounded-full bg-slate-200/80 px-1.5 py-0.5 text-[9px] font-bold leading-none text-slate-600 dark:bg-white/10 dark:text-zinc-300">
                                Đang ẩn ở web
                              </span>
                            )}
                          </span>
                          <span
                            className={`block truncate text-[11px] ${
                              theme === 'tet-light'
                                ? 'text-[#846A5E]'
                                : theme === 'tet-dark'
                                  ? 'text-[#A68E93]'
                                  : theme === 'noel-light'
                                    ? 'text-[#78716C]'
                                    : theme === 'noel-dark'
                                      ? 'text-[#8CA69C]'
                                      : 'text-slate-400'
                            }`}
                          >
                            {opt.desc}
                          </span>
                        </span>
                      </span>
                      {active && <Check className="h-4 w-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
