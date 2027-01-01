import { Check, Flower2, Moon, Snowflake, Sparkles, Sun } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import { useRemoteConfig } from '../../hooks/useRemoteConfig';
import {
  getEnabledThemes,
  isFestiveTheme,
  isThemeEnabled,
  useTheme,
  type ThemeMode,
} from '../../hooks/useTheme';

interface Props {
  theme: ThemeMode;
  onSelectTheme: (mode: ThemeMode) => void;
  /** Khi bật trong /admin-panel: luôn hiện đủ tất cả theme (kèm nhãn "Đang ẩn ở web") để tiện test */
  isAdminMode?: boolean;
}

interface ThemeOptionItem {
  id: ThemeMode;
  label: string;
  desc: string;
  icon?: typeof Sun;
  emoji?: string;
  badge?: string;
}

interface ThemeGroup {
  id: string;
  heading: string;
  items: ThemeOptionItem[];
}

/**
 * Cấu trúc nhóm Theme mở rộng dễ dàng:
 * Cơ bản (Sáng / Tối / Cyber) + Lễ hội (Tết 2027 / Giáng Sinh 2026).
 */
const THEME_GROUPS: ThemeGroup[] = [
  {
    id: 'basic',
    heading: 'Cơ bản',
    items: [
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
      },
    ],
  },
  {
    id: 'festive',
    heading: 'Lễ hội',
    items: [
      {
        id: 'tet-light',
        label: 'Tết Sáng',
        desc: 'Giấy dó ấm · Hoa đào',
        emoji: '🧧',
        badge: 'Tết',
      },
      {
        id: 'tet-dark',
        label: 'Tết Tối',
        desc: 'Sơn mài đỏ · Hoa mai',
        emoji: '🧧',
        badge: 'Tết',
      },
      {
        id: 'noel-light',
        label: 'Giáng Sinh Sáng',
        desc: 'Tuyết trắng · Noel 2026',
        emoji: '🎄',
        badge: 'Noel',
      },
      {
        id: 'noel-dark',
        label: 'Giáng Sinh Tối',
        desc: 'Đêm đông · Noel 2026',
        emoji: '🎄',
        badge: 'Noel',
      },
    ],
  },
];

const ALL_OPTIONS = THEME_GROUPS.flatMap((g) => g.items);

export function ThemeToggle({ theme, onSelectTheme, isAdminMode = false }: Props) {
  const { festiveEffects, setFestiveEffects } = useTheme();
  const { siteConfig } = useRemoteConfig();
  const policy = siteConfig.themes;

  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [panelOffsetX, setPanelOffsetX] = useState(0);
  const [hlStyle, setHlStyle] = useState<{ y: number; h: number; instant: boolean }>({
    y: 6,
    h: 44,
    instant: true,
  });

  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const hadHlRef = useRef(false);

  const visibleGroups = useMemo(() => {
    if (isAdminMode) return THEME_GROUPS;
    const enabledSet = new Set(getEnabledThemes(policy));
    return THEME_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => enabledSet.has(item.id)),
    })).filter((group) => group.items.length > 0);
  }, [isAdminMode, policy]);

  const showFestiveEffectsToggle = useMemo(() => {
    if (isAdminMode) return true;
    return visibleGroups.some((g) => g.items.some((item) => isFestiveTheme(item.id)));
  }, [isAdminMode, visibleGroups]);

  const totalItems = useMemo(
    () =>
      visibleGroups.reduce((sum, g) => sum + g.items.length, 0) +
      (showFestiveEffectsToggle ? 1 : 0),
    [showFestiveEffectsToggle, visibleGroups],
  );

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
    const panel = panelRef.current;
    const item = itemRefs.current[idx];
    if (panel && item) {
      let y = 0;
      let node: HTMLElement | null = item;
      while (node && node !== panel) {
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
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && totalItems > 0) {
      e.preventDefault();
      setOpen(true);
      const target = e.key === 'ArrowDown' ? 0 : totalItems - 1;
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
    if (totalItems <= 0) return;
    const cur = activeIdx >= 0 ? activeIdx : 0;
    let next: number | null = null;
    if (e.key === 'ArrowDown') next = (cur + 1) % totalItems;
    else if (e.key === 'ArrowUp') next = (cur - 1 + totalItems) % totalItems;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = totalItems - 1;

    if (next !== null) {
      e.preventDefault();
      markItem(next, true);
    }
  };

  useEffect(() => {
    if (!open) {
      setPanelOffsetX(0);
      return;
    }
    const clampPanel = () => {
      const wrap = wrapRef.current;
      const panel = panelRef.current;
      if (!wrap || !panel) return;
      const vw = window.innerWidth;
      const pad = 12;
      const wrapRect = wrap.getBoundingClientRect();
      const panelWidth = Math.min(panel.offsetWidth || (isAdminMode ? 288 : 256), vw - pad * 2);
      // Mặc định panel neo right-0 so với wrap -> left tự nhiên = wrapRect.right - panelWidth
      const naturalLeft = wrapRect.right - panelWidth;
      let shift = 0;
      if (naturalLeft < pad) {
        shift = pad - naturalLeft;
      } else if (naturalLeft + panelWidth > vw - pad) {
        shift = vw - pad - (naturalLeft + panelWidth);
      }
      setPanelOffsetX(Math.round(shift));
    };
    clampPanel();
    window.addEventListener('resize', clampPanel);
    return () => window.removeEventListener('resize', clampPanel);
  }, [open, isAdminMode]);

  const current = ALL_OPTIONS.find((o) => o.id === theme) ?? ALL_OPTIONS[0];
  const CurrentIcon = current.icon;
  const isNoelTheme = theme === 'noel-light' || theme === 'noel-dark';

  const triggerClass =
    theme === 'cyber'
      ? 'border-sky-400/35 bg-white/5 text-sky-300 hover:border-sky-400/60 hover:bg-white/10'
      : theme === 'tet-light'
        ? 'border-[#E6CEB2] bg-[#FAF0E1] text-[#B81D27] shadow-sm hover:border-[#C81E2B]/50 hover:bg-[#F5E6D0]'
        : theme === 'tet-dark'
          ? 'border-[#D4AF37]/50 bg-[#271015] text-[#F5C451] shadow-[0_0_14px_-4px_rgba(212,175,55,0.32)] hover:border-[#F5C451]/75 hover:bg-[#32151B]'
          : theme === 'noel-light'
            ? 'border-[#E2D6C8] bg-[#F6F1EA] text-[#B91C1C] shadow-sm hover:border-[#B91C1C]/45 hover:bg-[#EFE7DC]'
            : theme === 'noel-dark'
              ? 'border-[#A7C4B8]/45 bg-[#12241E] text-[#ECFDF5] hover:border-[#A7C4B8]/75 hover:bg-[#162C25]'
              : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-600 dark:border-gray-800 dark:bg-gray-900 dark:text-slate-200 dark:hover:border-gray-700 dark:hover:text-amber-400';

  const popoverClass =
    theme === 'tet-light'
      ? 'border-[#EAD8C3] bg-[#FFFDF9] shadow-xl shadow-[#7C3E20]/10'
      : theme === 'tet-dark'
        ? 'border-[#D4AF37]/35 bg-[#1E0B0F] shadow-2xl shadow-black/75'
        : theme === 'noel-light'
          ? 'border-[#E8DFD3] bg-[#FFFDFA] shadow-xl shadow-[#57401E]/10'
          : theme === 'noel-dark'
            ? 'border-[#A7C4B8]/30 bg-[#10201A] shadow-2xl shadow-black/70'
            : 'cyber-panel border-slate-200 bg-white shadow-xl shadow-slate-900/10 dark:border-gray-800 dark:bg-gray-900 dark:shadow-black/50';

  const highlightBgClass =
    theme === 'tet-light'
      ? 'bg-[#F3E4D2] ring-1 ring-[#E4CCA8]/70'
      : theme === 'tet-dark'
        ? 'bg-[#D4AF37]/[0.16] ring-1 ring-[#D4AF37]/30'
        : theme === 'cyber'
          ? 'bg-sky-400/[0.15] ring-1 ring-sky-400/25'
          : theme === 'noel-light'
            ? 'bg-[#EFE7DC] ring-1 ring-[#E2D6C8]'
            : theme === 'noel-dark'
              ? 'bg-[#A7C4B8]/[0.12] ring-1 ring-[#A7C4B8]/25'
              : 'bg-slate-200/75 dark:bg-white/[0.09]';

  const getOptionActiveClass = (optId: ThemeMode) => {
    if (optId === 'cyber') return 'bg-sky-500/15 text-sky-300';
    if (optId === 'tet-light')
      return 'bg-[#C81E2B]/10 text-[#B81D27] dark:bg-[#C81E2B]/20 dark:text-[#FCA5A5]';
    if (optId === 'tet-dark') return 'bg-[#D4AF37]/15 text-[#A16207] dark:text-[#F5C451]';
    if (optId === 'noel-light' || optId === 'noel-dark')
      return 'bg-[#166534]/10 text-[#166534] dark:bg-[#A7C4B8]/15 dark:text-[#ECFDF5]';
    return 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400';
  };

  const getOptionIconBoxClass = (optId: ThemeMode) => {
    if (optId === 'cyber') return 'bg-sky-500/15 text-sky-400';
    if (optId === 'dark') return 'bg-indigo-500/15 text-indigo-400';
    if (optId === 'tet-light') return 'bg-[#FDECEB] text-[#C81E2B] dark:bg-[#C81E2B]/20';
    if (optId === 'tet-dark') return 'bg-[#36161B] text-[#F5C451] border border-[#D4AF37]/35';
    if (optId === 'noel-light') return 'bg-[#FDECEC] text-[#B91C1C] dark:bg-[#B91C1C]/20';
    if (optId === 'noel-dark')
      return 'bg-[#12241E] text-[#DCEAE4] border border-[#A7C4B8]/40';
    return 'bg-amber-500/15 text-amber-500';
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
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Chọn chế độ giao diện (hiện tại: ${current.label})`}
        title={`Giao diện: ${current.label}`}
        className={`ktit-tm-trigger flex h-10 shrink-0 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${triggerClass}`}
      >
        {current.emoji ? (
          <span className="text-sm leading-none" aria-hidden="true">
            {current.emoji}
          </span>
        ) : CurrentIcon ? (
          <CurrentIcon
            className={`h-4 w-4 ${
              theme === 'cyber'
                ? 'text-sky-400'
                : theme === 'dark'
                  ? 'text-amber-400'
                  : 'text-slate-600'
            }`}
          />
        ) : null}
        <span className="hidden whitespace-nowrap sm:inline">{current.label}</span>
      </button>

      <div
        ref={panelRef}
        role="menu"
        aria-label="Danh sách chế độ giao diện"
        aria-hidden={!open}
        onKeyDown={handlePanelKeyDown}
        onPointerLeave={() => markItem(-1)}
        style={panelOffsetX ? { right: `${-panelOffsetX}px` } : undefined}
        className={`ktit-tm-panel absolute right-0 top-full z-50 mt-2 max-w-[calc(100vw-24px)] ${
          isAdminMode ? 'w-72' : 'w-64'
        } overflow-hidden rounded-2xl border p-1.5 ${popoverClass}${
          activeIdx >= 0 ? ' is-hl' : ''
        }`}
      >
        {/* Thanh nền highlight trượt lò xo theo mục đang rê chuột / chọn phím */}
        <span
          aria-hidden="true"
          className={`ktit-tm-hl${hlStyle.instant ? ' is-instant' : ''} ${highlightBgClass}`}
          style={
            {
              '--hy': `${hlStyle.y}px`,
              '--hh': `${hlStyle.h}px`,
            } as CSSProperties
          }
        />

        {visibleGroups.map((group, groupIdx) => (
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
                const active = theme === opt.id;
                const isOn = activeIdx === idx;
                const hiddenOnWeb = isAdminMode && !isThemeEnabled(opt.id, policy);
                return (
                  <button
                    key={opt.id}
                    ref={(el) => {
                      itemRefs.current[idx] = el;
                    }}
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    aria-label={`${opt.label} — ${opt.desc}`}
                    tabIndex={open ? 0 : -1}
                    style={{ '--i': idx } as CSSProperties}
                    onPointerEnter={() => markItem(idx)}
                    onFocus={() => markItem(idx)}
                    onClick={() => {
                      onSelectTheme(opt.id);
                      closeMenu(true);
                    }}
                    className={`ktit-tm-item flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left${
                      isOn ? ' is-on' : ''
                    } ${
                      active
                        ? getOptionActiveClass(opt.id)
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
                        className={`ktit-tm-ic tet-preserve grid h-7 w-7 shrink-0 place-items-center rounded-lg ${getOptionIconBoxClass(opt.id)}`}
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
                                opt.id === 'tet-dark'
                                  ? 'bg-[#D4AF37]/20 text-[#A16207] dark:text-[#F5C451]'
                                  : opt.id === 'noel-light' || opt.id === 'noel-dark'
                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-[#C81E2B]/15 text-[#C81E2B] dark:text-[#FCA5A5]'
                              }`}
                            >
                              {opt.badge}
                            </span>
                          )}
                          {hiddenOnWeb && (
                            <span className="whitespace-nowrap rounded-full bg-slate-200/80 px-1.5 py-0.5 text-[9px] font-bold leading-none text-slate-600 dark:bg-white/10 dark:text-zinc-300">
                              <span className="hidden sm:inline">Đang ẩn ở web</span>
                              <span className="sm:hidden">Ẩn ở web</span>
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

        {/* Công tắc bật/tắt hiệu ứng hoa rơi lễ hội */}
        {showFestiveEffectsToggle &&
          (() => {
            const toggleIdx = runningIndex++;
            const isOn = activeIdx === toggleIdx;
            return (
              <div
                className={`relative z-[1] mt-1.5 border-t pt-1.5 ${
                  theme === 'tet-light'
                    ? 'border-[#EFE0D0]'
                    : theme === 'tet-dark'
                      ? 'border-[#D4AF37]/20'
                      : theme === 'noel-light'
                        ? 'border-[#E8DFD3]'
                        : theme === 'noel-dark'
                          ? 'border-[#A7C4B8]/20'
                          : 'border-slate-100 dark:border-white/10'
                }`}
              >
                <button
                  ref={(el) => {
                    itemRefs.current[toggleIdx] = el;
                  }}
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={festiveEffects}
                  tabIndex={open ? 0 : -1}
                  style={{ '--i': toggleIdx } as CSSProperties}
                  onPointerEnter={() => markItem(toggleIdx)}
                  onFocus={() => markItem(toggleIdx)}
                  onClick={() => setFestiveEffects(!festiveEffects)}
                  className={`ktit-tm-item flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left${
                    isOn ? ' is-on' : ''
                  } ${
                    theme === 'tet-light'
                      ? 'text-[#2B1D1A]'
                      : theme === 'tet-dark'
                        ? 'text-[#EFE4E6]'
                        : theme === 'noel-light'
                          ? 'text-[#292524]'
                          : theme === 'noel-dark'
                            ? 'text-[#E2ECE8]'
                            : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <span className="flex items-center gap-2 text-xs font-semibold">
                    {isNoelTheme ? (
                      <Snowflake
                        className={`ktit-tm-ic h-3.5 w-3.5 shrink-0 ${
                          theme === 'noel-dark' ? 'text-[#DCEAE4]' : 'text-[#166534]'
                        }`}
                      />
                    ) : (
                      <Flower2
                        className={`ktit-tm-ic h-3.5 w-3.5 shrink-0 ${
                          theme === 'tet-dark'
                            ? 'text-[#F5C451]'
                            : theme === 'tet-light'
                              ? 'text-[#C81E2B]'
                              : 'text-pink-500'
                        }`}
                      />
                    )}
                    <span>{isNoelTheme ? 'Hiệu ứng tuyết rơi' : 'Hiệu ứng hoa rơi'}</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      festiveEffects
                        ? theme === 'tet-dark'
                          ? 'bg-[#D4AF37]'
                          : theme === 'tet-light'
                            ? 'bg-[#C81E2B]'
                            : theme === 'noel-light'
                              ? 'bg-[#166534]'
                              : theme === 'noel-dark'
                                ? 'bg-[#10B981]'
                                : 'bg-blue-600'
                        : theme === 'tet-dark' || theme === 'noel-dark'
                          ? 'bg-white/15'
                          : 'bg-slate-300 dark:bg-gray-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                        festiveEffects ? 'translate-x-[18px]' : 'translate-x-[3px]'
                      }`}
                    />
                  </span>
                </button>
              </div>
            );
          })()}
      </div>
    </div>
  );
}
