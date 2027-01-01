import { Check, ChevronDown, type LucideIcon } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { useTheme, type ThemeMode } from '../../hooks/useTheme';

export interface SpringSelectOption<T extends string = string> {
  value: T;
  label: string;
  /** Nhãn gọn hiển thị trên nút trigger (mặc định dùng `label`) */
  triggerLabel?: string;
  /** Mô tả phụ ngắn hiển thị dưới nhãn trong danh sách */
  desc?: string;
  /** Chấm màu nhỏ cạnh nhãn (VD: 'bg-emerald-500') */
  dotClass?: string;
  /** Icon Lucide hiển thị trong hộp icon bên trái */
  icon?: LucideIcon;
  /** Class màu cho hộp icon */
  iconBoxClass?: string;
  /** Pill xem trước nhỏ (VD: badge 'Nổi bật', 'Phổ biến', 'Mới') */
  pill?: {
    text: string;
    className: string;
  };
  /** Class nhấn riêng khi mục này đang được chọn */
  activeRowClass?: string;
}

interface SpringSelectProps<T extends string = string> {
  value: T;
  onChange: (next: T) => void;
  options: readonly SpringSelectOption<T>[];
  ariaLabel: string;
  placeholder?: string;
  disabled?: boolean;
  theme?: ThemeMode;
  size?: 'sm' | 'md';
  align?: 'left' | 'right';
  minMenuWidth?: number;
  className?: string;
  triggerClassName?: string;
}

interface MenuCoords {
  left: number;
  top?: number;
  bottom?: number;
  width: number;
  maxHeight: number;
  flipped: boolean;
}

const CLOSE_UNMOUNT_MS = 230;

function getDefaultTriggerClass(theme: ThemeMode): string {
  if (theme === 'tet-light') {
    return 'border-[#EAD8C5] bg-[#FAF3EA] text-[#1F1414] hover:border-[#C81E2B]/50';
  }
  if (theme === 'tet-dark') {
    return 'border-[#D4AF37]/30 bg-[#2A1217] text-[#FAF5F0] hover:border-[#F5C451]/60';
  }
  if (theme === 'noel-light') {
    return 'border-[#E2D6C8] bg-[#F6F1EA] text-[#1C1917] hover:border-[#166534]/50';
  }
  if (theme === 'noel-dark') {
    return 'border-[#A7C4B8]/35 bg-[#162C25] text-[#F8FAFC] hover:border-[#A7C4B8]/65';
  }
  if (theme === 'cyber') {
    return 'border-white/10 bg-white/[0.04] text-zinc-100 hover:border-sky-400/50';
  }
  return 'border-slate-200 bg-white text-slate-900 hover:border-blue-400 dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:hover:border-cyan-400/50';
}

function getPopoverClass(theme: ThemeMode): string {
  if (theme === 'tet-light') {
    return 'border-[#EAD8C3] bg-[#FFFDF9] shadow-xl shadow-[#7C3E20]/15';
  }
  if (theme === 'tet-dark') {
    return 'border-[#D4AF37]/40 bg-[#1E0B0F] shadow-2xl shadow-black/85';
  }
  if (theme === 'noel-light') {
    return 'border-[#E8DFD3] bg-[#FFFDFA] shadow-xl shadow-[#57401E]/15';
  }
  if (theme === 'noel-dark') {
    return 'border-[#A7C4B8]/40 bg-[#10201A] shadow-2xl shadow-black/80';
  }
  if (theme === 'cyber') {
    return 'border-sky-400/30 bg-[#0A1020] shadow-2xl shadow-black/85';
  }
  return 'border-slate-200 bg-white shadow-xl shadow-slate-900/15 dark:border-white/15 dark:bg-zinc-900 dark:shadow-black/75';
}

function getHighlightClass(theme: ThemeMode): string {
  if (theme === 'tet-light') return 'bg-[#F3E4D2] ring-1 ring-[#E4CCA8]/70';
  if (theme === 'tet-dark') return 'bg-[#D4AF37]/[0.18] ring-1 ring-[#D4AF37]/35';
  if (theme === 'noel-light') return 'bg-[#EFE7DC] ring-1 ring-[#E2D6C8]';
  if (theme === 'noel-dark') return 'bg-[#A7C4B8]/[0.14] ring-1 ring-[#A7C4B8]/30';
  if (theme === 'cyber') return 'bg-sky-400/[0.16] ring-1 ring-sky-400/30';
  return 'bg-slate-200/75 dark:bg-white/[0.09]';
}

function getDefaultActiveRowClass(theme: ThemeMode): string {
  if (theme === 'tet-light') return 'bg-[#C81E2B]/10 text-[#B81D27]';
  if (theme === 'tet-dark') return 'bg-[#D4AF37]/15 text-[#F5C451]';
  if (theme === 'noel-light') return 'bg-emerald-700/10 text-emerald-800';
  if (theme === 'noel-dark') return 'bg-emerald-500/15 text-emerald-300';
  if (theme === 'cyber') return 'bg-sky-500/15 text-sky-300';
  return 'bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-cyan-300';
}

function getItemTextClass(theme: ThemeMode): string {
  if (theme === 'tet-light') return 'text-[#2B1D1A]';
  if (theme === 'tet-dark') return 'text-[#EFE4E6]';
  if (theme === 'noel-light') return 'text-[#292524]';
  if (theme === 'noel-dark') return 'text-[#E2ECE8]';
  if (theme === 'cyber') return 'text-zinc-100';
  return 'text-slate-700 dark:text-slate-200';
}

function getDescTextClass(theme: ThemeMode): string {
  if (theme === 'tet-light') return 'text-[#846A5E]';
  if (theme === 'tet-dark') return 'text-[#A68E93]';
  if (theme === 'noel-light') return 'text-[#78716C]';
  if (theme === 'noel-dark') return 'text-[#8CA69C]';
  return 'text-slate-400 dark:text-zinc-400';
}

/**
 * Dropdown chọn giá trị dùng chung theo chuẩn hiệu ứng `.ktit-tm-*`:
 * - Thanh highlight trượt lò xo (`.ktit-tm-hl`) theo chuột & phím mũi tên.
 * - Nền đặc 100% (opaque) đồng bộ đủ 7 theme, không xuyên thấu chữ phía dưới.
 * - Render qua Portal (`document.body`) + tự lật lên khi gần đáy màn hình,
 *   không bị cắt trong Modal có `overflow-y-auto` hay bị thẻ liền kề đè z-index.
 */
export function SpringSelect<T extends string = string>({
  value,
  onChange,
  options,
  ariaLabel,
  placeholder = 'Chọn...',
  disabled = false,
  theme: themeProp,
  size = 'sm',
  align = 'left',
  minMenuWidth = 220,
  className = '',
  triggerClassName,
}: SpringSelectProps<T>) {
  const { theme: ctxTheme } = useTheme();
  const theme = themeProp ?? ctxTheme;

  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);
  const [coords, setCoords] = useState<MenuCoords | null>(null);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [hlStyle, setHlStyle] = useState<{ y: number; h: number; instant: boolean }>({
    y: 6,
    h: 36,
    instant: true,
  });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const hadHlRef = useRef(false);
  const pendingFocusIdxRef = useRef<number | null>(null);

  const measureCoords = useCallback((): MenuCoords | null => {
    const trigger = triggerRef.current;
    if (!trigger) return null;
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 8;

    const width = Math.min(Math.max(rect.width, minMenuWidth), vw - margin * 2);
    let left = align === 'right' ? rect.right - width : rect.left;
    left = Math.max(margin, Math.min(left, vw - width - margin));

    const spaceBelow = vh - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const estimatedHeight = Math.min(340, Math.max(120, options.length * 46 + 16));
    const flipped = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;

    if (flipped) {
      return {
        left,
        bottom: vh - rect.top + 6,
        width,
        maxHeight: Math.min(340, Math.max(150, spaceAbove - 6)),
        flipped: true,
      };
    }

    return {
      left,
      top: rect.bottom + 6,
      width,
      maxHeight: Math.min(340, Math.max(150, spaceBelow - 6)),
      flipped: false,
    };
  }, [align, minMenuWidth, options.length]);

  const closeMenu = useCallback((returnFocus = false) => {
    setOpen(false);
    setShown(false);
    setActiveIdx(-1);
    hadHlRef.current = false;
    pendingFocusIdxRef.current = null;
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

  const openMenu = useCallback(
    (focusIdx?: number) => {
      if (disabled) return;
      const nextCoords = measureCoords();
      if (!nextCoords) return;
      setCoords(nextCoords);
      pendingFocusIdxRef.current = focusIdx ?? null;
      setMounted(true);
      setOpen(true);
    },
    [disabled, measureCoords],
  );

  // Quản lý mount/unmount và kích hoạt class `.is-open` sau 1 frame để chạy hiệu ứng bung lò xo
  useEffect(() => {
    if (open) {
      const raf = window.requestAnimationFrame(() => {
        setShown(true);
        if (pendingFocusIdxRef.current !== null) {
          const targetIdx = pendingFocusIdxRef.current;
          pendingFocusIdxRef.current = null;
          markItem(targetIdx, true);
        }
      });
      return () => window.cancelAnimationFrame(raf);
    }

    if (!mounted) return;
    const timer = window.setTimeout(() => {
      setMounted(false);
    }, CLOSE_UNMOUNT_MS);
    return () => window.clearTimeout(timer);
  }, [open, mounted, markItem]);

  // Đóng ngay nếu control chuyển sang disabled
  useEffect(() => {
    if (disabled && open) {
      closeMenu(false);
    }
  }, [disabled, open, closeMenu]);

  // Click ra ngoài, Esc (capture phase để KHÔNG đóng nhầm Modal cha) và cập nhật tọa độ khi cuộn/resize
  useLayoutEffect(() => {
    if (!open) return;

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      closeMenu(false);
    };

    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        closeMenu(true);
      }
    };

    const syncCoords = (e?: Event) => {
      // Bỏ qua sự kiện scroll bên trong chính danh sách dropdown
      if (e && panelRef.current && e.target instanceof Node && panelRef.current.contains(e.target)) {
        return;
      }
      const next = measureCoords();
      if (next) setCoords(next);
    };

    document.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('scroll', syncCoords, true);
    window.addEventListener('resize', syncCoords);

    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('scroll', syncCoords, true);
      window.removeEventListener('resize', syncCoords);
    };
  }, [open, closeMenu, measureCoords]);

  const handleTriggerKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const selectedPos = options.findIndex((o) => o.value === value);
      const target =
        selectedPos >= 0 ? selectedPos : e.key === 'ArrowDown' ? 0 : Math.max(0, options.length - 1);
      if (!open) {
        openMenu(target);
      } else {
        markItem(target, true);
      }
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
    if (options.length === 0) return;
    const cur = activeIdx >= 0 ? activeIdx : 0;
    let next: number | null = null;
    if (e.key === 'ArrowDown') next = (cur + 1) % options.length;
    else if (e.key === 'ArrowUp') next = (cur - 1 + options.length) % options.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = options.length - 1;
    else if (e.key === 'Tab') {
      closeMenu(false);
      return;
    }

    if (next !== null) {
      e.preventDefault();
      markItem(next, true);
    }
  };

  const selectedOpt = options.find((o) => o.value === value);
  const SelectedIcon = selectedOpt?.icon;
  const heightCls = size === 'md' ? 'h-10 px-3 text-xs' : 'h-9 px-2.5 text-xs';
  const resolvedTriggerCls = triggerClassName ?? getDefaultTriggerClass(theme);

  const portalMenu =
    mounted && coords && typeof document !== 'undefined'
      ? createPortal(
          <div className={`ktit-tm-root${shown ? ' is-open' : ''}`}>
            <div
              ref={panelRef}
              role="listbox"
              aria-label={ariaLabel}
              aria-hidden={!shown}
              onKeyDown={handlePanelKeyDown}
              style={{
                position: 'fixed',
                left: `${coords.left}px`,
                ...(coords.flipped
                  ? { bottom: `${coords.bottom}px`, transformOrigin: '50% calc(100% + 8px)' }
                  : { top: `${coords.top}px`, transformOrigin: '50% -8px' }),
                width: `${coords.width}px`,
              }}
              className={`ktit-tm-panel z-[90] overflow-hidden rounded-2xl border ${getPopoverClass(theme)}${
                activeIdx >= 0 ? ' is-hl' : ''
              }`}
            >
              <div
                ref={listRef}
                onPointerLeave={() => markItem(-1)}
                style={{ maxHeight: `${coords.maxHeight}px` }}
                className="relative overflow-y-auto p-1.5"
              >
                {/* Thanh highlight trượt lò xo */}
                <span
                  aria-hidden="true"
                  className={`ktit-tm-hl${hlStyle.instant ? ' is-instant' : ''} ${getHighlightClass(theme)}`}
                  style={
                    {
                      '--hy': `${hlStyle.y}px`,
                      '--hh': `${hlStyle.h}px`,
                    } as CSSProperties
                  }
                />

                <div className="relative z-[1] space-y-0.5">
                  {options.map((opt, idx) => {
                    const Icon = opt.icon;
                    const active = opt.value === value;
                    const isOn = activeIdx === idx;
                    const activeRowCls = opt.activeRowClass ?? getDefaultActiveRowClass(theme);

                    return (
                      <button
                        key={opt.value}
                        ref={(el) => {
                          itemRefs.current[idx] = el;
                        }}
                        type="button"
                        role="option"
                        aria-selected={active}
                        tabIndex={shown ? 0 : -1}
                        style={{ '--i': Math.min(idx, 8) } as CSSProperties}
                        onPointerEnter={() => markItem(idx)}
                        onFocus={() => markItem(idx)}
                        onClick={() => {
                          onChange(opt.value);
                          closeMenu(true);
                        }}
                        className={`ktit-tm-item flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left${
                          isOn ? ' is-on' : ''
                        } ${active ? activeRowCls : getItemTextClass(theme)}`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          {Icon && (
                            <span
                              className={`ktit-tm-ic tet-preserve grid h-6 w-6 shrink-0 place-items-center rounded-lg ${
                                opt.iconBoxClass ?? 'bg-slate-500/12 text-current'
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                          )}
                          {!Icon && opt.dotClass && (
                            <span
                              aria-hidden="true"
                              className={`ktit-tm-ic h-2.5 w-2.5 shrink-0 rounded-full ${opt.dotClass}`}
                            />
                          )}
                          <span className="min-w-0">
                            <span className="flex flex-wrap items-center gap-1.5 text-xs font-bold leading-snug">
                              <span className="truncate">{opt.label}</span>
                              {opt.pill && (
                                <span
                                  className={`rounded-full px-1.5 py-0.5 text-[9px] font-extrabold leading-none ${opt.pill.className}`}
                                >
                                  {opt.pill.text}
                                </span>
                              )}
                            </span>
                            {opt.desc && (
                              <span
                                className={`block truncate text-[10px] leading-tight ${getDescTextClass(theme)}`}
                              >
                                {opt.desc}
                              </span>
                            )}
                          </span>
                        </span>
                        {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (open) closeMenu(false);
          else openMenu();
        }}
        onKeyDown={handleTriggerKeyDown}
        className={`ktit-tm-trigger flex w-full items-center justify-between gap-2 rounded-xl border font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-default disabled:opacity-75 ${heightCls} ${resolvedTriggerCls}`}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          {SelectedIcon && <SelectedIcon className="h-3.5 w-3.5 shrink-0 opacity-85" />}
          {!SelectedIcon && selectedOpt?.dotClass && (
            <span
              aria-hidden="true"
              className={`h-2 w-2 shrink-0 rounded-full ${selectedOpt.dotClass}`}
            />
          )}
          <span className="truncate">
            {selectedOpt ? (selectedOpt.triggerLabel ?? selectedOpt.label) : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 opacity-70 transition-transform duration-500 ease-[cubic-bezier(0.3,1.6,0.5,1)] ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {portalMenu}
    </div>
  );
}
