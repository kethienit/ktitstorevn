import {
  ArrowRightLeft,
  Check,
  Copy,
  ExternalLink,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  classifyCustomerBucket,
  computeRemainingDays,
  extractContactUrl,
  formatShortPriceVnd,
  isLifetimePlan,
} from '../lib/customerLogic';
import type { CustomerRecord } from '../types';

interface Props {
  record: CustomerRecord;
  showOwner?: boolean;
  saving?: boolean;
  readOnly?: boolean;
  onAddToSlot: (record: CustomerRecord) => void;
  onEdit: (record: CustomerRecord) => void;
  onQuickRenew: (record: CustomerRecord, months: number) => void;
  onInlineSavePrice: (record: CustomerRecord, nextPrice: number | null) => void;
  onMoveSlot?: (record: CustomerRecord) => void;
  onClearSlot: (record: CustomerRecord) => void;
  onCopyReminder: (record: CustomerRecord, remainingDays: number | null) => void;
}

export function CustomerRow({
  record,
  showOwner = false,
  saving = false,
  readOnly = false,
  onAddToSlot,
  onEdit,
  onQuickRenew,
  onInlineSavePrice,
  onMoveSlot,
  onClearSlot,
  onCopyReminder,
}: Props) {
  const bucket = classifyCustomerBucket(record);
  const remaining = computeRemainingDays(record.expireDate);
  const contactUrl = extractContactUrl(record.contact);

  const [priceDraft, setPriceDraft] = useState(
    record.price !== null && record.price !== undefined ? String(record.price) : '',
  );
  const [priceDirty, setPriceDirty] = useState(false);

  useEffect(() => {
    setPriceDraft(record.price !== null && record.price !== undefined ? String(record.price) : '');
    setPriceDirty(false);
  }, [record.price, record.row]);

  const commitInlinePrice = () => {
    if (!priceDirty) return;
    const trimmed = priceDraft.trim();
    const parsed = trimmed === '' ? null : Number(trimmed.replace(/[^\d.]/g, ''));
    if (trimmed !== '' && (!Number.isFinite(parsed) || (parsed as number) < 0)) return;
    setPriceDirty(false);
    onInlineSavePrice(record, parsed);
  };

  if (bucket === 'empty') {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-xs dark:border-white/10 dark:bg-white/[0.02]">
        <div className="flex items-center gap-2 text-slate-400 dark:text-zinc-500">
          <span className="num rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-white/10 dark:text-zinc-400">
            Dòng {record.row}
          </span>
          {showOwner && (
            <span className="font-semibold text-slate-600 dark:text-zinc-300">
              {record.ownerMail}
            </span>
          )}
          <span className="italic">Slot trống — sẵn sàng thêm khách</span>
        </div>
        {!readOnly && (
          <button
            type="button"
            disabled={saving}
            onClick={() => onAddToSlot(record)}
            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400"
          >
            <Plus className="h-3.5 w-3.5" />
            Thêm khách
          </button>
        )}
      </div>
    );
  }

  const lifetime = isLifetimePlan(record.plan);

  const badgeClass = lifetime
    ? 'border-fuchsia-400/60 bg-gradient-to-r from-fuchsia-500/20 via-amber-500/20 to-cyan-500/20 text-fuchsia-700 shadow-[0_0_12px_rgba(217,70,239,0.28)] dark:border-fuchsia-400/50 dark:text-fuchsia-200'
    : bucket === 'expired'
      ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30'
      : bucket === 'expiring'
        ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30';

  const daysText = lifetime
    ? '∞ Lifetime'
    : remaining === null
      ? 'Chưa rõ hạn'
      : remaining < 0
        ? `Quá hạn ${Math.abs(remaining)} ngày`
        : remaining === 0
          ? 'Hết hạn hôm nay'
          : `Còn ${remaining} ngày`;

  return (
    <div
      className={`flex flex-col gap-2.5 rounded-xl border px-3.5 py-3 text-xs transition lg:flex-row lg:items-center lg:justify-between ${
        lifetime
          ? 'border-fuchsia-300/60 bg-gradient-to-r from-fuchsia-50/60 via-white to-amber-50/40 dark:border-fuchsia-400/35 dark:from-fuchsia-500/[0.08] dark:via-white/[0.03] dark:to-amber-500/[0.06]'
          : 'border-slate-200/80 bg-white/80 dark:border-white/10 dark:bg-white/[0.03]'
      } ${saving ? 'opacity-60' : ''}`}
    >
      {/* Cột trái: Thông tin khách, gói, ngày */}
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="num rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-white/10 dark:text-zinc-400">
            #{record.row}
          </span>
          {showOwner && (
            <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700 dark:bg-cyan-500/15 dark:text-cyan-300">
              {record.ownerMail}
            </span>
          )}
          <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
            {record.customer}
          </span>
          {record.capacity && (
            <span className="rounded-md bg-violet-50 px-2 py-0.5 text-[10px] font-bold text-violet-700 dark:bg-violet-500/15 dark:text-violet-300">
              {record.capacity}
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-bold ${badgeClass}`}
          >
            {lifetime && <Sparkles className="h-2.5 w-2.5" />}
            {daysText}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-zinc-400">
          <span>
            Gói:{' '}
            <strong
              className={
                lifetime
                  ? 'bg-gradient-to-r from-fuchsia-600 to-amber-500 bg-clip-text font-extrabold text-transparent dark:from-fuchsia-300 dark:to-amber-300'
                  : 'text-slate-700 dark:text-zinc-200'
              }
            >
              {record.plan || '—'}
            </strong>
          </span>
          <span>
            Mua: <span className="num">{record.buyDate || '—'}</span>
          </span>
          <span>
            Hết hạn:{' '}
            <strong className="num text-slate-700 dark:text-zinc-200">
              {record.expireDate || '—'}
            </strong>
          </span>
          {record.contact && (
            <span className="truncate max-w-[220px]">
              LH:{' '}
              {contactUrl ? (
                <a
                  href={contactUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-0.5 font-semibold text-blue-600 hover:underline dark:text-cyan-400"
                >
                  Mở liên hệ <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <span>{record.contact}</span>
              )}
            </span>
          )}
        </div>

        {record.note && (
          <p className="truncate text-[11px] italic text-amber-700 dark:text-amber-300/90">
            Ghi chú: {record.note}
          </p>
        )}
      </div>

      {/* Cột phải: Ô sửa giá trực tiếp + Nút gia hạn nhanh + Thao tác */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Ô nhập/sửa Giá đã bán trực tiếp */}
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 dark:border-white/10 dark:bg-white/[0.04]">
          <span className="text-[10px] font-bold uppercase text-slate-400">Giá:</span>
          {readOnly ? (
            <span className="num font-mono text-xs font-bold text-slate-900 dark:text-cyan-300">
              {formatShortPriceVnd(record.price)}
            </span>
          ) : (
            <>
              <input
                type="text"
                inputMode="numeric"
                value={priceDraft}
                onChange={(e) => {
                  setPriceDraft(e.target.value);
                  setPriceDirty(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitInlinePrice();
                }}
                placeholder="0"
                title={`Giá hiển thị: ${formatShortPriceVnd(record.price)} (nhập số gọn như 100, 360 hoặc VNĐ đầy đủ)`}
                className="num w-16 bg-transparent text-right font-mono text-xs font-bold text-slate-900 outline-none dark:text-cyan-300"
              />
              {priceDirty ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={commitInlinePrice}
                  title="Lưu giá mới lên Google Sheet"
                  className="rounded bg-emerald-600 p-0.5 text-white hover:bg-emerald-500"
                >
                  <Check className="h-3 w-3" />
                </button>
              ) : (
                <span className="text-[10px] text-slate-400">
                  {record.price && record.price < 10_000 ? 'k' : 'đ'}
                </span>
              )}
            </>
          )}
        </div>

        {/* Gia hạn nhanh +1T / +3T / +6T / +12T */}
        {!readOnly && (
          <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-white/10 dark:bg-white/[0.04]">
            {[1, 3, 6, 12].map((m) => (
              <button
                key={m}
                type="button"
                disabled={saving}
                onClick={() => onQuickRenew(record, m)}
                className="rounded-md px-2 py-1 text-[11px] font-bold text-slate-600 transition hover:bg-blue-600 hover:text-white disabled:opacity-50 dark:text-zinc-300 dark:hover:bg-cyan-500 dark:hover:text-slate-950"
                title={`Gia hạn nhanh +${m} tháng`}
              >
                +{m}T
              </button>
            ))}
          </div>
        )}

        {/* Hành động nhanh */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onCopyReminder(record, remaining)}
            title="Copy tin nhắn nhắc gia hạn"
            className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-blue-400 hover:text-blue-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300 dark:hover:text-cyan-300"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          {!readOnly && onMoveSlot && (
            <button
              type="button"
              disabled={saving}
              onClick={() => onMoveSlot(record)}
              title="Chuyển sang nhóm Family khác"
              className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-blue-400 hover:text-blue-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300 dark:hover:text-cyan-300"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
            </button>
          )}
          {!readOnly && (
            <>
              <button
                type="button"
                disabled={saving}
                onClick={() => onEdit(record)}
                title="Chỉnh sửa đầy đủ"
                className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-blue-400 hover:text-blue-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300 dark:hover:text-cyan-300"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => onClearSlot(record)}
                title="Xóa khách khỏi slot (giữ nguyên nhóm Mail chủ & công thức)"
                className="grid h-8 w-8 place-items-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
