import { AlertTriangle, KeyRound, ShieldCheck, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useBackdropClose } from '../../hooks/useBackdropClose';
import { formatTotpCode, generateTotpCode } from '../lib/totp';
import type { VaultAccountInput, VaultAccountRecord, VaultTabName } from '../types';

interface Props {
  mode: 'add' | 'edit';
  tab: VaultTabName;
  record?: VaultAccountRecord;
  saving: boolean;
  onClose: () => void;
  onSave: (data: VaultAccountInput) => void;
}

export function VaultFormDialog({ mode, tab, record, saving, onClose, onSave }: Props) {
  const [name, setName] = useState(record?.name ?? '');
  const [code, setCode] = useState(record?.code ?? '');
  const [familyOwner, setFamilyOwner] = useState(record?.familyOwner ?? '');
  const [email, setEmail] = useState(record?.email ?? '');
  const [password, setPassword] = useState(record?.password ?? '');
  const [totpSecret, setTotpSecret] = useState(record?.totpSecret ?? '');
  const [country, setCountry] = useState(record?.country ?? '');
  const [card, setCard] = useState(record?.card ?? '');
  const [monthlyRenewDay, setMonthlyRenewDay] = useState(record?.monthlyRenewDay ?? '');
  const [capacity, setCapacity] = useState(record?.capacity ?? '');
  const [buyDate, setBuyDate] = useState(record?.buyDate ?? '');
  const [expireDate, setExpireDate] = useState(record?.expireDate ?? '');
  const [planType, setPlanType] = useState(record?.planType ?? '');
  const [price, setPrice] = useState(record?.price ?? '');
  const [source, setSource] = useState(record?.source ?? '');

  const [previewTotp, setPreviewTotp] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const trimmed = totpSecret.trim();
    if (!trimmed) {
      setPreviewTotp(null);
      return;
    }
    void generateTotpCode(trimmed).then((c) => {
      if (!cancelled) setPreviewTotp(c);
    });
    return () => {
      cancelled = true;
    };
  }, [totpSecret]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    onSave({
      tab,
      row: record?.row,
      name: name.trim(),
      code: code.trim(),
      familyOwner: familyOwner.trim(),
      email: email.trim(),
      password: password.trim(),
      totpSecret: totpSecret.trim(),
      country: country.trim(),
      card: card.trim(),
      monthlyRenewDay: monthlyRenewDay.trim(),
      capacity: capacity.trim(),
      buyDate: buyDate.trim(),
      expireDate: expireDate.trim(),
      planType: planType.trim(),
      price: price.trim(),
      source: source.trim(),
    });
  };

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-blue-500 dark:border-white/10 dark:bg-white/[0.05] dark:text-white dark:focus:border-cyan-400';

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
      <div className="cyber-pricing-card max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-gray-900">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-blue-600 dark:text-cyan-400" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {mode === 'add' ? 'Thêm tài khoản gốc' : `Chỉnh sửa dòng #${record?.row}`} · {tab}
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

        {record?.sharedCreds && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-300/60 bg-amber-50/90 px-3 py-2 text-xs text-amber-800 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Dòng này đang <strong>gộp chung (merge)</strong> Email / Mật khẩu / 2FA trên Sheet.
              Khi sửa 3 trường này sẽ tự cập nhật vào ô đầu vùng gộp để không làm vỡ cấu trúc Sheet.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {/* Định danh tài khoản */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {tab === 'GG One' && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Mã (Cột B)
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="VD: 01 - 10TB"
                  className={inputClass}
                />
              </div>
            )}
            <div className={tab === 'GG One' ? '' : 'sm:col-span-2'}>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                Tên tài khoản *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  tab === 'YTB VN'
                    ? 'VD: KTIT 01'
                    : tab === 'Office 365'
                      ? 'VD: KTIT OF 02 2026'
                      : 'VD: Mail chủ 01'
                }
                className={inputClass}
              />
            </div>
          </div>

          {tab === 'GG One' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Chủ Family (Cột C)
                </label>
                <input
                  type="text"
                  value={familyOwner}
                  onChange={(e) => setFamilyOwner(e.target.value)}
                  placeholder="Tên chủ Family"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Dung lượng (Cột H)
                </label>
                <input
                  type="text"
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  placeholder="VD: 2TB, 5TB, 10TB"
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {/* Email & Mật khẩu */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                Email đăng nhập
              </label>
              <input
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@gmail.com"
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                Mật khẩu
              </label>
              <input
                type="text"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mật khẩu tài khoản"
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>

          {/* Secret 2FA + Xem trước mã 6 số */}
          <div>
            <div className="mb-1 flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-600 dark:text-zinc-300">
                Chuỗi 2FA (Base32)
              </label>
              {totpSecret.trim() && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[11px] font-bold ${
                    previewTotp
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                      : 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300'
                  }`}
                >
                  <ShieldCheck className="h-3 w-3" />
                  {previewTotp ? `Mã hiện tại: ${formatTotpCode(previewTotp)}` : 'Base32 chưa hợp lệ'}
                </span>
              )}
            </div>
            <input
              type="text"
              value={totpSecret}
              onChange={(e) => setTotpSecret(e.target.value)}
              placeholder="VD: JBSW Y3DP EHPK 3PXP (có thể chứa khoảng trắng)"
              className={`${inputClass} font-mono`}
            />
          </div>

          {/* Các trường riêng theo từng tab */}
          {tab === 'YTB VN' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Quốc gia Đăng ký
                </label>
                <input
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="VD: Việt Nam, Ấn Độ"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Thẻ gia hạn
                </label>
                <input
                  type="text"
                  value={card}
                  onChange={(e) => setCard(e.target.value)}
                  placeholder="VD: Visa 1234"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Ngày gia hạn hằng tháng
                </label>
                <input
                  type="text"
                  value={monthlyRenewDay}
                  onChange={(e) => setMonthlyRenewDay(e.target.value)}
                  placeholder="VD: Ngày 15"
                  className={inputClass}
                />
              </div>
            </div>
          )}

          {(tab === 'GG One' || tab === 'Office 365') && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  {tab === 'Office 365' ? 'Ngày Mua Fam (dd-mm-yyyy)' : 'Ngày mua (dd-mm-yyyy)'}
                </label>
                <input
                  type="text"
                  value={buyDate}
                  onChange={(e) => setBuyDate(e.target.value)}
                  placeholder="dd-mm-yyyy"
                  className={`${inputClass} num`}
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
                  placeholder="dd-mm-yyyy"
                  className={`${inputClass} num`}
                />
              </div>
            </div>
          )}

          {tab === 'Office 365' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Loại (Cột I)
                </label>
                <input
                  type="text"
                  value={planType}
                  onChange={(e) => setPlanType(e.target.value)}
                  placeholder="VD: Family 1 năm"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Giá nhập (Cột J)
                </label>
                <input
                  type="text"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="VD: 500k"
                  className={`${inputClass} num`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-zinc-300">
                  Nguồn (Cột K)
                </label>
                <input
                  type="text"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  placeholder="VD: NCC A"
                  className={inputClass}
                />
              </div>
            </div>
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
              {saving ? 'Đang lưu...' : mode === 'add' ? 'Thêm vào MK KTIT APP' : 'Lưu thay đổi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
