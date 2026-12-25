import { Eye, EyeOff, PackagePlus, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useBackdropClose } from '../../hooks/useBackdropClose';
import { parseEditablePrice } from '../lib/pricingAdminLogic';
import type { NewProductVariantInput } from '../types';

export interface AddProductDraft {
  name: string;
  type: string;
  note: string;
  visible: boolean;
  variants: NewProductVariantInput[];
}

interface Props {
  saving: boolean;
  initialDraft?: AddProductDraft | null;
  onDraftChange?: (draft: AddProductDraft) => void;
  onSubmit: (payload: {
    name: string;
    type: string;
    note: string;
    visible: boolean;
    variants: NewProductVariantInput[];
  }) => void;
  /** Đóng tạm (click nền tối / Esc): giữ lại bản nháp */
  onClose: () => void;
  /** Hủy bỏ hoàn toàn (bấm × / Hủy): xóa bản nháp và đóng */
  onCancel: () => void;
}

const TYPE_PRESETS = ['Nâng Cấp Chính Chủ', 'Cấp Tài Khoản', 'Family', 'Cá nhân Chính Chủ'];
const DURATION_PRESETS = ['1 THÁNG', '3 THÁNG', '6 THÁNG', '12 THÁNG', 'Vĩnh viễn'];

export function hasAddProductDraftContent(draft: AddProductDraft | null): boolean {
  if (!draft) return false;
  if (draft.name.trim() || draft.note.trim()) return true;
  if (draft.type.trim() !== 'Nâng Cấp Chính Chủ' || !draft.visible) return true;
  if (draft.variants.length > 1) return true;
  const first = draft.variants[0];
  if (!first) return false;
  return (
    first.duration.trim() !== '1 THÁNG' ||
    Boolean(first.priceText.trim()) ||
    first.warranty.trim() !== 'FULL-TIME' ||
    first.showSavings
  );
}

export function AddProductDialog({
  saving,
  initialDraft,
  onDraftChange,
  onSubmit,
  onClose,
  onCancel,
}: Props) {
  const [name, setName] = useState(initialDraft?.name ?? '');
  const [type, setType] = useState(initialDraft?.type ?? 'Nâng Cấp Chính Chủ');
  const [note, setNote] = useState(initialDraft?.note ?? '');
  const [visible, setVisible] = useState(initialDraft?.visible ?? true);
  const [variants, setVariants] = useState<NewProductVariantInput[]>(
    initialDraft?.variants?.length
      ? initialDraft.variants
      : [{ duration: '1 THÁNG', priceText: '', warranty: 'FULL-TIME', showSavings: false }],
  );
  const restoredFromDraft = hasAddProductDraftContent(initialDraft ?? null);
  const backdrop = useBackdropClose(onClose, saving);
  const onDraftChangeRef = useRef(onDraftChange);
  onDraftChangeRef.current = onDraftChange;

  useEffect(() => {
    onDraftChangeRef.current?.({ name, type, note, visible, variants });
  }, [name, type, note, visible, variants]);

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

  const updateVariant = (idx: number, patch: Partial<NewProductVariantInput>) => {
    setVariants((prev) => prev.map((v, i) => (i === idx ? { ...v, ...patch } : v)));
  };

  const addVariantRow = () => {
    const nextDur =
      variants.length === 1
        ? '6 THÁNG'
        : variants.length === 2
          ? '12 THÁNG'
          : '12 THÁNG';
    setVariants((prev) => [
      ...prev,
      { duration: nextDur, priceText: '', warranty: 'FULL-TIME', showSavings: false },
    ]);
  };

  const removeVariantRow = (idx: number) => {
    setVariants((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  };

  const canSubmit =
    name.trim().length > 0 && variants.length > 0 && variants.every((v) => v.duration.trim().length > 0);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (saving || !canSubmit) return;
    onSubmit({
      name: name.trim(),
      type: type.trim(),
      note: note.trim(),
      visible,
      variants: variants.map((v) => ({
        duration: v.duration.trim(),
        priceText: v.priceText.trim(),
        warranty: v.warranty.trim() || 'FULL-TIME',
        showSavings: v.showSavings,
      })),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={backdrop.onMouseDown}
      onClick={backdrop.onClick}
      role="dialog"
      aria-modal="true"
      aria-label="Thêm sản phẩm mới vào bảng giá"
    >
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/15 dark:bg-zinc-900"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-blue-600 dark:bg-cyan-500/15 dark:text-cyan-300">
              <PackagePlus className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Thêm sản phẩm mới
                </h3>
                {restoredFromDraft && (
                  <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:border-amber-400/40 dark:bg-amber-500/15 dark:text-amber-300">
                    Đang giữ bản nháp
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                Tự điền vào dòng trống tiếp theo trên tab Bảng Giá &amp; tự gộp ô khi có nhiều kỳ hạn
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            aria-label="Đóng và xóa bản nháp"
            title="Đóng và xóa bản nháp"
            className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 text-xs">
          {/* Thông tin chung */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-bold text-slate-700 dark:text-zinc-200">
                Tên sản phẩm <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Perplexity Pro Chính Chủ"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-900 focus:border-blue-500 focus:outline-none dark:border-white/15 dark:bg-white/[0.05] dark:text-white dark:focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700 dark:text-zinc-200">
                Loại hình nâng cấp
              </label>
              <input
                type="text"
                value={type}
                onChange={(e) => setType(e.target.value)}
                placeholder="VD: Nâng Cấp Chính Chủ"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none dark:border-white/15 dark:bg-white/[0.05] dark:text-white dark:focus:border-cyan-400"
              />
              <div className="mt-1.5 flex flex-wrap gap-1">
                {TYPE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setType(preset)}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:border-blue-400 hover:text-blue-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:border-cyan-400/50 dark:hover:text-cyan-300"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block font-bold text-slate-700 dark:text-zinc-200">
                Ghi chú bàn giao
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="VD: Gửi Gmail chính chủ, không cần mật khẩu"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-blue-500 focus:outline-none dark:border-white/15 dark:bg-white/[0.05] dark:text-white dark:focus:border-cyan-400"
              />
              <button
                type="button"
                onClick={() => setVisible((v) => !v)}
                className={`mt-2 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                  visible
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                    : 'border-slate-300 bg-slate-100 text-slate-600 dark:border-white/15 dark:bg-white/[0.06] dark:text-zinc-400'
                }`}
              >
                {visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                {visible ? 'Hiện ngay trên /bang-gia' : 'Lưu ở trạng thái Ẩn'}
              </button>
            </div>
          </div>

          {/* Danh sách kỳ hạn */}
          <div className="space-y-2.5 border-t border-slate-200 pt-3.5 dark:border-white/10">
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-extrabold text-slate-900 dark:text-white">
                Các kỳ hạn ({variants.length})
              </h4>
              <button
                type="button"
                onClick={addVariantRow}
                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100 dark:border-cyan-500/35 dark:bg-cyan-500/10 dark:text-cyan-200"
              >
                <Plus className="h-3.5 w-3.5" />
                Thêm dòng kỳ hạn
              </button>
            </div>

            <div className="space-y-2">
              {variants.map((v, idx) => {
                const parsed = parseEditablePrice(v.priceText);
                return (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3 dark:border-white/10 dark:bg-white/[0.03]"
                  >
                    <div className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
                      <div>
                        <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                          Thời hạn *
                        </label>
                        <input
                          type="text"
                          required
                          value={v.duration}
                          onChange={(e) => updateVariant(idx, { duration: e.target.value })}
                          placeholder="1 THÁNG"
                          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-bold text-slate-900 focus:border-blue-500 focus:outline-none dark:border-white/15 dark:bg-white/[0.05] dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                          Giá bán ({parsed.preview})
                        </label>
                        <input
                          type="text"
                          value={v.priceText}
                          onChange={(e) => updateVariant(idx, { priceText: e.target.value })}
                          placeholder="150000 hoặc Liên hệ"
                          className="num h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-extrabold text-slate-900 focus:border-blue-500 focus:outline-none dark:border-white/15 dark:bg-white/[0.05] dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-[10px] font-bold uppercase text-slate-400">
                          Bảo hành
                        </label>
                        <input
                          type="text"
                          value={v.warranty}
                          onChange={(e) => updateVariant(idx, { warranty: e.target.value })}
                          placeholder="FULL-TIME"
                          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none dark:border-white/15 dark:bg-white/[0.05] dark:text-white"
                        />
                      </div>

                      <div className="flex items-end justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={variants.length <= 1}
                          onClick={() => removeVariantRow(idx)}
                          title="Xóa dòng này"
                          className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-400 hover:border-rose-300 hover:text-rose-600 disabled:opacity-35 dark:border-white/10 dark:bg-white/[0.05]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1">
                        {DURATION_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => updateVariant(idx, { duration: preset })}
                            className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 hover:border-blue-400 hover:text-blue-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-400"
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-zinc-300">
                        <input
                          type="checkbox"
                          checked={v.showSavings}
                          onChange={(e) => updateVariant(idx, { showSavings: e.target.checked })}
                          className="h-3.5 w-3.5 rounded accent-blue-600 dark:accent-cyan-500"
                        />
                        Bật Tiết kiệm (cột I)
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-200 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-white/10">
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
            disabled={saving || !canSubmit}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-extrabold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 dark:bg-gradient-to-r dark:from-cyan-500 dark:to-teal-500 dark:text-slate-950"
          >
            <PackagePlus className="h-4 w-4" />
            {saving ? 'Đang thêm lên Sheet...' : 'Thêm sản phẩm'}
          </button>
        </div>
      </form>
    </div>
  );
}
