import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Link2,
  Percent,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatInt } from '../../../../lib/format';
import { BrandLogo } from '../../../pricing/components/BrandLogo';
import {
  computeDraftSavingsPreview,
  parseEditablePrice,
  resolveDraftRow,
} from '../lib/pricingAdminLogic';
import type { PricingProductGroup, PricingRowPatch, PricingSheetRow } from '../types';

interface Props {
  group: PricingProductGroup;
  drafts: Record<number, PricingRowPatch>;
  isCyber: boolean;
  busy: boolean;
  readOnly?: boolean;
  onPatchRow: (stt: number, patch: Partial<PricingRowPatch>) => void;
  onPatchGroup: (group: PricingProductGroup, patch: Partial<PricingRowPatch>) => void;
  onRequestAddVariant: (group: PricingProductGroup) => void;
  onRequestDeleteVariant: (row: PricingSheetRow) => void;
  onToast: (msg: string) => void;
}

const DIRTY_INPUT_CLS =
  'border-amber-400 bg-amber-50/80 ring-1 ring-amber-300/60 dark:border-amber-400/70 dark:bg-amber-500/15 dark:ring-amber-400/30';

export function ProductEditCard({
  group,
  drafts,
  isCyber,
  busy,
  readOnly = false,
  onPatchRow,
  onPatchGroup,
  onRequestAddVariant,
  onRequestDeleteVariant,
  onToast,
}: Props) {
  const [metaExpanded, setMetaExpanded] = useState(false);

  const firstRow = group.variants[0];
  const firstDraft = drafts[firstRow.stt];

  const effectiveName = firstDraft?.name !== undefined ? firstDraft.name : group.name;
  const effectiveType = firstDraft?.type !== undefined ? firstDraft.type : group.type;
  const effectiveNote = firstDraft?.note !== undefined ? firstDraft.note : group.note;
  const effectiveVisible =
    firstDraft?.visible !== undefined ? firstDraft.visible : group.visible;

  const nameDirty = firstDraft?.name !== undefined && firstDraft.name.trim() !== group.name.trim();
  const typeDirty = firstDraft?.type !== undefined && firstDraft.type.trim() !== group.type.trim();
  const noteDirty = firstDraft?.note !== undefined && firstDraft.note.trim() !== group.note.trim();
  const visDirty = firstDraft?.visible !== undefined && firstDraft.visible !== group.visible;

  const resolvedVariants = useMemo(
    () => group.variants.map((v) => resolveDraftRow(v, drafts[v.stt])),
    [group.variants, drafts],
  );

  const hasAnyDirty = useMemo(() => {
    if (nameDirty || typeDirty || noteDirty || visDirty) return true;
    return group.variants.some((v) => {
      const d = drafts[v.stt];
      if (!d) return false;
      if (d.duration !== undefined && d.duration.trim() !== v.duration.trim()) return true;
      if (d.warranty !== undefined && d.warranty.trim() !== v.warranty.trim()) return true;
      if (d.showSavings !== undefined && d.showSavings !== v.showSavings) return true;
      if (d.featured !== undefined && d.featured !== v.featured) return true;
      if (d.priceText !== undefined) {
        const oldComp = v.price !== null ? String(v.price) : v.priceText.trim();
        const newComp = parseEditablePrice(d.priceText).comparable;
        if (newComp !== oldComp) return true;
      }
      return false;
    });
  }, [drafts, group.variants, nameDirty, noteDirty, typeDirty, visDirty]);

  const baseInputCls = isCyber
    ? 'border-white/10 bg-white/[0.04] text-zinc-100 placeholder:text-zinc-500 focus:border-cyan-400/60 focus:outline-none'
    : 'border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:focus:border-cyan-400';

  return (
    <section
      className={`rounded-2xl border transition-all ${
        hasAnyDirty
          ? 'border-amber-400/80 bg-white shadow-md dark:border-amber-400/50 dark:bg-zinc-900/95'
          : !effectiveVisible
            ? 'border-dashed border-slate-300 bg-slate-50/70 opacity-85 dark:border-white/15 dark:bg-white/[0.02]'
            : isCyber
              ? 'cyber-pricing-card border-white/10'
              : 'border-slate-200/90 bg-white shadow-sm dark:border-white/10 dark:bg-zinc-900/80'
      }`}
    >
      {/* Header cụm sản phẩm */}
      <div className="flex flex-col gap-3 border-b border-slate-200/80 p-3.5 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <BrandLogo brand={group.brand} isCyber={isCyber} />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={effectiveName}
                readOnly={readOnly}
                disabled={readOnly}
                onChange={(e) => onPatchGroup(group, { name: e.target.value })}
                aria-label="Tên sản phẩm"
                className={`h-9 min-w-[200px] flex-1 rounded-xl border px-2.5 text-sm font-extrabold transition disabled:cursor-default disabled:opacity-90 ${
                  nameDirty ? DIRTY_INPUT_CLS : baseInputCls
                }`}
              />
              {!effectiveVisible && (
                <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-white/10 dark:text-zinc-300">
                  Đang ẩn
                </span>
              )}
              {hasAnyDirty && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                  Chưa lưu
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-zinc-400">
              <span className="truncate font-semibold">{effectiveType || '(chưa có loại)'}</span>
              <span>·</span>
              <span className="num">
                {group.variants.length} kỳ hạn (hàng {group.nameSpan[0]}
                {group.nameSpan[1] > group.nameSpan[0] ? `–${group.nameSpan[1]}` : ''})
              </span>
              <button
                type="button"
                onClick={() => setMetaExpanded((v) => !v)}
                className="ktit-admin-accent-link inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-bold text-blue-600 hover:bg-blue-50 dark:text-cyan-300 dark:hover:bg-cyan-500/10"
              >
                {metaExpanded ? (
                  <>
                    Ẩn Loại / Ghi chú
                    <ChevronUp className="h-3 w-3" />
                  </>
                ) : (
                  <>
                    {readOnly ? 'Xem Loại / Ghi chú' : 'Sửa Loại / Ghi chú'}
                    {(typeDirty || noteDirty) && ' •'}
                    <ChevronDown className="h-3 w-3" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Nút Ẩn/Hiện (Cột H) + Thêm kỳ hạn */}
        <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
          <button
            type="button"
            disabled={busy || readOnly}
            onClick={() => onPatchGroup(group, { visible: !effectiveVisible })}
            aria-pressed={effectiveVisible}
            title={readOnly ? 'Trạng thái hiển thị (chỉ xem)' : 'Bật/tắt Ẩn/Hiện sản phẩm (cột H)'}
            className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition disabled:cursor-default disabled:opacity-80 ${
              visDirty ? 'ring-2 ring-amber-400/70 ' : ''
            }${
              effectiveVisible
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                : 'border-slate-300 bg-slate-100 text-slate-600 hover:bg-slate-200 dark:border-white/15 dark:bg-white/[0.06] dark:text-zinc-400'
            }`}
          >
            {effectiveVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            <span>{effectiveVisible ? 'Đang hiện' : 'Đang ẩn'}</span>
          </button>

          {!readOnly && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onRequestAddVariant(group)}
              title="Thêm dòng kỳ hạn mới cho sản phẩm này"
              className={
                isCyber
                  ? 'inline-flex h-10 items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/10 px-3 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/20 disabled:opacity-50'
                  : 'ktit-admin-accent-btn inline-flex h-10 items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 text-xs font-bold text-blue-700 transition hover:bg-blue-100 disabled:opacity-50 dark:border-cyan-500/35 dark:bg-cyan-500/10 dark:text-cyan-200'
              }
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Kỳ hạn</span>
            </button>
          )}
        </div>
      </div>

      {/* Khu vực mở rộng: Sửa Loại (Cột C) & Ghi chú (Cột G) */}
      {metaExpanded && (
        <div className="grid gap-3 border-b border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-white/10 dark:bg-white/[0.02] sm:grid-cols-2 sm:px-4">
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="text-[11px] font-bold text-slate-600 dark:text-zinc-300">
                Loại hình nâng cấp (cột C)
              </label>
              {group.sharedType && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                  <Link2 className="h-2.5 w-2.5" />
                  Gộp chung hàng {group.typeSpan[0]}–{group.typeSpan[1]}
                </span>
              )}
            </div>
            <input
              type="text"
              value={effectiveType}
              readOnly={readOnly}
              disabled={readOnly}
              onChange={(e) => onPatchGroup(group, { type: e.target.value })}
              className={`h-9 w-full rounded-xl border px-3 text-xs font-semibold transition disabled:cursor-default disabled:opacity-85 ${
                typeDirty ? DIRTY_INPUT_CLS : baseInputCls
              }`}
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="text-[11px] font-bold text-slate-600 dark:text-zinc-300">
                Ghi chú bàn giao (cột G)
              </label>
              {group.sharedNote && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                  <Link2 className="h-2.5 w-2.5" />
                  Gộp chung hàng {group.noteSpan[0]}–{group.noteSpan[1]}
                </span>
              )}
            </div>
            <input
              type="text"
              value={effectiveNote}
              readOnly={readOnly}
              disabled={readOnly}
              onChange={(e) => onPatchGroup(group, { note: e.target.value })}
              className={`h-9 w-full rounded-xl border px-3 text-xs font-medium transition disabled:cursor-default disabled:opacity-80 ${
                noteDirty ? DIRTY_INPUT_CLS : baseInputCls
              }`}
            />
          </div>
        </div>
      )}

      {/* Danh sách các dòng kỳ hạn (sửa tại chỗ) */}
      <div className="divide-y divide-slate-100 dark:divide-white/[0.06]">
        {group.variants.map((row, idx) => {
          const d = drafts[row.stt];
          const resolved = resolvedVariants[idx];

          const durVal = d?.duration !== undefined ? d.duration : row.duration;
          const priceVal = d?.priceText !== undefined ? d.priceText : row.priceText;
          const warVal = d?.warranty !== undefined ? d.warranty : row.warranty;
          const savVal = d?.showSavings !== undefined ? d.showSavings : row.showSavings;
          const featVal = d?.featured !== undefined ? d.featured : row.featured;

          const durDirty = d?.duration !== undefined && d.duration.trim() !== row.duration.trim();
          const oldPriceComp = row.price !== null ? String(row.price) : row.priceText.trim();
          const parsedPrice = parseEditablePrice(priceVal);
          const priceDirty = d?.priceText !== undefined && parsedPrice.comparable !== oldPriceComp;
          const warDirty = d?.warranty !== undefined && d.warranty.trim() !== row.warranty.trim();
          const savDirty = d?.showSavings !== undefined && d.showSavings !== row.showSavings;
          const featDirty = d?.featured !== undefined && d.featured !== row.featured;

          const savingsPreview = savVal
            ? computeDraftSavingsPreview(resolved, resolvedVariants)
            : null;
          const canDelete = group.variants.length > 1;

          return (
            <div
              key={row.stt}
              className="grid grid-cols-1 gap-2.5 px-3.5 py-3 sm:grid-cols-[44px_minmax(115px,1fr)_minmax(150px,1.25fr)_minmax(115px,1fr)_auto] sm:items-start sm:gap-2.5 sm:px-4"
            >
              {/* STT */}
              <div className="flex items-center justify-between sm:block sm:pt-2">
                <span className="num inline-flex rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-500 dark:bg-white/[0.06] dark:text-zinc-400">
                  #{row.stt}
                </span>
                <span className="text-[11px] text-slate-400 sm:hidden">Hàng {row.row}</span>
              </div>

              {/* Thời hạn (cột D) */}
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-400 sm:hidden">
                  Thời hạn
                </label>
                <input
                  type="text"
                  value={durVal}
                  readOnly={readOnly}
                  disabled={readOnly}
                  onChange={(e) => onPatchRow(row.stt, { duration: e.target.value })}
                  placeholder="VD: 12 THÁNG"
                  aria-label={`Thời hạn gói #${row.stt}`}
                  className={`h-10 w-full rounded-xl border px-3 text-xs font-bold transition disabled:cursor-default disabled:opacity-85 ${
                    durDirty ? DIRTY_INPUT_CLS : baseInputCls
                  }`}
                />
              </div>

              {/* Giá bán (cột E) + Xem trước định dạng + Xem trước Tiết kiệm X% */}
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-400 sm:hidden">
                  Giá bán
                </label>
                <input
                  type="text"
                  value={priceVal}
                  readOnly={readOnly}
                  disabled={readOnly}
                  onChange={(e) => onPatchRow(row.stt, { priceText: e.target.value })}
                  placeholder="VD: 250000 hoặc Liên hệ"
                  aria-label={`Giá bán gói #${row.stt}`}
                  className={`num h-10 w-full rounded-xl border px-3 text-xs font-extrabold transition disabled:cursor-default disabled:opacity-85 ${
                    priceDirty
                      ? DIRTY_INPUT_CLS
                      : parsedPrice.kind === 'empty'
                        ? 'border-rose-300 bg-rose-50/60 text-rose-700 placeholder:text-rose-400 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300'
                        : baseInputCls
                  }`}
                />
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span
                    className={`num font-semibold ${
                      parsedPrice.kind === 'empty'
                        ? 'text-rose-500 dark:text-rose-400'
                        : 'text-slate-500 dark:text-zinc-400'
                    }`}
                  >
                    {parsedPrice.preview}
                  </span>
                  {savingsPreview && (
                    <>
                      <span className="num text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                        (~{formatInt(savingsPreview.perMonth)}đ/th)
                      </span>
                      {savingsPreview.savedPct >= 2 && (
                        <span className="num rounded-full bg-emerald-100 px-1.5 py-0.2 text-[10px] font-extrabold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                          -{savingsPreview.savedPct}%
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Bảo hành (cột F) */}
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-400 sm:hidden">
                  Bảo hành
                </label>
                <input
                  type="text"
                  value={warVal}
                  readOnly={readOnly}
                  disabled={readOnly}
                  onChange={(e) => onPatchRow(row.stt, { warranty: e.target.value })}
                  placeholder="FULL-TIME"
                  aria-label={`Bảo hành gói #${row.stt}`}
                  className={`h-10 w-full rounded-xl border px-3 text-xs font-semibold transition disabled:cursor-default disabled:opacity-85 ${
                    warDirty ? DIRTY_INPUT_CLS : baseInputCls
                  }`}
                />
              </div>

              {/* Cột I (Tiết kiệm) + Cột J (Gói tiêu biểu) + Nút xóa kỳ hạn */}
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  disabled={busy || readOnly}
                  onClick={() => {
                    const next = !savVal;
                    onPatchRow(row.stt, { showSavings: next });
                    onToast(
                      `${next ? 'Đã bật' : 'Đã tắt'} Giá/tháng & Tiết kiệm (cột I) · ${group.name} (${durVal || row.duration})`,
                    );
                  }}
                  aria-pressed={savVal}
                  aria-label="Bật/tắt hiển thị Giá/tháng & Tiết kiệm X% (cột I)"
                  title="Bật/tắt hiển thị Giá/tháng & Tiết kiệm X% (cột I)"
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border transition disabled:cursor-default disabled:opacity-75 ${
                    savDirty ? 'ring-2 ring-amber-400/70 ' : ''
                  }${
                    savVal
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                      : 'border-slate-200 bg-slate-50 text-slate-400 hover:border-slate-300 hover:text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-400 dark:hover:text-white'
                  }`}
                >
                  <Percent className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  disabled={busy || readOnly}
                  onClick={() => {
                    const next = !featVal;
                    onPatchRow(row.stt, { featured: next });
                    onToast(
                      `${next ? 'Đã bật' : 'Đã tắt'} Gói tiêu biểu Ctrl K (cột J) · ${group.name} (${durVal || row.duration})`,
                    );
                  }}
                  aria-pressed={featVal}
                  aria-label="Bật/tắt Gói sản phẩm tiêu biểu trong hộp tìm kiếm Ctrl K (cột J)"
                  title="Bật/tắt Gói sản phẩm tiêu biểu trong hộp tìm kiếm Ctrl K (cột J)"
                  className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border transition disabled:cursor-default disabled:opacity-75 ${
                    featDirty ? 'ring-2 ring-amber-400/70 ' : ''
                  }${
                    featVal
                      ? 'border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-400/50 dark:bg-amber-500/15 dark:text-amber-300'
                      : 'border-slate-200 bg-slate-50 text-slate-400 hover:border-slate-300 hover:text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-400 dark:hover:text-white'
                  }`}
                >
                  <Star className={`h-4 w-4 ${featVal ? 'fill-current' : ''}`} />
                </button>

                {!readOnly && (
                  <button
                    type="button"
                    disabled={busy || !canDelete}
                    onClick={() => onRequestDeleteVariant(row)}
                    title={
                      canDelete
                        ? `Xóa kỳ hạn "${row.duration}" khỏi Sheet`
                        : 'Kỳ hạn duy nhất của sản phẩm — hãy dùng nút Ẩn/Hiện ở trên'
                    }
                    aria-label={`Xóa kỳ hạn ${row.duration}`}
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-400 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-35 dark:border-white/10 dark:bg-white/[0.04] dark:hover:border-rose-500/40 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
