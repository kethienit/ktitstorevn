import { BellRing, Check, Copy, ExternalLink, QrCode, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { SITE_CONFIG } from '../../../data/siteConfig';
import { useBackdropClose } from '../hooks/useBackdropClose';
import {
  buildRenewalQrLink,
  buildRenewalReminderMessage,
  computeRemainingDays,
  extractContactUrl,
  formatShortPriceVnd,
} from '../lib/customerLogic';
import type { CustomerRecord, ServiceTabName } from '../types';

interface Props {
  title: string;
  activeTab: ServiceTabName;
  tabRecords: CustomerRecord[];
  allRecords: CustomerRecord[];
  reminderTemplate?: string;
  onToast: (msg: string) => void;
  onLogReminder?: (target: string, detail: string) => void;
  onClose: () => void;
}

async function copyTextSafe(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }
}

export function BulkReminderDialog({
  title,
  activeTab,
  tabRecords,
  allRecords,
  reminderTemplate,
  onToast,
  onLogReminder,
  onClose,
}: Props) {
  const [scope, setScope] = useState<'tab' | 'all'>('tab');
  const [includeQr, setIncludeQr] = useState(true);
  const [sentKeys, setSentKeys] = useState<Set<string>>(() => new Set());
  const [selectedKeys, setSelectedKeys] = useState<Set<string> | null>(null);

  const rawList = scope === 'tab' ? tabRecords : allRecords;

  const sortedItems = useMemo(() => {
    return rawList
      .filter((r) => r.customer.trim().length > 0)
      .map((r) => ({
        record: r,
        key: `${r.tab}:${r.row}`,
        remainingDays: computeRemainingDays(r.expireDate),
        contactUrl: extractContactUrl(r.contact),
      }))
      .sort((a, b) => {
        const da = a.remainingDays ?? 9999;
        const db = b.remainingDays ?? 9999;
        return da - db;
      });
  }, [rawList]);

  const effectiveSelected = useMemo(() => {
    if (selectedKeys !== null) return selectedKeys;
    return new Set(sortedItems.map((i) => i.key));
  }, [selectedKeys, sortedItems]);

  // Reset chọn khi đổi phạm vi tab / tất cả dịch vụ
  useEffect(() => {
    setSelectedKeys(null);
  }, [scope]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const buildMsgFor = (record: CustomerRecord, remainingDays: number | null) => {
    const qrUrl = includeQr ? buildRenewalQrLink(record, origin) : undefined;
    return buildRenewalReminderMessage(
      record,
      remainingDays,
      SITE_CONFIG.name,
      qrUrl,
      reminderTemplate,
    );
  };

  const markSent = (key: string) => {
    setSentKeys((prev) => {
      const next = new Set(prev);
      next.add(key);
      return next;
    });
  };

  const toggleSelect = (key: string) => {
    setSelectedKeys((prev) => {
      const base = prev ? new Set(prev) : new Set(sortedItems.map((i) => i.key));
      if (base.has(key)) base.delete(key);
      else base.add(key);
      return base;
    });
  };

  const handleCopyOne = async (item: (typeof sortedItems)[number]) => {
    const msg = buildMsgFor(item.record, item.remainingDays);
    await copyTextSafe(msg);
    markSent(item.key);
    onLogReminder?.(
      `${item.record.tab} · ${item.record.customer}`,
      `Copy tin nhắc gia hạn (Hết hạn: ${item.record.expireDate || '—'})`,
    );
    onToast(`Đã copy tin nhắc cho ${item.record.customer}`);
  };

  const handleOpenContact = async (item: (typeof sortedItems)[number]) => {
    const msg = buildMsgFor(item.record, item.remainingDays);
    await copyTextSafe(msg);
    markSent(item.key);
    if (item.contactUrl) {
      window.open(item.contactUrl, '_blank', 'noopener,noreferrer');
    }
    onLogReminder?.(
      `${item.record.tab} · ${item.record.customer}`,
      `Copy tin & mở liên hệ nhắc gia hạn (Hết hạn: ${item.record.expireDate || '—'})`,
    );
    onToast(`Đã copy tin & mở liên hệ cho ${item.record.customer}`);
  };

  const handleCopyAllSelected = async () => {
    const picked = sortedItems.filter((i) => effectiveSelected.has(i.key));
    if (picked.length === 0) return;
    const bundle = picked
      .map((item, idx) => {
        const header = `=== [${idx + 1}/${picked.length}] ${item.record.tab} · ${item.record.customer} (${item.record.contact || 'Chưa có liên hệ'}) ===`;
        return `${header}\n${buildMsgFor(item.record, item.remainingDays)}`;
      })
      .join('\n\n');
    await copyTextSafe(bundle);
    setSentKeys((prev) => {
      const next = new Set(prev);
      for (const item of picked) next.add(item.key);
      return next;
    });
    const previewNames = picked
      .slice(0, 5)
      .map((i) => i.record.customer)
      .join(', ');
    onLogReminder?.(
      `${scope === 'all' ? 'Tất cả dịch vụ' : activeTab} (${picked.length} khách)`,
      `Copy hàng loạt: ${previewNames}${picked.length > 5 ? ` và ${picked.length - 5} khách khác` : ''}`,
    );
    onToast(`Đã copy ${picked.length} tin nhắn nhắc gia hạn`);
  };

  const sentCount = sortedItems.filter((i) => sentKeys.has(i.key)).length;
  const selectedCount = sortedItems.filter((i) => effectiveSelected.has(i.key)).length;
  const backdrop = useBackdropClose(onClose);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={backdrop.onMouseDown}
      onClick={backdrop.onClick}
      role="dialog"
      aria-modal="true"
      aria-label="Gửi tin nhắc gia hạn hàng loạt"
    >
      <div className="flex max-h-[90dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/15 dark:bg-zinc-900">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
              <BellRing className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Nhắc gia hạn hàng loạt · {title}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                Đã xử lý <strong className="num text-emerald-600 dark:text-emerald-400">{sentCount}/{sortedItems.length}</strong> khách
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Thanh tùy chọn phạm vi + bật link VietQR */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-slate-200/80 bg-slate-50/80 px-4 py-2.5 text-xs dark:border-white/10 dark:bg-white/[0.03]">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 dark:border-white/10 dark:bg-zinc-950/60">
            <button
              type="button"
              onClick={() => setScope('tab')}
              className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                scope === 'tab'
                  ? 'bg-slate-900 text-white dark:bg-cyan-500/25 dark:text-cyan-200'
                  : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              Tab {activeTab} ({tabRecords.filter((r) => r.customer.trim()).length})
            </button>
            <button
              type="button"
              onClick={() => setScope('all')}
              className={`rounded-lg px-3 py-1 text-xs font-bold transition ${
                scope === 'all'
                  ? 'bg-slate-900 text-white dark:bg-cyan-500/25 dark:text-cyan-200'
                  : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              Tất cả dịch vụ ({allRecords.filter((r) => r.customer.trim()).length})
            </button>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 font-bold text-slate-700 dark:text-zinc-200">
            <input
              type="checkbox"
              checked={includeQr}
              onChange={(e) => setIncludeQr(e.target.checked)}
              className="h-4 w-4 rounded accent-blue-600 dark:accent-cyan-500"
            />
            <QrCode className="h-3.5 w-3.5 text-blue-600 dark:text-cyan-400" />
            <span>Kèm link VietQR gia hạn riêng</span>
          </label>
        </div>

        {/* Danh sách khách cần nhắc */}
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4">
          {sortedItems.length === 0 ? (
            <div className="py-12 text-center text-xs font-semibold text-slate-500 dark:text-zinc-400">
              Không có khách nào trong danh sách lọc này.
            </div>
          ) : (
            sortedItems.map((item) => {
              const isSent = sentKeys.has(item.key);
              const isChecked = effectiveSelected.has(item.key);
              const d = item.remainingDays;
              const badgeCls =
                d !== null && d < 0
                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                  : d !== null && d <= 10
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                    : 'bg-sky-100 text-sky-700 dark:bg-cyan-500/20 dark:text-cyan-200';
              const badgeLabel =
                d === null
                  ? 'Chưa rõ hạn'
                  : d < 0
                    ? `Quá hạn ${Math.abs(d)}d`
                    : d === 0
                      ? 'Hết hôm nay'
                      : `Còn ${d} ngày`;

              return (
                <div
                  key={item.key}
                  className={`flex flex-col gap-2.5 rounded-xl border p-3 transition sm:flex-row sm:items-center sm:justify-between ${
                    isSent
                      ? 'border-emerald-300/80 bg-emerald-50/50 dark:border-emerald-500/35 dark:bg-emerald-500/10'
                      : 'border-slate-200 bg-white dark:border-white/10 dark:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleSelect(item.key)}
                      aria-label={`Chọn ${item.record.customer}`}
                      className="mt-1 h-4 w-4 shrink-0 rounded accent-blue-600 dark:accent-cyan-500"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-white/10 dark:text-zinc-300">
                          {item.record.tab}
                        </span>
                        <strong className="truncate text-xs text-slate-900 dark:text-white">
                          {item.record.customer}
                        </strong>
                        <span className={`num rounded-full px-2 py-0.5 text-[10px] font-extrabold ${badgeCls}`}>
                          {badgeLabel}
                        </span>
                        {isSent && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                            <Check className="h-3 w-3" />
                            Đã nhắc
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-zinc-400">
                        Hết hạn: <strong className="num">{item.record.expireDate || '—'}</strong> ·
                        Giá: <strong className="num">{formatShortPriceVnd(item.record.price)}</strong>
                        {item.record.contact ? ` · LH: ${item.record.contact}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => void handleCopyOne(item)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition hover:border-blue-400 hover:text-blue-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-200 dark:hover:border-cyan-400/50 dark:hover:text-cyan-300"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copy tin
                    </button>

                    {item.contactUrl && (
                      <button
                        type="button"
                        onClick={() => void handleOpenContact(item)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700 dark:bg-gradient-to-r dark:from-cyan-500 dark:to-teal-500 dark:text-slate-950"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Copy &amp; Mở LH
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-white/10 dark:bg-zinc-900">
          <span className="text-xs text-slate-500 dark:text-zinc-400">
            Đang chọn <strong className="num text-slate-900 dark:text-white">{selectedCount}</strong> khách
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-xl border border-slate-200 px-4 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-zinc-300"
            >
              Đóng
            </button>
            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={() => void handleCopyAllSelected()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-45 dark:bg-gradient-to-r dark:from-cyan-500 dark:to-teal-500 dark:text-slate-950"
            >
              <Copy className="h-4 w-4" />
              Copy toàn bộ ({selectedCount})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
