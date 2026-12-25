import { AlertTriangle, Check, RefreshCw, X } from 'lucide-react';
import { useEffect } from 'react';
import { formatInt } from '../../../../lib/format';
import { useBackdropClose } from '../../hooks/useBackdropClose';
import { parseEditablePrice } from '../lib/pricingAdminLogic';
import type { PricingConflictItem, PricingRowPatch, PricingSheetRow } from '../types';

interface Props {
  conflicts: PricingConflictItem[];
  canForceOverwrite: boolean;
  saving: boolean;
  onAcceptSheet: () => void;
  onForceOverwrite: () => void;
  onClose: () => void;
}

const FIELD_LABELS: Record<keyof PricingRowPatch, string> = {
  name: 'Tên sản phẩm',
  type: 'Loại',
  duration: 'Thời hạn',
  priceText: 'Giá bán',
  warranty: 'Bảo hành',
  note: 'Ghi chú',
  visible: 'Ẩn / Hiện',
  showSavings: 'Giá/tháng & Tiết kiệm',
  featured: 'Gói tiêu biểu (Ctrl K)',
};

function formatSheetField(row: PricingSheetRow, key: keyof PricingRowPatch): string {
  switch (key) {
    case 'priceText':
      return row.price !== null ? `${formatInt(row.price)} đ` : row.priceText || '(trống)';
    case 'visible':
      return row.visible ? 'Hiện' : 'Ẩn';
    case 'showSavings':
      return row.showSavings ? 'Bật' : 'Tắt';
    case 'featured':
      return row.featured ? 'Bật' : 'Tắt';
    default:
      return String(row[key] ?? '') || '(trống)';
  }
}

function formatPatchField(patch: PricingRowPatch, key: keyof PricingRowPatch): string {
  const val = patch[key];
  if (val === undefined) return '';
  if (key === 'priceText') {
    const parsed = parseEditablePrice(String(val));
    return parsed.kind === 'number' && parsed.num !== null
      ? `${formatInt(parsed.num)} đ`
      : parsed.comparable || '(trống)';
  }
  if (key === 'visible') return val ? 'Hiện' : 'Ẩn';
  if (key === 'showSavings' || key === 'featured') return val ? 'Bật' : 'Tắt';
  return String(val) || '(trống)';
}

export function ConflictDialog({
  conflicts,
  canForceOverwrite,
  saving,
  onAcceptSheet,
  onForceOverwrite,
  onClose,
}: Props) {
  const backdrop = useBackdropClose(onClose, saving);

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={backdrop.onMouseDown}
      onClick={backdrop.onClick}
      role="dialog"
      aria-modal="true"
      aria-label="Phát hiện thay đổi song song trên Google Sheet"
    >
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-amber-300 bg-white shadow-2xl dark:border-amber-500/40 dark:bg-zinc-900">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-amber-200/80 bg-amber-50/90 px-4 py-3.5 dark:border-amber-500/25 dark:bg-amber-500/10">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Google Sheet vừa được chỉnh sửa ({conflicts.length} dòng)
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-zinc-300">
                Hệ thống đã tạm dừng lưu để tránh ghi đè. Hãy chọn bản bạn muốn giữ.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Đóng"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-slate-500 hover:bg-black/5 dark:text-zinc-400 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Danh sách xung đột */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
          {conflicts.map((item) => {
            const patchKeys = Object.keys(item.attemptedPatch || {}) as Array<
              keyof PricingRowPatch
            >;
            return (
              <div
                key={`${item.stt}-${item.row}`}
                className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-white/10 dark:bg-white/[0.03]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                    <span className="num mr-1.5 rounded-md bg-slate-200 px-1.5 py-0.5 text-[10px] text-slate-700 dark:bg-white/10 dark:text-zinc-200">
                      #{item.stt}
                    </span>
                    {item.sheetRow
                      ? `${item.sheetRow.name}${item.sheetRow.duration ? ` · ${item.sheetRow.duration}` : ''}`
                      : `Dòng ${item.row} không còn tồn tại trên Sheet`}
                  </div>
                  <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                    {item.reason === 'ROW_NOT_FOUND'
                      ? 'Dòng đã bị xóa trên Sheet'
                      : 'Dữ liệu trên Sheet vừa đổi'}
                  </span>
                </div>

                {item.sheetRow && patchKeys.length > 0 && (
                  <div className="mt-2.5 overflow-hidden rounded-lg border border-slate-200/80 dark:border-white/10">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="bg-slate-100 text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:bg-white/[0.05] dark:text-zinc-400">
                          <th className="px-2.5 py-1.5">Trường</th>
                          <th className="px-2.5 py-1.5 text-sky-700 dark:text-cyan-300">
                            Bản mới trên Sheet
                          </th>
                          <th className="px-2.5 py-1.5 text-amber-700 dark:text-amber-300">
                            Bạn định lưu
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/70 bg-white dark:divide-white/10 dark:bg-zinc-950/40">
                        {patchKeys.map((key) => (
                          <tr key={key}>
                            <td className="px-2.5 py-1.5 font-semibold text-slate-600 dark:text-zinc-300">
                              {FIELD_LABELS[key]}
                            </td>
                            <td className="px-2.5 py-1.5 font-bold text-sky-700 dark:text-cyan-300">
                              {formatSheetField(item.sheetRow!, key)}
                            </td>
                            <td className="px-2.5 py-1.5 font-bold text-amber-700 dark:text-amber-300">
                              {formatPatchField(item.attemptedPatch, key)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {item.sheetRow && patchKeys.length === 0 && (
                  <p className="mt-2 text-xs text-slate-600 dark:text-zinc-300">
                    Bản hiện tại trên Sheet:{' '}
                    <strong>
                      {item.sheetRow.duration} ·{' '}
                      {item.sheetRow.price !== null
                        ? `${formatInt(item.sheetRow.price)} đ`
                        : item.sheetRow.priceText || '(trống)'}{' '}
                      · {item.sheetRow.warranty}
                    </strong>
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-white/10 dark:bg-zinc-900">
          <button
            type="button"
            disabled={saving}
            onClick={onAcceptSheet}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-4 text-xs font-bold text-sky-700 transition hover:bg-sky-100 disabled:opacity-50 dark:border-cyan-500/40 dark:bg-cyan-500/15 dark:text-cyan-200 dark:hover:bg-cyan-500/25"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Lấy bản trên Sheet
          </button>

          {canForceOverwrite && (
            <button
              type="button"
              disabled={saving}
              onClick={onForceOverwrite}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-amber-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-amber-700 disabled:opacity-50 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400"
            >
              <Check className="h-3.5 w-3.5" />
              {saving ? 'Đang ghi đè...' : 'Ghi đè bản của tôi'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
