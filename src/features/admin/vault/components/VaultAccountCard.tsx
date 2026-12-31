import {
  Calendar,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  Globe,
  HardDrive,
  KeyRound,
  Link2,
  Mail,
  Pencil,
  ShieldCheck,
  Store,
  Tag,
  Trash2,
  User,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { computeRemainingDays } from '../../lib/customerLogic';
import { formatTotpCode, generateTotpCode } from '../lib/totp';
import type { VaultAccountRecord } from '../types';

interface Props {
  record: VaultAccountRecord;
  totpWindow: number;
  remainingSec: number;
  saving?: boolean;
  readOnly?: boolean;
  onEdit: (record: VaultAccountRecord) => void;
  onDelete: (record: VaultAccountRecord) => void;
  onCopy: (label: string, value: string) => void;
}

export function VaultAccountCard({
  record,
  totpWindow,
  remainingSec,
  saving = false,
  readOnly = false,
  onEdit,
  onDelete,
  onCopy,
}: Props) {
  const [showPass, setShowPass] = useState(false);
  const [showSecret, setShowSecret] = useState(false);
  const [totpCode, setTotpCode] = useState<string | null>(null);
  const [totpInvalid, setTotpInvalid] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const secret = record.totpSecret.trim();
    if (!secret) {
      setTotpCode(null);
      setTotpInvalid(false);
      return;
    }

    void generateTotpCode(secret, totpWindow * 30_000).then((code) => {
      if (cancelled) return;
      if (code) {
        setTotpCode(code);
        setTotpInvalid(false);
      } else {
        setTotpCode(null);
        setTotpInvalid(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [record.totpSecret, totpWindow]);

  const remainingDays = record.expireDate ? computeRemainingDays(record.expireDate) : null;
  const expiryBadgeClass =
    remainingDays === null
      ? ''
      : remainingDays < 0
        ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-300'
        : remainingDays <= 7
          ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-300'
          : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300';

  const expiryText =
    remainingDays === null
      ? ''
      : remainingDays < 0
        ? `Quá hạn ${Math.abs(remainingDays)} ngày`
        : remainingDays === 0
          ? 'Hết hạn hôm nay'
          : `Còn ${remainingDays} ngày`;

  const urgentTotp = remainingSec <= 5;
  const pct = Math.max(0, Math.min(100, (remainingSec / 30) * 100));

  return (
    <div
      className={`cyber-pricing-card rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm transition dark:border-white/10 dark:bg-white/[0.03] ${
        saving ? 'opacity-60' : ''
      }`}
    >
      {/* Header: Tên / Mã + Metadata nổi bật + Nút Sửa / Xóa */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="num rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-white/10 dark:text-zinc-400">
              #{record.row}
            </span>
            {record.code && (
              <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-extrabold text-blue-700 dark:bg-sky-500/20 dark:text-sky-300">
                {record.code}
              </span>
            )}
            <h3 className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
              {record.name || record.code || record.email || `Dòng ${record.row}`}
            </h3>
            {record.sharedCreds && (
              <span
                title="Đang merge chung Email / Mật khẩu / 2FA với dòng kế bên trên Sheet"
                className="inline-flex items-center gap-1 rounded-full border border-violet-300/60 bg-violet-50 px-2 py-0.5 text-[10px] font-bold text-violet-700 dark:border-violet-400/40 dark:bg-violet-500/15 dark:text-violet-300"
              >
                <Link2 className="h-2.5 w-2.5" />
                Dùng chung TK
              </span>
            )}
            {expiryText && (
              <span
                className={`inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-bold ${expiryBadgeClass}`}
              >
                {expiryText}
              </span>
            )}
          </div>

          {/* Các nhãn đặc trưng theo từng tab */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-zinc-400">
            {record.tab === 'YTB VN' && (
              <>
                {record.monthlyRenewDay && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-red-50 px-2 py-0.5 font-bold text-red-700 dark:bg-red-500/15 dark:text-red-300">
                    <Calendar className="h-3 w-3" />
                    Gia hạn: {record.monthlyRenewDay}
                  </span>
                )}
                {record.country && (
                  <span className="inline-flex items-center gap-1">
                    <Globe className="h-3 w-3" />
                    {record.country}
                  </span>
                )}
                {record.card && (
                  <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-zinc-200">
                    <CreditCard className="h-3 w-3" />
                    {record.card}
                  </span>
                )}
              </>
            )}

            {record.tab === 'GG One' && (
              <>
                {record.familyOwner && (
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-zinc-200">
                    <User className="h-3 w-3" />
                    Chủ Fam: {record.familyOwner}
                  </span>
                )}
                {record.capacity && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-sky-50 px-2 py-0.5 font-bold text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
                    <HardDrive className="h-3 w-3" />
                    {record.capacity}
                  </span>
                )}
                {record.buyDate && (
                  <span>
                    Mua: <span className="num">{record.buyDate}</span>
                  </span>
                )}
                {record.expireDate && (
                  <span>
                    Hết hạn:{' '}
                    <strong className="num text-slate-800 dark:text-zinc-100">
                      {record.expireDate}
                    </strong>
                  </span>
                )}
              </>
            )}

            {record.tab === 'Office 365' && (
              <>
                {record.planType && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-orange-50 px-2 py-0.5 font-bold text-orange-700 dark:bg-orange-500/15 dark:text-orange-300">
                    <Tag className="h-3 w-3" />
                    {record.planType}
                  </span>
                )}
                {record.price && (
                  <span className="num font-bold text-emerald-700 dark:text-emerald-300">
                    Giá: {record.price}
                  </span>
                )}
                {record.source && (
                  <span className="inline-flex items-center gap-1">
                    <Store className="h-3 w-3" />
                    Nguồn: <strong className="text-slate-700 dark:text-zinc-200">{record.source}</strong>
                  </span>
                )}
                {record.buyDate && (
                  <span>
                    Mua: <span className="num">{record.buyDate}</span>
                  </span>
                )}
                {record.expireDate && (
                  <span>
                    Hết hạn:{' '}
                    <strong className="num text-slate-800 dark:text-zinc-100">
                      {record.expireDate}
                    </strong>
                  </span>
                )}
              </>
            )}
          </div>
        </div>

        {!readOnly && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={saving}
              onClick={() => onEdit(record)}
              title="Chỉnh sửa tài khoản"
              className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:border-blue-400 hover:text-blue-600 dark:border-white/10 dark:bg-white/[0.05] dark:text-zinc-300 dark:hover:text-cyan-300"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => onDelete(record)}
              title="Xóa tài khoản (xóa trắng các ô an toàn)"
              className="grid h-8 w-8 place-items-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Khối thông tin bảo mật: Email | Mật khẩu | Mã 2FA TOTP 6 số */}
      <div className="mt-3 grid gap-2.5 md:grid-cols-3">
        {/* Email */}
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2 dark:border-white/10 dark:bg-white/[0.03]">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              <Mail className="h-3 w-3" />
              Email
            </div>
            <div className="mt-0.5 truncate font-mono text-xs font-semibold text-slate-900 dark:text-zinc-100">
              {record.email || '—'}
            </div>
          </div>
          {record.email && (
            <button
              type="button"
              onClick={() => onCopy('Email', record.email)}
              title="Sao chép Email"
              className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-blue-400 hover:text-blue-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300 dark:hover:text-cyan-300"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Mật khẩu */}
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2 dark:border-white/10 dark:bg-white/[0.03]">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              <KeyRound className="h-3 w-3" />
              Mật khẩu
            </div>
            <div className="mt-0.5 truncate font-mono text-xs font-semibold text-slate-900 dark:text-zinc-100">
              {!record.password ? '—' : showPass ? record.password : '••••••••••'}
            </div>
          </div>
          {record.password && (
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                title={showPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                className="grid h-7 w-7 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-slate-800 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300 dark:hover:text-white"
              >
                {showPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => onCopy('Mật khẩu', record.password)}
                title="Sao chép Mật khẩu"
                className="grid h-7 w-7 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-blue-400 hover:text-blue-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300 dark:hover:text-cyan-300"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Mã 2FA TOTP 6 số + Secret */}
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2 dark:border-white/10 dark:bg-white/[0.03]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              <ShieldCheck className="h-3 w-3" />
              2FA (TOTP)
            </div>
            {totpCode && (
              <span
                className={`num text-[10px] font-extrabold ${
                  urgentTotp
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-cyan-600 dark:text-cyan-400'
                }`}
              >
                {remainingSec}s
              </span>
            )}
          </div>

          {totpCode ? (
            <div className="mt-1 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onCopy('Mã 2FA 6 số', totpCode)}
                  title="Bấm để sao chép mã 2FA 6 số"
                  className="num inline-flex items-center gap-1.5 rounded-lg bg-blue-600/10 px-2.5 py-1 font-mono text-base font-extrabold tracking-widest text-blue-700 transition hover:bg-blue-600/20 dark:bg-cyan-500/15 dark:text-cyan-300 dark:hover:bg-cyan-500/25"
                >
                  {formatTotpCode(totpCode)}
                  <Copy className="h-3 w-3 opacity-75" />
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setShowSecret((v) => !v)}
                    title={showSecret ? 'Ẩn chuỗi Secret 2FA' : 'Hiện chuỗi Secret 2FA'}
                    className="grid h-7 w-7 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-slate-800 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300 dark:hover:text-white"
                  >
                    {showSecret ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onCopy('Secret 2FA', record.totpSecret)}
                    title="Sao chép chuỗi Secret 2FA gốc"
                    className="grid h-7 w-7 place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-blue-400 hover:text-blue-600 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300 dark:hover:text-cyan-300"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Thanh tiến trình đếm ngược 30 giây */}
              <div className="h-1 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    urgentTotp ? 'bg-rose-500' : 'bg-cyan-500'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>

              {showSecret && (
                <div className="truncate rounded bg-slate-200/70 px-2 py-0.5 font-mono text-[10px] text-slate-700 dark:bg-white/10 dark:text-zinc-300">
                  {record.totpSecret}
                </div>
              )}
            </div>
          ) : (
            <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-400 dark:text-zinc-500">
              <span>{totpInvalid ? 'Secret 2FA không hợp lệ' : 'Chưa có 2FA'}</span>
              {record.totpSecret && (
                <button
                  type="button"
                  onClick={() => onCopy('2FA', record.totpSecret)}
                  className="text-[11px] font-semibold text-blue-600 hover:underline dark:text-cyan-400"
                >
                  Copy gốc
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
