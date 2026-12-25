import { ArrowRightLeft, Check, Search, Users, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { removeVietnameseTones } from '../../vietqr/lib/vietqrPayload';
import { useBackdropClose } from '../hooks/useBackdropClose';
import { groupByFamily } from '../lib/customerLogic';
import type { CustomerRecord } from '../types';

interface Props {
  source: CustomerRecord;
  sameTabRecords: CustomerRecord[];
  saving: boolean;
  onConfirm: (payload: { targetSlot: CustomerRecord; capacity?: string }) => void;
  onClose: () => void;
}

const GG_ONE_CAPACITY_PRESETS = ['200GB', '500GB', '1TB', '2TB', '5TB'];

export function MoveSlotDialog({
  source,
  sameTabRecords,
  saving,
  onConfirm,
  onClose,
}: Props) {
  const [query, setQuery] = useState('');
  const [selectedRow, setSelectedRow] = useState<number | null>(null);
  const [capacity, setCapacity] = useState(source.capacity || '');

  const targetGroups = useMemo(() => {
    const groups = groupByFamily(sameTabRecords);
    const q = removeVietnameseTones(query.trim()).toLowerCase();

    return groups
      .map((g) => ({
        ...g,
        emptyRecords: g.records.filter((r) => !r.customer.trim() && r.row !== source.row),
      }))
      .filter((g) => g.emptyRecords.length > 0 && g.groupKey !== source.groupKey)
      .filter((g) => {
        if (!q) return true;
        const hay = removeVietnameseTones(`${g.ownerMail} ${g.code}`).toLowerCase();
        return hay.includes(q);
      });
  }, [sameTabRecords, source.groupKey, source.row, query]);

  const selectedSlot = useMemo(() => {
    if (selectedRow === null) return null;
    for (const g of targetGroups) {
      const found = g.emptyRecords.find((r) => r.row === selectedRow);
      if (found) return found;
    }
    return null;
  }, [selectedRow, targetGroups]);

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

  const backdrop = useBackdropClose(onClose, saving);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={backdrop.onMouseDown}
      onClick={backdrop.onClick}
      role="dialog"
      aria-modal="true"
      aria-label={`Chuyển nhóm Family cho ${source.customer}`}
    >
      <div className="flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/15 dark:bg-zinc-900">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600 dark:bg-cyan-500/15 dark:text-cyan-300">
              <ArrowRightLeft className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                Chuyển nhóm Family ({source.tab})
              </h3>
              <p className="truncate text-[11px] text-slate-500 dark:text-zinc-400">
                Khách: <strong>{source.customer}</strong> · từ{' '}
                <strong>{source.ownerMail || `dòng ${source.row}`}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Đóng"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 text-xs">
          {/* Nếu là GG One cho phép đổi luôn dung lượng khi chuyển nhóm */}
          {source.tab === 'GG One' && (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-white/10 dark:bg-white/[0.03]">
              <label className="mb-1.5 block font-bold text-slate-700 dark:text-zinc-200">
                Dung lượng sau khi chuyển (tùy chọn)
              </label>
              <input
                type="text"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                placeholder="VD: 1TB, 2TB, 5TB"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-slate-900 focus:border-blue-500 focus:outline-none dark:border-white/15 dark:bg-white/[0.05] dark:text-white"
              />
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {GG_ONE_CAPACITY_PRESETS.map((cap) => (
                  <button
                    key={cap}
                    type="button"
                    onClick={() => setCapacity(cap)}
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-bold transition ${
                      capacity === cap
                        ? 'border-blue-500 bg-blue-50 text-blue-700 dark:border-cyan-400 dark:bg-cyan-500/20 dark:text-cyan-200'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-blue-400 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300'
                    }`}
                  >
                    {cap}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Ô tìm nhóm đích */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm Mail chủ hoặc mã nhóm Family đích còn slot trống..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
            />
          </div>

          {/* Danh sách nhóm Family còn slot trống */}
          {targetGroups.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs font-semibold text-slate-500 dark:border-white/10 dark:text-zinc-400">
              Không còn nhóm Family nào khác có slot trống trong tab {source.tab}.
            </div>
          ) : (
            <div className="space-y-2">
              {targetGroups.map((group) => {
                const firstEmpty = group.emptyRecords[0];
                const isSelected = group.emptyRecords.some((r) => r.row === selectedRow);
                return (
                  <button
                    key={group.groupKey}
                    type="button"
                    onClick={() => setSelectedRow(firstEmpty.row)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? 'border-blue-500 bg-blue-50/80 ring-1 ring-blue-400/50 dark:border-cyan-400/70 dark:bg-cyan-500/15 dark:ring-cyan-400/30'
                        : 'border-slate-200 bg-white hover:border-blue-300 dark:border-white/10 dark:bg-white/[0.03] dark:hover:border-white/25'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                          isSelected
                            ? 'bg-blue-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                            : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-zinc-300'
                        }`}
                      >
                        {isSelected ? <Check className="h-4 w-4" /> : <Users className="h-4 w-4" />}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {group.code && (
                            <span className="rounded bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-white/10 dark:text-zinc-200">
                              {group.code}
                            </span>
                          )}
                          <strong className="truncate text-xs text-slate-900 dark:text-white">
                            {group.ownerMail || '(Chưa gắn Mail chủ)'}
                          </strong>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                          Sẽ chuyển vào <strong>dòng {firstEmpty.row}</strong> · đang dùng{' '}
                          <span className="num">
                            {group.usedSlots}/{group.totalSlots}
                          </span>{' '}
                          slot
                        </p>
                      </div>
                    </div>

                    <span className="num shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                      Còn {group.emptyRecords.length} trống
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-200 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-white/10 dark:bg-zinc-900">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="h-10 rounded-xl border border-slate-200 px-4 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-zinc-300"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={saving || !selectedSlot}
            onClick={() => {
              if (!selectedSlot) return;
              onConfirm({
                targetSlot: selectedSlot,
                ...(source.tab === 'GG One' ? { capacity: capacity.trim() } : {}),
              });
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-extrabold text-white shadow-sm hover:bg-blue-700 disabled:opacity-45 dark:bg-gradient-to-r dark:from-cyan-500 dark:to-teal-500 dark:text-slate-950"
          >
            <ArrowRightLeft className="h-4 w-4" />
            {saving ? 'Đang chuyển...' : 'Xác nhận chuyển nhóm'}
          </button>
        </div>
      </div>
    </div>
  );
}
