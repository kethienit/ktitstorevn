import { Building2, Check, ChevronDown, Search, X } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { findHighlightRange } from '../../../components/shell/CommandSearch';
import { FieldLabel } from '../../../components/ui/Card';
import { BANKS, POPULAR_BANKS, bankLogoUrl, type BankInfo } from '../data/banks';
import { removeVietnameseTones } from '../lib/vietqrPayload';

interface Props {
  value: BankInfo;
  onChange: (bank: BankInfo) => void;
}

function renderBankHighlight(text: string, rawQuery: string): ReactNode {
  const hit = findHighlightRange(text, rawQuery);
  if (!hit) return text;
  const { nfcText, startPos, endPos } = hit;
  return (
    <>
      {nfcText.slice(0, startPos)}
      <mark className="ktit-cmd-mark">{nfcText.slice(startPos, endPos)}</mark>
      {nfcText.slice(endPos)}
    </>
  );
}

export function BankCombobox({ value, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const [staggerOnOpen, setStaggerOnOpen] = useState(false);
  const [pillStyle, setPillStyle] = useState<{
    top: number;
    height: number;
    visible: boolean;
    jump: boolean;
  }>({
    top: 0,
    height: 52,
    visible: false,
    jump: true,
  });

  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const popStripRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const navModeRef = useRef<'pointer' | 'keyboard'>('pointer');
  const lastPointerRef = useRef<{ x: number; y: number }>({ x: -1, y: -1 });
  const pillVisibleRef = useRef(false);
  const suppressToggleUntilRef = useRef(0);
  const [popFade, setPopFade] = useState<'none' | 'left' | 'right' | 'both'>('none');

  const updatePopFade = useCallback(() => {
    const el = popStripRef.current;
    if (!el) return;
    const canLeft = el.scrollLeft > 4;
    const canRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    const next = canLeft && canRight ? 'both' : canLeft ? 'left' : canRight ? 'right' : 'none';
    setPopFade((cur) => (cur === next ? cur : next));
  }, []);

  useEffect(() => {
    updatePopFade();
    const el = popStripRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updatePopFade);
    ro.observe(el);
    return () => ro.disconnect();
  }, [updatePopFade]);

  const filtered = useMemo(() => {
    const q = removeVietnameseTones(query).toLowerCase();
    if (!q) return BANKS;
    return BANKS.filter((b) => {
      const hay = removeVietnameseTones(
        `${b.code} ${b.shortName} ${b.name} ${b.bin} ${b.aliases ?? ''}`,
      ).toLowerCase();
      return hay.includes(q);
    });
  }, [query]);

  // Đóng khi click ra ngoài
  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  // Khởi tạo trạng thái mỗi khi mở dropdown (focus ô tìm kiếm + stagger 1 lần lúc mở + chọn đúng bank hiện tại)
  useEffect(() => {
    if (!open) {
      pillVisibleRef.current = false;
      setPillStyle((s) => ({ ...s, visible: false, jump: true }));
      return;
    }

    setQuery('');
    const currentIdx = Math.max(
      0,
      BANKS.findIndex((b) => b.bin === value.bin),
    );
    setActiveIdx(currentIdx);
    setStaggerOnOpen(true);
    navModeRef.current = 'keyboard';
    pillVisibleRef.current = false;

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
      const targetEl = itemRefs.current[currentIdx];
      targetEl?.scrollIntoView({ block: 'nearest' });
    }, 20);
    const staggerTimer = window.setTimeout(() => setStaggerOnOpen(false), 520);

    return () => {
      window.clearTimeout(focusTimer);
      window.clearTimeout(staggerTimer);
    };
  }, [open, value.bin]);

  // Đảm bảo activeIdx luôn nằm trong giới hạn khi danh sách lọc thay đổi (không ghi đè currentIdx lúc mới mở)
  useEffect(() => {
    if (!open) return;
    setActiveIdx((prev) => {
      if (filtered.length === 0) return -1;
      if (prev < 0 || prev >= filtered.length) return 0;
      return prev;
    });
  }, [open, filtered.length]);

  // Đo chính xác vị trí thanh highlight trượt lò xo (offsetTop trong listRef không bị lệch khi cuộn)
  const syncPill = useCallback(
    (forceJump = false) => {
      const container = listRef.current;
      if (!open || !container || activeIdx < 0 || activeIdx >= filtered.length) {
        pillVisibleRef.current = false;
        setPillStyle((s) => (s.visible ? { ...s, visible: false } : s));
        return;
      }
      const el = itemRefs.current[activeIdx];
      if (!el) {
        pillVisibleRef.current = false;
        setPillStyle((s) => (s.visible ? { ...s, visible: false } : s));
        return;
      }

      const top = el.offsetTop;
      const height = el.offsetHeight;
      const shouldJump = forceJump || !pillVisibleRef.current;
      pillVisibleRef.current = true;
      setPillStyle({ top, height, visible: true, jump: shouldJump });
    },
    [open, activeIdx, filtered.length],
  );

  useLayoutEffect(() => {
    syncPill(false);
  }, [syncPill, filtered]);

  // Căn lại thanh highlight khi resize cửa sổ
  useEffect(() => {
    if (!open) return;
    const onResize = () => syncPill(true);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [open, syncPill]);

  // Cuộn mục đang chọn bằng bàn phím vào tầm nhìn
  useEffect(() => {
    if (!open || activeIdx < 0 || navModeRef.current !== 'keyboard') return;
    const el = itemRefs.current[activeIdx];
    if (el) {
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [open, activeIdx]);

  const selectBank = useCallback(
    (bank: BankInfo) => {
      suppressToggleUntilRef.current = performance.now() + 260;
      onChange(bank);
      setOpen(false);
      // Chờ kết thúc chu kỳ keyup của Enter trước khi trả focus về trigger button
      window.setTimeout(() => {
        triggerRef.current?.focus({ preventScroll: true });
      }, 60);
    },
    [onChange],
  );

  const handleInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      suppressToggleUntilRef.current = performance.now() + 200;
      setOpen(false);
      window.setTimeout(() => {
        triggerRef.current?.focus({ preventScroll: true });
      }, 60);
      return;
    }

    if (filtered.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      navModeRef.current = 'keyboard';
      setActiveIdx((prev) => (prev < 0 ? 0 : (prev + 1) % filtered.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      navModeRef.current = 'keyboard';
      setActiveIdx((prev) => (prev <= 0 ? filtered.length - 1 : prev - 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      navModeRef.current = 'keyboard';
      setActiveIdx(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      navModeRef.current = 'keyboard';
      setActiveIdx(filtered.length - 1);
    } else if (e.key === 'Enter' && activeIdx >= 0 && filtered[activeIdx]) {
      e.preventDefault();
      e.stopPropagation();
      selectBank(filtered[activeIdx]);
    }
  };

  const handleItemPointerMove = (idx: number, clientX: number, clientY: number) => {
    const dx = Math.abs(clientX - lastPointerRef.current.x);
    const dy = Math.abs(clientY - lastPointerRef.current.y);
    if (navModeRef.current === 'keyboard' && dx <= 1 && dy <= 1) {
      return;
    }
    lastPointerRef.current = { x: clientX, y: clientY };
    navModeRef.current = 'pointer';
    if (activeIdx !== idx) {
      setActiveIdx(idx);
    }
  };

  return (
    <div ref={wrapRef} className="space-y-2.5">
      <FieldLabel hint={`BIN ${value.bin}`}>Ngân hàng thụ hưởng</FieldLabel>

      {/* 6 ngân hàng phổ biến chọn nhanh 1 chạm (có fade mép khi tràn ngang trên Mobile) */}
      <div
        ref={popStripRef}
        onScroll={updatePopFade}
        className={`no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 ${
          popFade === 'both'
            ? 'ktit-fade-mask-both'
            : popFade === 'left'
              ? 'ktit-fade-mask-left'
              : popFade === 'right'
                ? 'ktit-fade-mask-right'
                : ''
        }`}
      >
        {POPULAR_BANKS.map((b) => {
          const active = b.code === value.code;
          return (
            <button
              key={b.code}
              type="button"
              onClick={() => {
                onChange(b);
                setOpen(false);
              }}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                active
                  ? 'border-blue-600 bg-blue-600 text-white shadow-sm dark:border-blue-500 dark:bg-blue-500'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-600 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-300'
              }`}
            >
              {!active && <span className="h-2 w-2 rounded-full" style={{ background: b.color }} />}
              {b.shortName}
            </button>
          );
        })}
      </div>

      {/* Nút mở danh sách ngân hàng + dropdown hiệu ứng lò xo đồng bộ CommandSearch */}
      <div className="relative">
        <button
          ref={triggerRef}
          type="button"
          onClick={() => {
            if (performance.now() < suppressToggleUntilRef.current) return;
            setOpen((o) => !o);
          }}
          aria-expanded={open}
          aria-haspopup="listbox"
          className="flex w-full items-center justify-between gap-3 rounded-xl border-2 border-slate-200 bg-slate-50 px-3.5 py-3 text-left transition-colors hover:border-slate-300 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800/60 dark:hover:border-gray-600"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="grid h-10 w-16 shrink-0 place-items-center overflow-hidden rounded-lg border border-slate-200/80 bg-white px-1.5 py-1 dark:border-gray-700">
              <img
                src={bankLogoUrl(value)}
                alt={value.shortName}
                className="max-h-full max-w-full object-contain"
              />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold text-slate-900 dark:text-white">
                {value.shortName} ({value.code})
              </span>
              <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                {value.name}
              </span>
            </span>
          </span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-300 ${
              open ? 'rotate-180' : ''
            }`}
          />
        </button>

        {open && (
          <div className="ktit-cmd-root absolute left-0 right-0 top-[calc(100%+8px)] z-50">
            <div className="ktit-cmd-dd ktit-bank-dd overflow-hidden rounded-[14px]">
              {/* Thanh tìm kiếm bên trong dropdown */}
              <div
                className="flex items-center gap-2.5 border-b px-3.5 py-2.5"
                style={{ borderColor: 'var(--cmd-border-subtle)' }}
              >
                <Search
                  className="h-4 w-4 shrink-0"
                  style={{ color: 'var(--cmd-accent)' }}
                />
                <input
                  ref={inputRef}
                  type="text"
                  role="combobox"
                  aria-expanded="true"
                  aria-autocomplete="list"
                  aria-label="Tìm ngân hàng hoặc ví điện tử"
                  value={query}
                  onChange={(e) => {
                    setStaggerOnOpen(false);
                    setQuery(e.target.value);
                    setActiveIdx(0);
                  }}
                  onKeyDown={handleInputKeyDown}
                  placeholder="Tìm tên ngân hàng, ví (MoMo, ZaloPay), mã tắt hoặc BIN..."
                  autoComplete="off"
                  spellCheck={false}
                  className="ktit-cmd-input w-full min-w-0 bg-transparent text-sm font-medium focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setActiveIdx(0);
                      inputRef.current?.focus();
                    }}
                    aria-label="Xóa từ khóa"
                    className="ktit-cmd-clear grid h-6 w-6 shrink-0 place-items-center rounded-md transition-colors"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Danh sách có thanh highlight trượt lò xo */}
              <div
                ref={listRef}
                role="listbox"
                aria-label="Danh sách ngân hàng và ví điện tử"
                className="ktit-cmd-scroll relative max-h-64 overflow-x-hidden overflow-y-auto p-1.5"
              >
                <div
                  aria-hidden="true"
                  className={`ktit-cmd-pill pointer-events-none absolute left-1.5 right-1.5 top-0 rounded-[10px] ${
                    pillStyle.jump ? '' : 'ktit-cmd-pill-animate'
                  }`}
                  style={{
                    transform: `translateY(${pillStyle.top}px)`,
                    height: `${pillStyle.height}px`,
                    opacity: pillStyle.visible && filtered.length > 0 ? 1 : 0,
                  }}
                />

                {filtered.length === 0 ? (
                  <div
                    className="relative z-[1] flex items-center justify-center gap-2 py-7 text-xs font-medium"
                    style={{ color: 'var(--cmd-ink-3)' }}
                  >
                    <Building2 className="h-4 w-4" /> Không tìm thấy ngân hàng hoặc ví phù hợp
                  </div>
                ) : (
                  <div className="relative z-[1]">
                    {filtered.map((b, idx) => {
                      const isPicked = b.bin === value.bin;
                      const isActive = activeIdx === idx;
                      return (
                        <button
                          key={b.bin}
                          ref={(el) => {
                            itemRefs.current[idx] = el;
                          }}
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          onPointerMove={(e) => handleItemPointerMove(idx, e.clientX, e.clientY)}
                          onClick={() => selectBank(b)}
                          style={
                            staggerOnOpen
                              ? { animationDelay: `${Math.min(idx, 8) * 24}ms` }
                              : undefined
                          }
                          className={`${
                            staggerOnOpen ? 'ktit-cmd-row ' : ''
                          }ktit-cmd-item relative flex w-full min-w-0 items-center justify-between gap-2.5 rounded-[10px] px-2.5 py-2 text-left transition-colors`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <span className="grid h-8 w-14 shrink-0 place-items-center overflow-hidden rounded-lg border border-slate-200/70 bg-white px-1 py-0.5 shadow-sm">
                              <img
                                src={bankLogoUrl(b)}
                                alt={b.shortName}
                                loading="lazy"
                                className="max-h-full max-w-full object-contain"
                              />
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate text-[13.5px] font-semibold">
                                {renderBankHighlight(b.shortName, query)}{' '}
                                <span
                                  className="num text-[11.5px] font-normal"
                                  style={{ color: 'var(--cmd-ink-3)' }}
                                >
                                  · {renderBankHighlight(b.bin, query)}
                                </span>
                              </span>
                              <span
                                className="block truncate text-[11.5px]"
                                style={{ color: 'var(--cmd-ink-3)' }}
                              >
                                {renderBankHighlight(b.name, query)}
                              </span>
                            </span>
                          </span>

                          <span className="flex shrink-0 items-center gap-1.5">
                            {isPicked && (
                              <Check
                                className="h-4 w-4 shrink-0"
                                style={{ color: 'var(--cmd-accent)' }}
                              />
                            )}
                            <span
                              aria-hidden="true"
                              className={`ktit-cmd-enter grid h-5 w-5 shrink-0 place-items-center rounded-md text-[11px] font-bold ${
                                isActive ? 'scale-100 opacity-100' : 'scale-[0.6] opacity-0'
                              }`}
                            >
                              ↵
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Thanh gợi ý phím tắt gọn nhẹ đồng bộ CommandSearch */}
              <div
                className="hidden items-center justify-between border-t px-3 py-1.5 text-[10.5px] sm:flex"
                style={{
                  borderColor: 'var(--cmd-border-subtle)',
                  background: 'var(--cmd-surface-subtle)',
                  color: 'var(--cmd-ink-3)',
                }}
              >
                <span>↑↓ Di chuyển · Enter Chọn · Esc Đóng</span>
                <span className="num font-semibold">{filtered.length} ngân hàng / ví</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
