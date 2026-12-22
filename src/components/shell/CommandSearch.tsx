import { ArrowRight, Search, ShoppingBag, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PRODUCT_CATEGORIES } from '../../data/products';
import { useRemoteConfig } from '../../hooks/useRemoteConfig';
import { useSheetProducts } from '../../hooks/useSheetProducts';
import { formatInt } from '../../lib/format';

interface Props {
  open: boolean;
  onClose: () => void;
}

export function CommandSearch({ open, onClose }: Props) {
  const { products } = useSheetProducts();
  const { visibleTools } = useRemoteConfig();
  const [q, setQ] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    setQ('');
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(focusTimer);
    };
  }, [open]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const matchedTools = useMemo(() => {
    const kw = q.trim().toLowerCase();
    if (!kw) return visibleTools.filter((t) => t.status === 'active');
    return visibleTools.filter((t) =>
      `${t.title} ${t.description} ${t.keywords}`.toLowerCase().includes(kw),
    );
  }, [q, visibleTools]);

  const matchedProducts = useMemo(() => {
    const kw = q.trim().toLowerCase();
    if (!kw) return products.slice(0, 5);
    return products
      .filter((p) =>
        `${p.name} ${p.type} ${p.duration} ${PRODUCT_CATEGORIES[p.category].label}`.toLowerCase().includes(kw),
      )
      .slice(0, 8);
  }, [q, products]);

  if (!open) return null;

  const go = (path: string) => {
    onClose();
    navigate(path);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/50 p-4 pt-16 backdrop-blur-sm sm:pt-24" onClick={onClose}>
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-gray-800 dark:bg-gray-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5 dark:border-gray-800">
          <Search className="h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
          <input
            ref={inputRef}
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm công cụ hoặc 50+ sản phẩm số (VD: tiền điện, ChatGPT, Canva, Duolingo...)"
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-gray-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[65vh] space-y-4 overflow-y-auto p-4">
          {matchedTools.length > 0 && (
            <div>
              <div className="mb-2 px-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Công cụ &amp; Tiện ích
              </div>
              <ul className="space-y-1">
                {matchedTools.map((t) => {
                  const Icon = t.icon;
                  const clickable = t.status === 'active' || t.status === 'maintenance';
                  return (
                    <li key={t.slug}>
                      <button
                        type="button"
                        disabled={!clickable}
                        onClick={() => {
                          if (!clickable) return;
                          if (t.externalUrl && t.status === 'active') {
                            onClose();
                            window.open(t.externalUrl, '_blank', 'noopener,noreferrer');
                          } else {
                            go(`/${t.slug}`);
                          }
                        }}
                        className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-55 dark:hover:bg-gray-800"
                      >
                        <span className="flex items-center gap-3">
                          <span
                            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl"
                            style={{ background: `${t.accent}1A`, color: t.accent }}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <span>
                            <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">
                              {t.title}
                            </span>
                            <span className="block line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                              {t.description}
                            </span>
                          </span>
                        </span>
                        {t.status === 'active' ? (
                          <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
                        ) : t.status === 'maintenance' ? (
                          <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                            Bảo trì
                          </span>
                        ) : (
                          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-gray-800">
                            Sắp mở
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {matchedProducts.length > 0 && (
            <div>
              <div className="mb-2 px-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {q.trim() ? 'Sản phẩm số khớp từ khóa (Live Sheet)' : 'Gói sản phẩm tiêu biểu'}
              </div>
              <ul className="space-y-1">
                {matchedProducts.map((p) => (
                  <li key={p.stt}>
                    <button
                      type="button"
                      onClick={() => go('/bang-gia')}
                      className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-slate-50 dark:hover:bg-gray-800"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                          <ShoppingBag className="h-4 w-4" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                            #{p.stt} {p.name} · <span className="text-xs text-slate-500">{p.duration}</span>
                          </span>
                          <span className="block truncate text-xs text-slate-400">{p.type}</span>
                        </span>
                      </span>
                      <span className="num shrink-0 text-sm font-bold text-red-600 dark:text-red-400">
                        {p.price === null ? (p.priceLabel ?? 'Liên hệ') : `${formatInt(p.price)} đ`}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {matchedTools.length === 0 && matchedProducts.length === 0 && (
            <p className="py-8 text-center text-sm text-slate-500">Không tìm thấy công cụ hay sản phẩm nào cho “{q}”.</p>
          )}
        </div>
      </div>
    </div>
  );
}
