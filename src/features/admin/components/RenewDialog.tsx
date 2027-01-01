import { Calendar, CalendarPlus, Sparkles, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  SpringSelect,
  type SpringSelectOption,
} from '../../../components/ui/SpringSelect';
import { useBackdropClose } from '../hooks/useBackdropClose';
import {
  computeRenewalDates,
  formatPlanFromMonths,
  formatShortPriceVnd,
  isLifetimePlan,
  parsePlanToMonths,
  SHEET_PLAN_OPTIONS,
} from '../lib/customerLogic';
import type { CustomerRecord } from '../types';

interface Props {
  record: CustomerRecord;
  initialMonths: number;
  saving: boolean;
  onClose: () => void;
  onConfirm: (data: { plan: string; buyDate: string; expireDate: string; price: number | null }) => void;
}

const RENEW_PLAN_OPTIONS: readonly SpringSelectOption<string>[] = SHEET_PLAN_OPTIONS.map((opt) =>
  opt === 'Lifetime'
    ? {
        value: opt,
        label: '∞ Lifetime (Vĩnh viễn)',
        desc: 'Không giới hạn ngày hết hạn',
        icon: Sparkles,
        iconBoxClass: 'bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300',
        pill: {
          text: 'Vĩnh viễn',
          className: 'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-500/20 dark:text-fuchsia-200',
        },
        activeRowClass: 'bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-200',
      }
    : {
        value: opt,
        label: opt,
        icon: Calendar,
        iconBoxClass: 'bg-blue-500/12 text-blue-600 dark:bg-cyan-500/15 dark:text-cyan-300',
      },
);

export function RenewDialog({ record, initialMonths, saving, onClose, onConfirm }: Props) {
  const [months, setMonths] = useState<number | null>(initialMonths);
  const computed = computeRenewalDates(record.expireDate, initialMonths);
  const [plan, setPlan] = useState(formatPlanFromMonths(initialMonths));
  const [buyDate, setBuyDate] = useState(computed.buyDate);
  const [expireDate, setExpireDate] = useState(computed.expireDate);
  const [priceStr, setPriceStr] = useState(
    record.price !== null && record.price !== undefined ? String(record.price) : '',
  );

  const lifetimeActive = isLifetimePlan(plan);

  const handleSelectMonths = (m: number) => {
    setMonths(m);
    const next = computeRenewalDates(record.expireDate, m);
    setPlan(formatPlanFromMonths(m));
    setBuyDate(next.buyDate);
    setExpireDate(next.expireDate);
  };

  const handleSelectPlan = (nextPlan: string) => {
    setPlan(nextPlan);
    if (isLifetimePlan(nextPlan)) {
      setMonths(null);
      return;
    }
    const parsedMonths = parsePlanToMonths(nextPlan);
    setMonths(parsedMonths);
    if (parsedMonths !== null) {
      const next = computeRenewalDates(record.expireDate, parsedMonths);
      setBuyDate(next.buyDate);
      setExpireDate(next.expireDate);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const cleaned = priceStr.trim().replace(/[^\d.]/g, '');
    const price = cleaned === '' ? null : Number(cleaned);
    onConfirm({
      plan: plan.trim() || formatPlanFromMonths(months ?? initialMonths),
      buyDate: buyDate.trim(),
      expireDate: expireDate.trim(),
      price: price !== null && Number.isFinite(price) ? price : null,
    });
  };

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onMouseDown={backdrop.onMouseDown}
      onClick={backdrop.onClick}
      role="dialog"
      aria-modal="true"
    >
      <div className="cyber-pricing-card w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-gray-900">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarPlus className="h-5 w-5 text-blue-600 dark:text-cyan-400" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Gia hạn dịch vụ · {record.tab}
            </h3>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              if (!saving) onClose();
            }}
            aria-label="Đóng"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-1.5 text-xs text-slate-500 dark:text-zinc-400">
          Khách: <strong className="text-slate-900 dark:text-white">{record.customer}</strong> · Hạn
          cũ: <span className="num">{record.expireDate || 'Chưa có'}</span>
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-4 gap-1.5">
            {[1, 3, 6, 12].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => handleSelectMonths(m)}
                className={`rounded-xl border py-2 text-xs font-bold transition ${
                  months === m
                    ? 'border-blue-600 bg-blue-600 text-white dark:border-cyan-400 dark:bg-cyan-500/20 dark:text-cyan-200'
                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-zinc-300'
                }`}
              >
                +{m}T
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                Ngày mua mới
              </label>
              <input
                type="text"
                value={buyDate}
                onChange={(e) => setBuyDate(e.target.value)}
                className="num w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                Ngày hết hạn mới
              </label>
              <input
                type="text"
                value={expireDate}
                onChange={(e) => setExpireDate(e.target.value)}
                className="num w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                Thời hạn ghi trên Sheet
              </label>
              <SpringSelect
                ariaLabel="Thời hạn ghi trên Sheet"
                value={plan}
                onChange={handleSelectPlan}
                options={RENEW_PLAN_OPTIONS}
                minMenuWidth={220}
                triggerClassName={
                  lifetimeActive
                    ? 'border-fuchsia-400/70 bg-fuchsia-50 text-fuchsia-700 shadow-[0_0_12px_rgba(217,70,239,0.2)] dark:border-fuchsia-400/50 dark:bg-fuchsia-500/15 dark:text-fuchsia-200'
                    : undefined
                }
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                Giá đợt gia hạn ({priceStr ? formatShortPriceVnd(Number(priceStr)) : '—'})
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={priceStr}
                onChange={(e) => setPriceStr(e.target.value)}
                placeholder="VD: 100 hoặc 360"
                className="num w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-cyan-300"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/5"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-gradient-to-r from-cyan-500 to-teal-500 px-4 py-2 text-xs font-bold text-white shadow-sm hover:from-cyan-400 hover:to-teal-400 disabled:opacity-50"
            >
              {saving ? 'Đang lưu...' : 'Xác nhận gia hạn'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
