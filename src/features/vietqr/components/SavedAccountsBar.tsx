import { Bookmark, GripVertical, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { findBank } from '../data/banks';
import type { SavedBankAccount } from '../hooks/useSavedAccounts';

interface Props {
  accounts: SavedBankAccount[];
  activeBankCode: string;
  activeAccountNo: string;
  onPick: (acc: SavedBankAccount) => void;
  onRemove: (id: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
}

export function SavedAccountsBar({
  accounts,
  activeBankCode,
  activeAccountNo,
  onPick,
  onRemove,
  onReorder,
}: Props) {
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const [fadeEdge, setFadeEdge] = useState<'none' | 'left' | 'right' | 'both'>('none');
  const scrollRef = useRef<HTMLDivElement>(null);

  const updateFade = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const canLeft = el.scrollLeft > 4;
    const canRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    const next = canLeft && canRight ? 'both' : canLeft ? 'left' : canRight ? 'right' : 'none';
    setFadeEdge((cur) => (cur === next ? cur : next));
  }, []);

  useEffect(() => {
    updateFade();
    const el = scrollRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updateFade);
    ro.observe(el);
    return () => ro.disconnect();
  }, [accounts.length, updateFade]);

  if (accounts.length === 0) return null;

  const maskClass =
    fadeEdge === 'both'
      ? 'ktit-fade-mask-both'
      : fadeEdge === 'left'
        ? 'ktit-fade-mask-left'
        : fadeEdge === 'right'
          ? 'ktit-fade-mask-right'
          : '';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
        <span className="flex items-center gap-1.5">
          <Bookmark className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
          Tài khoản đã lưu ({accounts.length})
        </span>
        {accounts.length > 1 && (
          <span className="text-[11px] font-normal text-slate-400">Kéo qua lại để sắp xếp</span>
        )}
      </div>

      <div
        ref={scrollRef}
        onScroll={updateFade}
        className={`no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 ${maskClass}`}
      >
        {accounts.map((acc, idx) => {
          const bank = findBank(acc.bankCode);
          const active =
            acc.bankCode === activeBankCode && acc.accountNo.toUpperCase() === activeAccountNo.toUpperCase();
          const isDragging = dragIdx === idx;
          const isOver = overIdx === idx && dragIdx !== null && dragIdx !== idx;

          return (
            <div
              key={acc.id}
              draggable={accounts.length > 1}
              onDragStart={(e) => {
                setDragIdx(idx);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', String(idx));
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                if (overIdx !== idx) setOverIdx(idx);
              }}
              onDragLeave={() => {
                if (overIdx === idx) setOverIdx(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const from = dragIdx ?? Number(e.dataTransfer.getData('text/plain'));
                if (Number.isInteger(from) && from !== idx) {
                  onReorder(from, idx);
                }
                setDragIdx(null);
                setOverIdx(null);
              }}
              onDragEnd={() => {
                setDragIdx(null);
                setOverIdx(null);
              }}
              className={`group inline-flex shrink-0 items-center gap-1.5 rounded-xl border py-1.5 pl-2 pr-1.5 text-xs transition-all duration-200 ${
                accounts.length > 1 ? 'cursor-grab active:cursor-grabbing' : ''
              } ${
                isDragging
                  ? 'scale-95 opacity-45'
                  : isOver
                    ? 'ktit-saved-chip-over scale-[1.02] border-blue-500 ring-2 ring-blue-500/30'
                    : active
                      ? 'border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-500/15 dark:text-blue-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-200'
              }`}
            >
              {accounts.length > 1 && (
                <GripVertical className="h-3.5 w-3.5 shrink-0 text-slate-300 transition-colors group-hover:text-slate-400 dark:text-gray-600" />
              )}
              <button
                type="button"
                onClick={() => onPick(acc)}
                className="flex items-center gap-2 text-left focus:outline-none"
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ background: bank?.color ?? '#2563EB' }}
                />
                <span className="font-bold">{bank?.shortName ?? acc.bankCode}</span>
                <span className="num text-slate-500 dark:text-slate-400">{acc.accountNo}</span>
              </button>
              <button
                type="button"
                onClick={() => onRemove(acc.id)}
                aria-label={`Xóa tài khoản ${acc.accountNo}`}
                title="Xóa khỏi danh sách lưu"
                className="rounded-md p-0.5 text-slate-400 opacity-70 transition-colors hover:bg-red-50 hover:text-red-500 hover:opacity-100 dark:hover:bg-red-500/15"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
