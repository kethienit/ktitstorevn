import { Plus, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useBackdropClose } from '../../hooks/useBackdropClose';
import { parseEditablePrice } from '../lib/pricingAdminLogic';
import type { PricingProductGroup } from '../types';

export interface AddVariantDraft {
  duration: string;
  priceText: string;
  warranty: string;
  showSavings: boolean;
}

interface Props {
  group: PricingProductGroup;
  saving: boolean;
  initialDraft?: AddVariantDraft | null;
  onDraftChange?: (draft: AddVariantDraft) => void;
  onSubmit: (payload: {
    duration: string;
    priceText: string;
    warranty: string;
    showSavings: boolean;
  }) => void;
  /** Đóng tạm (click nền tối / Esc): giữ lại bản nháp */
  onClose: () => void;
  /** Hủy bỏ hoàn toàn (bấm × / Hủy): xóa bản nháp và đóng */
  onCancel: () => void;
}

export function hasAddVariantDraftContent(draft: AddVariantDraft | null | undefined): boolean {
  if (!draft) return false;
  return (
    draft.duration.trim() !== '6 THÁNG' ||
    Boolean(draft.priceText.trim()) ||
    draft.warranty.trim() !== 'FULL-TIME' ||
    draft.showSavings
  );
}

export function AddVariantDialog({
  group,
  saving,
  initialDraft,
  onDraftChange,
  onSubmit,
  onClose,
  onCancel,
}: Props) {
  const [duration, setDuration] = useState(initialDraft?.duration ?? '6 THÁNG');
  const [priceText, setPriceText] = useState(initialDraft?.priceText ?? '');
  const [warranty, setWarranty] = useState(initialDraft?.warranty ?? 'FULL-TIME');
  const [showSavings, setShowSavings] = useState(initialDraft?.showSavings ?? false);
  const restoredFromDraft = hasAddVariantDraftContent(initialDraft);
  const backdrop = useBackdropClose(onClose, saving);
  const onDraftChangeRef = useRef(onDraftChange);
  onDraftChangeRef.current = onDraftChange;

  const parsedPrice = parseEditablePrice(priceText);

  useEffect(() => {
    onDraftChangeRef.current?.({ duration, priceText, warranty, showSavings });
  }, [duration, priceText, warranty, showSavings]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose, saving]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (saving || !duration.trim()) return;
    onSubmit({
      duration: duration.trim(),
      priceText: priceText.trim(),
      warranty: warranty.trim() || 'FULL-TIME',
      showSavings,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={backdrop.onMouseDown}
      onClick={backdrop.onClick}
      role="dialog"
      aria-modal="true"
      aria-label={`Thêm kỳ hạn cho ${group.name}`}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/15 dark:bg-zinc-900"
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-white/10">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                Thêm kỳ hạn mới
              </h3>
              {restoredFromDraft && (
                <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:border-amber-400/40 dark:bg-amber-500/15 dark:text-amber-300">
                  Đang giữ bản nháp
                </span>
              )}
            </div>
            <p className="truncate text-[11px] text-slate-500 dark:text-zinc-400">
              {group.name} · {group.type}
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            aria-label="Đóng và xóa bản nháp"
            title="Đóng và xóa bản nháp"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3.5 p-4 text-xs">
          <div>
            <label className="mb-1 block font-bold text-slate-700 dark:text-zinc-200">
              Thời hạn <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              autoFocus
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              placeholder="VD: 3 THÁNG, 6 THÁNG, 12 THÁNG, Vĩnh viễn"
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none dark:border-white/15 dark:bg-white/[0.05] dark:text-white dark:focus:border-cyan-400"
            />
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {['1 THÁNG', '3 THÁNG', '6 THÁNG', '12 THÁNG', 'Vĩnh viễn'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDuration(preset)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:border-blue-400 hover:text-blue-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:border-cyan-400/50 dark:hover:text-cyan-300"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block font-bold text-slate-700 dark:text-zinc-200">
              Giá bán (để trống nếu chưa điền, hoặc gõ &ldquo;Liên hệ&rdquo;)
            </label>
            <input
              type="text"
              value={priceText}
              onChange={(e) => setPriceText(e.target.value)}
              placeholder="VD: 250000 hoặc 250.000 hoặc Liên hệ"
              className="num h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-900 focus:border-blue-500 focus:outline-none dark:border-white/15 dark:bg-white/[0.05] dark:text-white dark:focus:border-cyan-400"
            />
            <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
              Hiển thị trên web: <strong className="text-slate-800 dark:text-cyan-300">{parsedPrice.preview}</strong>
            </p>
          </div>

          <div>
            <label className="mb-1 block font-bold text-slate-700 dark:text-zinc-200">
              Thời hạn bảo hành
            </label>
            <input
              type="text"
              value={warranty}
              onChange={(e) => setWarranty(e.target.value)}
              placeholder="FULL-TIME"
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none dark:border-white/15 dark:bg-white/[0.05] dark:text-white dark:focus:border-cyan-400"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5 dark:border-white/10 dark:bg-white/[0.03]">
            <input
              type="checkbox"
              checked={showSavings}
              onChange={(e) => setShowSavings(e.target.checked)}
              className="h-4 w-4 rounded accent-blue-600 dark:accent-cyan-500"
            />
            <span className="font-semibold text-slate-700 dark:text-zinc-200">
              Bật hiển thị Giá/tháng &amp; Tiết kiệm X% (cột I)
            </span>
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-4 py-3 dark:border-white/10">
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="h-10 rounded-xl border border-slate-200 px-4 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/[0.06]"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={saving || !duration.trim()}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 dark:bg-gradient-to-r dark:from-cyan-500 dark:to-teal-500 dark:text-slate-950"
          >
            <Plus className="h-4 w-4" />
            {saving ? 'Đang chèn dòng...' : 'Thêm vào Sheet'}
          </button>
        </div>
      </form>
    </div>
  );
}
