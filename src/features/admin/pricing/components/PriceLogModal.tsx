import { ArrowRight, History, X } from 'lucide-react';
import { useEffect } from 'react';
import { useBackdropClose } from '../../hooks/useBackdropClose';
import type { PricingLogEntry } from '../types';

interface Props {
  logs: PricingLogEntry[];
  onClose: () => void;
}

function actionBadgeClass(action: string): string {
  if (/thêm/i.test(action)) {
    return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300';
  }
  if (/xóa/i.test(action)) {
    return 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300';
  }
  if (/ghi đè/i.test(action)) {
    return 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300';
  }
  return 'bg-blue-100 text-blue-700 dark:bg-cyan-500/20 dark:text-cyan-200';
}

export function PriceLogModal({ logs, onClose }: Props) {
  const backdrop = useBackdropClose(onClose);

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={backdrop.onMouseDown}
      onClick={backdrop.onClick}
      role="dialog"
      aria-modal="true"
      aria-label="Lịch sử thay đổi bảng giá (Price_Log)"
    >
      <div className="flex max-h-[88dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/15 dark:bg-zinc-900">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-blue-600 dark:bg-cyan-500/15 dark:text-cyan-300">
              <History className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Nhật ký thay đổi (Tab Price_Log)
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                Hiển thị tối đa 50 thao tác gần nhất từ Admin Panel
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {logs.length === 0 ? (
            <div className="py-12 text-center text-xs font-semibold text-slate-500 dark:text-zinc-400">
              Chưa có lịch sử chỉnh sửa nào được ghi nhận.
            </div>
          ) : (
            <div className="space-y-2">
              {logs.map((entry, idx) => (
                <div
                  key={`${entry.time}-${entry.stt}-${entry.field}-${idx}`}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs dark:border-white/10 dark:bg-white/[0.03]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold ${actionBadgeClass(entry.action)}`}
                      >
                        {entry.action}
                      </span>
                      <span className="num rounded-md bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-white/10 dark:text-zinc-200">
                        #{entry.stt}
                      </span>
                      <strong className="text-slate-900 dark:text-white">{entry.product}</strong>
                      <span className="text-slate-500 dark:text-zinc-400">· {entry.field}</span>
                    </div>
                    <div className="num text-[11px] text-slate-400 dark:text-zinc-500">
                      {entry.time} · <span className="font-semibold">{entry.user}</span>
                    </div>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="rounded bg-slate-200/70 px-1.5 py-0.5 font-medium text-slate-600 line-through dark:bg-white/[0.06] dark:text-zinc-400">
                      {entry.oldValue || '(trống)'}
                    </span>
                    <ArrowRight className="h-3 w-3 text-slate-400" />
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                      {entry.newValue || '(trống)'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
