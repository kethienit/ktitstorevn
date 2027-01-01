import { Calendar, Clock, Sparkles, UserPlus, X } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  SpringSelect,
  type SpringSelectOption,
} from '../../../components/ui/SpringSelect';
import { useBackdropClose } from '../hooks/useBackdropClose';
import {
  computeExpireDateFromBuyDate,
  computeRenewalDates,
  formatPlanFromMonths,
  formatShortPriceVnd,
  isLifetimePlan,
  normalizeSheetPlan,
  parsePlanToMonths,
  SHEET_PLAN_OPTIONS,
} from '../lib/customerLogic';
import type { CustomerRecord } from '../types';

interface Props {
  mode: 'add' | 'edit';
  record: CustomerRecord;
  saving: boolean;
  onClose: () => void;
  onSave: (data: {
    customer: string;
    capacity: string;
    plan: string;
    buyDate: string;
    expireDate: string;
    contact: string;
    price: number | null;
    note: string;
    status: boolean;
  }) => void;
}

export function CustomerFormDialog({ mode, record, saving, onClose, onSave }: Props) {
  const defaultDates =
    mode === 'add'
      ? computeRenewalDates(undefined, 12)
      : { buyDate: record.buyDate || '', expireDate: record.expireDate || '' };

  const [customer, setCustomer] = useState(record.customer);
  const [capacity, setCapacity] = useState(record.capacity);
  const [plan, setPlan] = useState(
    normalizeSheetPlan(record.plan) || (mode === 'add' ? '1 năm' : ''),
  );
  const [buyDate, setBuyDate] = useState(defaultDates.buyDate);
  const [expireDate, setExpireDate] = useState(defaultDates.expireDate);
  const [contact, setContact] = useState(record.contact);
  const [priceStr, setPriceStr] = useState(
    record.price !== null && record.price !== undefined ? String(record.price) : '',
  );
  const [note, setNote] = useState(record.note || '');
  const [status, setStatus] = useState(mode === 'add' ? true : record.status);

  const isLegacyCustomPlan =
    Boolean(plan) && !(SHEET_PLAN_OPTIONS as readonly string[]).includes(plan);
  const lifetimeActive = isLifetimePlan(plan);

  const planSelectOptions = useMemo<SpringSelectOption<string>[]>(() => {
    const list: SpringSelectOption<string>[] = [
      {
        value: '',
        label: '— Chưa chọn —',
        icon: Clock,
        iconBoxClass: 'bg-slate-500/12 text-slate-400 dark:text-zinc-400',
      },
    ];
    if (isLegacyCustomPlan) {
      list.push({
        value: plan,
        label: `${plan} (giá trị cũ)`,
        triggerLabel: plan,
        icon: Clock,
        iconBoxClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-300',
      });
    }
    for (const opt of SHEET_PLAN_OPTIONS) {
      if (opt === 'Lifetime') {
        list.push({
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
        });
      } else {
        list.push({
          value: opt,
          label: opt,
          icon: Calendar,
          iconBoxClass: 'bg-blue-500/12 text-blue-600 dark:bg-cyan-500/15 dark:text-cyan-300',
        });
      }
    }
    return list;
  }, [isLegacyCustomPlan, plan]);

  const handleQuickPlan = (m: number) => {
    const next = computeExpireDateFromBuyDate(buyDate, m);
    setPlan(formatPlanFromMonths(m));
    setBuyDate(next.buyDate);
    setExpireDate(next.expireDate);
  };

  const handleSelectPlan = (nextPlan: string) => {
    setPlan(nextPlan);
    if (isLifetimePlan(nextPlan)) {
      // Giữ nguyên ngày mua và ngày hết hạn khi chọn Lifetime
      return;
    }
    const months = parsePlanToMonths(nextPlan);
    if (months !== null) {
      const next = computeExpireDateFromBuyDate(buyDate, months);
      setBuyDate(next.buyDate);
      setExpireDate(next.expireDate);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (saving || !customer.trim()) return;
    const cleaned = priceStr.trim().replace(/[^\d.]/g, '');
    const price = cleaned === '' ? null : Number(cleaned);
    onSave({
      customer: customer.trim(),
      capacity: capacity.trim(),
      plan: plan.trim(),
      buyDate: buyDate.trim(),
      expireDate: expireDate.trim(),
      contact: contact.trim(),
      price: price !== null && Number.isFinite(price) ? price : null,
      note: note.trim(),
      status,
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
      <div className="cyber-pricing-card w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-gray-900">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-blue-600 dark:text-cyan-400" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {mode === 'add' ? 'Thêm khách vào slot trống' : 'Chỉnh sửa thông tin khách'} ·{' '}
              {record.tab} (Dòng {record.row})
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

        <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
          Mail chủ nhóm: <strong className="text-slate-900 dark:text-white">{record.ownerMail}</strong>
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
              Email / Tên khách hàng *
            </label>
            <input
              type="text"
              required
              value={customer}
              onChange={(e) => setCustomer(e.target.value)}
              placeholder="VD: khachhang@gmail.com"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {record.tab === 'GG One' && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Dung lượng
                </label>
                <input
                  type="text"
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  placeholder="1TB / 2TB / 5TB / Gemini Pro"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
                />
              </div>
            )}
            <div className={record.tab === 'GG One' ? '' : 'col-span-2'}>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
                <label className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Thời hạn mua
                </label>
                <div className="flex flex-wrap gap-1">
                  {[1, 3, 6, 12].map((m) => {
                    const targetLabel = formatPlanFromMonths(m);
                    const active = plan === targetLabel;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => handleQuickPlan(m)}
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold transition ${
                          active
                            ? 'bg-blue-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                            : 'bg-slate-100 text-slate-600 hover:bg-blue-600 hover:text-white dark:bg-white/10 dark:text-zinc-300'
                        }`}
                      >
                        {m}T
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => handleSelectPlan('Lifetime')}
                    className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-bold transition ${
                      lifetimeActive
                        ? 'bg-gradient-to-r from-fuchsia-600 to-amber-500 text-white shadow-[0_0_10px_rgba(217,70,239,0.45)]'
                        : 'bg-fuchsia-50 text-fuchsia-700 hover:bg-fuchsia-600 hover:text-white dark:bg-fuchsia-500/15 dark:text-fuchsia-300 dark:hover:bg-fuchsia-500 dark:hover:text-white'
                    }`}
                  >
                    <Sparkles className="h-2.5 w-2.5" />
                    Lifetime
                  </button>
                </div>
              </div>
              <SpringSelect
                ariaLabel="Chọn gói hoặc thời hạn"
                value={plan}
                onChange={handleSelectPlan}
                options={planSelectOptions}
                minMenuWidth={220}
                triggerClassName={
                  lifetimeActive
                    ? 'border-fuchsia-400/70 bg-fuchsia-50 text-fuchsia-700 shadow-[0_0_12px_rgba(217,70,239,0.2)] dark:border-fuchsia-400/50 dark:bg-fuchsia-500/15 dark:text-fuchsia-200'
                    : undefined
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                Ngày mua (dd-mm-yyyy)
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
                Ngày hết hạn (dd-mm-yyyy)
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
                Link Facebook / Zalo / SĐT
              </label>
              <input
                type="text"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="https://fb.com/... hoặc SĐT"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                Giá đã bán ({priceStr ? formatShortPriceVnd(Number(priceStr)) : '—'})
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={priceStr}
                onChange={(e) => setPriceStr(e.target.value)}
                placeholder="VD: 100, 360..."
                className="num w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-cyan-300"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
              Ghi chú (Cột {record.tab === 'YTB VN' ? 'K' : record.tab === 'GG One' ? 'L' : 'J'})
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: Khách quen, đã CK trước, hẹn gia hạn cuối tháng..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-white"
            />
          </div>

          {record.tab === 'YTB VN' && (
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={status}
                onChange={(e) => setStatus(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              Đang hoạt động (Cột B = TRUE)
            </label>
          )}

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
              {saving ? 'Đang lưu...' : mode === 'add' ? 'Thêm vào Sheet' : 'Lưu thay đổi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
