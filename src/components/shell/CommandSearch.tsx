import { Search, ShoppingBag, X } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { PRODUCT_CATEGORIES, type DigitalProduct } from '../../data/products';
import { toProductSlug } from '../../features/pricing/lib/pricingGroups';
import { removeVietnameseTones } from '../../features/vietqr/lib/vietqrPayload';
import { useBackdropClose } from '../../hooks/useBackdropClose';
import { useRemoteConfig } from '../../hooks/useRemoteConfig';
import { useSheetProducts } from '../../hooks/useSheetProducts';
import { formatInt } from '../../lib/format';
import type { ResolvedTool } from '../../lib/remoteConfig';

interface Props {
  open: boolean;
  onClose: () => void;
}

type SearchEntry =
  | { kind: 'tool'; id: string; tool: ResolvedTool; clickable: boolean }
  | { kind: 'product'; id: string; product: DigitalProduct; slug: string };

/**
 * Tính vị trí [startPos, endPos) khớp từ khóa trên chuỗi gốc `text` (không dùng RegExp):
 * - Chuẩn hóa từng ký tự về dạng không dấu, đồng thời GIỮ khoảng trắng (gộp nhiều khoảng trắng liên tiếp thành 1)
 * - Hoạt động chuẩn khi gõ cả 1 từ lẫn nhiều từ (có dấu, không dấu, ký tự đặc biệt regex).
 */
export function findHighlightRange(
  text: string,
  rawQuery: string,
): { nfcText: string; startPos: number; endPos: number } | null {
  const qTrim = rawQuery.trim();
  if (!qTrim) return null;

  const qNorm = removeVietnameseTones(qTrim.normalize('NFC')).toLowerCase();
  if (!qNorm) return null;

  const nfcText = text.normalize('NFC');
  let normStr = '';
  const origStart: number[] = [];
  const origEnd: number[] = [];

  for (let i = 0; i < nfcText.length; ) {
    const cp = nfcText.codePointAt(i)!;
    const ch = String.fromCodePoint(cp);
    const step = ch.length;

    if (/\s/.test(ch)) {
      if (normStr.length > 0 && !normStr.endsWith(' ')) {
        normStr += ' ';
        origStart.push(i);
        origEnd.push(i + step);
      }
      i += step;
      continue;
    }

    const chNorm = removeVietnameseTones(ch).toLowerCase();
    for (let k = 0; k < chNorm.length; k++) {
      normStr += chNorm[k];
      origStart.push(i);
      origEnd.push(i + step);
    }
    i += step;
  }

  const matchIdx = normStr.indexOf(qNorm);
  if (matchIdx < 0) return null;

  const startPos = origStart[matchIdx];
  const endPos = origEnd[matchIdx + qNorm.length - 1];
  if (startPos === undefined || endPos === undefined || endPos <= startPos) {
    return null;
  }

  return { nfcText, startPos, endPos };
}

function renderHighlighted(text: string, rawQuery: string): ReactNode {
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

export function CommandSearch({ open, onClose }: Props) {
  const { products } = useSheetProducts();
  const { visibleTools } = useRemoteConfig();
  const navigate = useNavigate();

  const [q, setQ] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const [staggerOnOpen, setStaggerOnOpen] = useState(false);
  const [pillStyle, setPillStyle] = useState<{
    top: number;
    height: number;
    visible: boolean;
    jump: boolean;
  }>({
    top: 0,
    height: 44,
    visible: false,
    jump: true,
  });

  const inputRef = useRef<HTMLInputElement>(null);
  const listContainerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const backdrop = useBackdropClose(onClose);
  const jumpNextRef = useRef(true);
  const navModeRef = useRef<'pointer' | 'keyboard'>('pointer');
  const lastPointerRef = useRef<{ x: number; y: number }>({ x: -1, y: -1 });

  const isMac = useMemo(
    () =>
      typeof navigator !== 'undefined' &&
      /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent || ''),
    [],
  );

  // Reset sạch trạng thái + khóa cuộn nền + bật hiệu ứng stagger chỉ lúc mới mở
  useEffect(() => {
    if (!open) return;
    setQ('');
    setActiveIdx(0);
    setStaggerOnOpen(true);
    jumpNextRef.current = true;
    navModeRef.current = 'pointer';
    if (listContainerRef.current) {
      listContainerRef.current.scrollTop = 0;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 20);
    const staggerTimer = window.setTimeout(() => setStaggerOnOpen(false), 520);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(focusTimer);
      window.clearTimeout(staggerTimer);
    };
  }, [open]);

  const matchedTools = useMemo(() => {
    const raw = q.trim();
    const qNorm = removeVietnameseTones(raw.normalize('NFC')).toLowerCase();
    const qCompact = qNorm.replace(/[^a-z0-9]/g, '');

    if (!qNorm) return visibleTools.filter((t) => t.status === 'active');

    return visibleTools
      .filter((t) => {
        const hay = removeVietnameseTones(`${t.title} ${t.description} ${t.keywords}`).toLowerCase();
        if (hay.includes(qNorm)) return true;
        return qCompact.length > 0 && hay.replace(/[^a-z0-9]/g, '').includes(qCompact);
      })
      .sort((a, b) => {
        const aStarts = removeVietnameseTones(a.title).toLowerCase().startsWith(qNorm) ? 0 : 1;
        const bStarts = removeVietnameseTones(b.title).toLowerCase().startsWith(qNorm) ? 0 : 1;
        return aStarts - bStarts;
      });
  }, [q, visibleTools]);

  const matchedProducts = useMemo(() => {
    const raw = q.trim();
    const qNorm = removeVietnameseTones(raw.normalize('NFC')).toLowerCase();
    const qCompact = qNorm.replace(/[^a-z0-9]/g, '');

    if (!qNorm) {
      const featured = products.filter((p) => p.featured);
      return featured.length > 0 ? featured : products.slice(0, 5);
    }

    return products
      .filter((p) => {
        const hay = removeVietnameseTones(
          `${p.stt} ${p.name} ${p.type} ${p.duration} ${PRODUCT_CATEGORIES[p.category].label}`,
        ).toLowerCase();
        if (hay.includes(qNorm)) return true;
        return qCompact.length > 0 && hay.replace(/[^a-z0-9]/g, '').includes(qCompact);
      })
      .sort((a, b) => {
        const aStarts = removeVietnameseTones(a.name).toLowerCase().startsWith(qNorm) ? 0 : 1;
        const bStarts = removeVietnameseTones(b.name).toLowerCase().startsWith(qNorm) ? 0 : 1;
        return aStarts - bStarts;
      })
      .slice(0, 8);
  }, [q, products]);

  const flatEntries = useMemo<SearchEntry[]>(() => {
    const list: SearchEntry[] = [];
    for (const tool of matchedTools) {
      list.push({
        kind: 'tool',
        id: `tool:${tool.slug}`,
        tool,
        clickable: tool.status === 'active' || tool.status === 'maintenance',
      });
    }
    for (const product of matchedProducts) {
      list.push({
        kind: 'product',
        id: `prod:${product.stt}`,
        product,
        slug: toProductSlug(product.name),
      });
    }
    return list;
  }, [matchedTools, matchedProducts]);

  // Cắt bỏ ref thừa và reset về mục hợp lệ đầu tiên khi kết quả đổi
  useEffect(() => {
    itemRefs.current.length = flatEntries.length;
    jumpNextRef.current = true;
    if (listContainerRef.current) {
      listContainerRef.current.scrollTop = 0;
    }
    const firstValid = flatEntries.findIndex((e) => e.kind === 'product' || e.clickable);
    setActiveIdx(firstValid);
  }, [q, open, flatEntries]);

  // Đo chính xác vị trí thanh highlight trượt theo tọa độ thực tế trong container
  const syncPillPosition = useCallback(
    (forceJump = false) => {
      if (!open || activeIdx < 0 || activeIdx >= flatEntries.length) {
        setPillStyle((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }
      const el = itemRefs.current[activeIdx];
      const container = listContainerRef.current;
      if (!el || !container) {
        setPillStyle((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }

      const containerRect = container.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const top = Math.round(elRect.top - containerRect.top + container.scrollTop);
      const height = Math.round(elRect.height);
      const shouldJump = forceJump || jumpNextRef.current;
      jumpNextRef.current = false;

      setPillStyle({ top, height, visible: true, jump: shouldJump });
    },
    [activeIdx, open, flatEntries.length],
  );

  useLayoutEffect(() => {
    syncPillPosition(false);
  }, [syncPillPosition, flatEntries]);

  useEffect(() => {
    if (!open) return;
    const onResize = () => syncPillPosition(true);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [open, syncPillPosition]);

  const executeEntry = useCallback(
    (entry: SearchEntry | undefined) => {
      if (!entry) return;
      if (entry.kind === 'tool') {
        if (!entry.clickable) return;
        onClose();
        if (entry.tool.externalUrl && entry.tool.status === 'active') {
          window.open(entry.tool.externalUrl, '_blank', 'noopener,noreferrer');
        } else {
          navigate(`/${entry.tool.slug}`);
        }
        return;
      }
      onClose();
      navigate(entry.slug ? `/bang-gia/${entry.slug}` : '/bang-gia');
    },
    [navigate, onClose],
  );

  const moveActive = useCallback(
    (delta: 1 | -1) => {
      if (flatEntries.length === 0) return;
      navModeRef.current = 'keyboard';
      let idx = activeIdx < 0 ? (delta === 1 ? -1 : 0) : activeIdx;
      for (let step = 0; step < flatEntries.length; step++) {
        idx = (idx + delta + flatEntries.length) % flatEntries.length;
        const candidate = flatEntries[idx];
        if (candidate.kind === 'product' || candidate.clickable) {
          setActiveIdx(idx);
          const el = itemRefs.current[idx];
          el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          return;
        }
      }
    },
    [activeIdx, flatEntries],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        moveActive(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        moveActive(-1);
      } else if (e.key === 'Enter' && activeIdx >= 0) {
        e.preventDefault();
        executeEntry(flatEntries[activeIdx]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, moveActive, activeIdx, executeEntry, flatEntries]);

  const handleItemPointerMove = (
    entryIdx: number,
    clickable: boolean,
    clientX: number,
    clientY: number,
  ) => {
    if (!clickable) return;
    const dx = Math.abs(clientX - lastPointerRef.current.x);
    const dy = Math.abs(clientY - lastPointerRef.current.y);
    if (navModeRef.current === 'keyboard' && dx <= 1 && dy <= 1) {
      return;
    }
    lastPointerRef.current = { x: clientX, y: clientY };
    navModeRef.current = 'pointer';
    if (activeIdx !== entryIdx) {
      setActiveIdx(entryIdx);
    }
  };

  if (!open) return null;

  const toolCount = matchedTools.length;

  return (
    <div
      className="ktit-cmd-root ktit-cmd-backdrop fixed inset-0 z-50 flex items-start justify-center p-3 pt-12 sm:p-4 sm:pt-20"
      onMouseDown={backdrop.onMouseDown}
      onClick={backdrop.onClick}
      role="dialog"
      aria-modal="true"
      aria-label="Tìm kiếm nhanh công cụ và sản phẩm số"
    >
      <div className="w-full max-w-xl">
        {/* Thanh nhập tìm kiếm nổi phong cách Lucian #429 — 100% dùng token theo 3 theme */}
        <label className="ktit-cmd-field relative z-10 flex h-12 cursor-text items-center gap-2.5 rounded-[14px] px-3.5">
          <Search
            className="h-[18px] w-[18px] shrink-0"
            style={{ color: 'var(--cmd-accent)' }}
          />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-autocomplete="list"
            value={q}
            onChange={(e) => {
              setStaggerOnOpen(false);
              setQ(e.target.value);
            }}
            placeholder="Tìm công cụ hoặc 50+ sản phẩm số (VD: tiền điện, YouTube, ChatGPT...)"
            autoComplete="off"
            spellCheck={false}
            className="ktit-cmd-input h-full min-w-0 flex-1 bg-transparent text-sm font-medium focus:outline-none sm:text-[14.5px]"
          />

          {q ? (
            <button
              type="button"
              onClick={() => {
                setQ('');
                inputRef.current?.focus();
              }}
              aria-label="Xóa từ khóa"
              className="ktit-cmd-clear grid h-7 w-7 shrink-0 place-items-center rounded-lg transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <kbd
              aria-hidden="true"
              className="ktit-cmd-kbd hidden h-6 shrink-0 place-items-center rounded-[7px] px-2 text-[11px] font-semibold sm:grid"
            >
              {isMac ? '⌘K' : 'Ctrl K'}
            </kbd>
          )}
        </label>

        {/* Bảng kết quả thả xuống bật lò xo + thanh highlight trượt mượt */}
        <div className="ktit-cmd-dd mt-2 overflow-hidden rounded-[14px]">
          <div
            ref={listContainerRef}
            role="listbox"
            className="ktit-cmd-scroll relative max-h-[min(62dvh,calc(100dvh-10.5rem))] overflow-x-hidden overflow-y-auto p-1.5"
          >
            {/* Thanh highlight trượt lò xo */}
            <div
              aria-hidden="true"
              className={`ktit-cmd-pill pointer-events-none absolute left-1.5 right-1.5 top-0 rounded-[10px] ${
                pillStyle.jump ? '' : 'ktit-cmd-pill-animate'
              }`}
              style={{
                transform: `translateY(${pillStyle.top}px)`,
                height: `${pillStyle.height}px`,
                opacity: pillStyle.visible && flatEntries.length > 0 ? 1 : 0,
              }}
            />

            {matchedTools.length > 0 && (
              <div className="relative z-[1]">
                <div
                  className="px-2.5 pb-1 pt-2 text-[10.5px] font-bold uppercase tracking-wider"
                  style={{ color: 'var(--cmd-ink-3)' }}
                >
                  Công cụ &amp; Tiện ích
                </div>
                {matchedTools.map((t, i) => {
                  const Icon = t.icon;
                  const entryIdx = i;
                  const clickable = t.status === 'active' || t.status === 'maintenance';
                  const selected = activeIdx === entryIdx;
                  return (
                    <button
                      key={t.slug}
                      ref={(el) => {
                        itemRefs.current[entryIdx] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      disabled={!clickable}
                      onPointerMove={(e) =>
                        handleItemPointerMove(entryIdx, clickable, e.clientX, e.clientY)
                      }
                      onClick={() => executeEntry(flatEntries[entryIdx])}
                      style={
                        staggerOnOpen ? { animationDelay: `${Math.min(i, 8) * 26}ms` } : undefined
                      }
                      className={`${
                        staggerOnOpen ? 'ktit-cmd-row ' : ''
                      }ktit-cmd-item relative flex w-full min-w-0 items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50`}
                    >
                      <span
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px]"
                        style={{
                          background: `${t.accent}22`,
                          color: t.accent,
                          boxShadow: `inset 0 0 0 1px ${t.accent}33`,
                        }}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-semibold">
                          {renderHighlighted(t.title, q)}
                        </span>
                        <span
                          className="block truncate text-[11.5px]"
                          style={{ color: 'var(--cmd-ink-3)' }}
                        >
                          {t.description}
                        </span>
                      </span>

                      {t.status === 'maintenance' ? (
                        <span className="shrink-0 rounded-full border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-300">
                          Bảo trì
                        </span>
                      ) : t.status !== 'active' ? (
                        <span className="ktit-cmd-kbd shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold">
                          Sắp mở
                        </span>
                      ) : (
                        <span
                          aria-hidden="true"
                          className={`ktit-cmd-enter grid h-5 w-5 shrink-0 place-items-center rounded-md text-[11px] font-bold ${
                            selected ? 'scale-100 opacity-100' : 'scale-[0.6] opacity-0'
                          }`}
                        >
                          ↵
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {matchedProducts.length > 0 && (
              <div className={`relative z-[1] ${matchedTools.length > 0 ? 'mt-1.5' : ''}`}>
                <div
                  className="px-2.5 pb-1 pt-2 text-[10.5px] font-bold uppercase tracking-wider"
                  style={{ color: 'var(--cmd-ink-3)' }}
                >
                  {q.trim() ? 'Sản phẩm số khớp từ khóa (mở riêng gói)' : 'Gói sản phẩm tiêu biểu'}
                </div>
                {matchedProducts.map((p, i) => {
                  const entryIdx = toolCount + i;
                  const selected = activeIdx === entryIdx;
                  return (
                    <button
                      key={p.stt}
                      ref={(el) => {
                        itemRefs.current[entryIdx] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onPointerMove={(e) =>
                        handleItemPointerMove(entryIdx, true, e.clientX, e.clientY)
                      }
                      onClick={() => executeEntry(flatEntries[entryIdx])}
                      style={
                        staggerOnOpen
                          ? { animationDelay: `${Math.min(toolCount + i, 10) * 26}ms` }
                          : undefined
                      }
                      className={`${
                        staggerOnOpen ? 'ktit-cmd-row ' : ''
                      }ktit-cmd-item relative flex w-full min-w-0 items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left transition-colors`}
                    >
                      <span
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px]"
                        style={{
                          background: 'var(--cmd-prod-ic-bg)',
                          color: 'var(--cmd-prod-ic-ink)',
                        }}
                      >
                        <ShoppingBag className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-semibold">
                          {renderHighlighted(p.name, q)}{' '}
                          <span
                            className="text-[11.5px] font-medium"
                            style={{ color: 'var(--cmd-ink-3)' }}
                          >
                            · {p.duration}
                          </span>
                        </span>
                        <span
                          className="block truncate text-[11.5px]"
                          style={{ color: 'var(--cmd-ink-3)' }}
                        >
                          {p.type}
                        </span>
                      </span>

                      <span
                        className="num shrink-0 whitespace-nowrap text-xs font-extrabold"
                        style={{ color: 'var(--cmd-price)' }}
                      >
                        {p.price === null ? (p.priceLabel ?? 'Liên hệ') : `${formatInt(p.price)} đ`}
                      </span>

                      <span
                        aria-hidden="true"
                        className={`ktit-cmd-enter hidden h-5 w-5 shrink-0 place-items-center rounded-md text-[11px] font-bold sm:grid ${
                          selected ? 'scale-100 opacity-100' : 'scale-[0.6] opacity-0'
                        }`}
                      >
                        ↵
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {flatEntries.length === 0 && (
              <div
                className="py-10 text-center text-xs font-medium"
                style={{ color: 'var(--cmd-ink-3)' }}
              >
                Không tìm thấy công cụ hay sản phẩm nào khớp &ldquo;{q}&rdquo;.
              </div>
            )}
          </div>

          {/* Thanh gợi ý phím tắt gọn ở đáy */}
          <div className="ktit-cmd-footer flex items-center justify-between gap-2 px-3.5 py-2 text-[11px]">
            <span className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <kbd className="ktit-cmd-kbd rounded px-1.5 py-0.5 font-mono text-[10px] font-bold">
                  ↑↓
                </kbd>
                di chuyển
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="ktit-cmd-kbd rounded px-1.5 py-0.5 font-mono text-[10px] font-bold">
                  ↵
                </kbd>
                mở nhanh
              </span>
            </span>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 font-semibold transition-opacity hover:opacity-100"
            >
              <kbd className="ktit-cmd-kbd rounded px-1.5 py-0.5 font-mono text-[10px] font-bold">
                Esc
              </kbd>
              đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
