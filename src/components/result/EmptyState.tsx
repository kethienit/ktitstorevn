import { Zap } from 'lucide-react';
import type { Mode } from '../../types';

export function EmptyState({ mode, hasError }: { mode: Mode; hasError?: boolean }) {
  return (
    <div className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-white/60 p-8 text-center dark:border-gray-800 dark:bg-gray-900/40">
      <div className="grid h-16 w-16 place-items-center rounded-2xl bg-amber-100/70 text-amber-400 dark:bg-amber-400/10">
        <Zap className="h-8 w-8" fill="currentColor" />
      </div>
      <p className="mt-4 text-base font-semibold text-slate-700 dark:text-slate-200">
        {hasError ? 'Kiểm tra lại mức thuế VAT' : 'Chưa có dữ liệu để tính'}
      </p>
      <p className="mt-1 max-w-xs text-sm text-slate-500 dark:text-slate-400">
        {hasError
          ? 'Mức thuế tùy chỉnh phải nằm trong khoảng 0 – 100%.'
          : mode === 'moneyToKwh'
            ? 'Nhập số tiền điện hoặc chọn nhanh một mức để xem số kWh ước tính.'
            : 'Nhập số kWh tiêu thụ để xem tiền điện phải trả.'}
      </p>
    </div>
  );
}
