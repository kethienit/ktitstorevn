import { BookmarkPlus, Check, RotateCcw, ShieldCheck, Sparkles, Wallet } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CurrencyInput } from '../../components/input/CurrencyInput';
import { QuickAmountChips } from '../../components/input/QuickAmountChips';
import { Card, FieldLabel } from '../../components/ui/Card';
import { SITE_CONFIG } from '../../data/siteConfig';
import { onlyDigits } from '../../lib/format';
import { BankCombobox } from './components/BankCombobox';
import { QrCardPreview } from './components/QrCardPreview';
import { SavedAccountsBar } from './components/SavedAccountsBar';
import { BANKS, findBank, type BankInfo } from './data/banks';
import { useSavedAccounts, type SavedBankAccount } from './hooks/useSavedAccounts';
import type { QrTemplate } from './lib/renderQrCard';
import { getAmountSuggestions } from './lib/amountSuggestions';
import { buildVietQrPayload, removeVietnameseTones, sanitizeAccountNo, sanitizeMemo } from './lib/vietqrPayload';

export default function VietQrGenerator() {
  const [searchParams] = useSearchParams();
  const { accounts, saveAccount, removeAccount, reorderAccounts } = useSavedAccounts();

  // Đọc sẵn tham số URL (VD: bấm từ trang Bảng giá hoặc mở link thanh toán được chia sẻ)
  const initialBank: BankInfo = useMemo(() => {
    const qBank = searchParams.get('bank');
    if (qBank) {
      const found = findBank(qBank);
      if (found) return found;
    }
    return findBank(SITE_CONFIG.payment.bankCode) ?? BANKS[0];
  }, [searchParams]);

  const hasUrlParams = Boolean(searchParams.get('acc') || searchParams.get('amount') || searchParams.get('memo'));

  const [bank, setBank] = useState<BankInfo>(initialBank);
  const [accountNo, setAccountNo] = useState<string>(() =>
    sanitizeAccountNo(searchParams.get('acc') ?? SITE_CONFIG.payment.accountNo),
  );
  const [accountName, setAccountName] = useState<string>(() =>
    searchParams.get('name') ?? SITE_CONFIG.payment.accountName,
  );
  const [amountDigits, setAmountDigits] = useState<string>(() =>
    onlyDigits(searchParams.get('amount') ?? '').slice(0, 12),
  );
  const [memo, setMemo] = useState<string>(() => searchParams.get('memo') ?? '');
  const [stripDiacritics, setStripDiacritics] = useState(true);
  const [template, setTemplate] = useState<QrTemplate>('full');
  const [showBranding, setShowBranding] = useState(true);
  const [justSaved, setJustSaved] = useState(false);
  const savedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current);
    };
  }, []);

  const amount = Number(amountDigits || 0);
  const amountSuggestions = useMemo(() => getAmountSuggestions(amountDigits), [amountDigits]);
  const cleanedMemo = useMemo(() => sanitizeMemo(memo, stripDiacritics), [memo, stripDiacritics]);

  const payload = useMemo(
    () =>
      buildVietQrPayload({
        bankBin: bank.bin,
        accountNo,
        amount,
        memo,
        stripDiacritics,
      }),
    [bank.bin, accountNo, amount, memo, stripDiacritics],
  );

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const parts: string[] = [
      `bank=${encodeURIComponent(bank.code)}`,
      `account=${encodeURIComponent(accountNo)}`,
    ];
    const nameSlug = removeVietnameseTones(accountName).toUpperCase().replace(/\s+/g, '-');
    if (nameSlug) parts.push(`name=${encodeURIComponent(nameSlug)}`);
    if (amount > 0) parts.push(`amount=${amount}`);
    if (cleanedMemo) parts.push(`memo=${encodeURIComponent(cleanedMemo)}`);
    if (template !== 'full') parts.push(`template=${template}`);
    if (template === 'full' && !showBranding) parts.push('brand=0');
    return `${window.location.origin}/tao-ma-vietqr?${parts.join('&')}`;
  }, [bank.code, accountNo, accountName, amount, cleanedMemo, template, showBranding]);

  const handleSaveAccount = () => {
    if (accountNo.length < 3) return;
    saveAccount({
      bankCode: bank.code,
      accountNo,
      accountName: accountName.trim().toUpperCase(),
    });
    setJustSaved(true);
    if (savedTimerRef.current !== null) window.clearTimeout(savedTimerRef.current);
    savedTimerRef.current = window.setTimeout(() => {
      setJustSaved(false);
      savedTimerRef.current = null;
    }, 2000);
  };

  const handlePickSaved = (acc: SavedBankAccount) => {
    const found = findBank(acc.bankCode);
    if (found) setBank(found);
    setAccountNo(acc.accountNo);
    setAccountName(acc.accountName);
  };

  const handleReset = () => {
    setAccountNo('');
    setAccountName('');
    setAmountDigits('');
    setMemo('');
  };

  return (
    <div className="space-y-5">
      {/* Banner thông báo nếu mở trực tiếp từ gói trên Bảng giá KTIT Store */}
      {hasUrlParams && accountNo === SITE_CONFIG.payment.accountNo && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs text-emerald-900 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-200">
          <div className="flex items-start gap-2 font-medium leading-relaxed">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>
              Đang hiển thị mã QR thanh toán chính chủ của <strong>{SITE_CONFIG.name}</strong> (BIDV{' '}
              <strong className="num">{SITE_CONFIG.payment.accountNo}</strong> / Alias{' '}
              <strong>{SITE_CONFIG.payment.accountAlias}</strong> · MoMo:{' '}
              <strong className="num">{SITE_CONFIG.payment.momoPhone}</strong>).
            </span>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="font-bold text-emerald-700 underline hover:text-emerald-800 dark:text-emerald-300"
          >
            Tạo QR cho tài khoản khác
          </button>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
        {/* Cột trái: Form nhập thông tin */}
        <div className="min-w-0 space-y-5 lg:col-span-7">
          <Card className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                  <Wallet className="h-5 w-5" />
                </span>
                <div>
                  <h1 className="text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                    Tạo Mã Chuyển Khoản VietQR
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Sinh mã trực tiếp trên trình duyệt – 100% bảo mật, không lưu dữ liệu lên server
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleReset}
                title="Xóa trắng để nhập tài khoản mới"
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-gray-800 dark:hover:text-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" /> Nhập mới
              </button>
            </div>

            <SavedAccountsBar
              accounts={accounts}
              activeBankCode={bank.code}
              activeAccountNo={accountNo}
              onPick={handlePickSaved}
              onRemove={removeAccount}
              onReorder={reorderAccounts}
            />

            <BankCombobox value={bank} onChange={setBank} />

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="vietqr-acc" hint="Hỗ trợ STK hoặc Nickname">
                  Số tài khoản
                </FieldLabel>
                <input
                  id="vietqr-acc"
                  type="text"
                  autoComplete="off"
                  placeholder="VD: 8893911905"
                  value={accountNo}
                  onChange={(e) => setAccountNo(sanitizeAccountNo(e.target.value))}
                  className="num w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3.5 py-3 text-base font-bold tracking-wide text-slate-900 transition-colors placeholder:font-normal placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800/60 dark:text-white"
                />
              </div>

              <div>
                <FieldLabel htmlFor="vietqr-name" hint="Tùy chọn">
                  Tên chủ tài khoản
                </FieldLabel>
                <input
                  id="vietqr-name"
                  type="text"
                  autoComplete="off"
                  placeholder="VD: VO KE THIEN"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value.slice(0, 40))}
                  className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3.5 py-3 text-base font-semibold uppercase text-slate-900 transition-colors placeholder:normal-case placeholder:font-normal placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800/60 dark:text-white"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <FieldLabel htmlFor="vietqr-amount" hint="Để trống = QR tĩnh (tự nhập tiền)">
                  Số tiền chuyển khoản
                </FieldLabel>
                <CurrencyInput
                  id="vietqr-amount"
                  digits={amountDigits}
                  onChange={setAmountDigits}
                  suffix="đ"
                  maxDigits={11}
                  size="md"
                  placeholder="0 (Tùy chọn)"
                />
              </div>
              <QuickAmountChips
                chips={amountSuggestions}
                current={amount}
                onPick={(v) => setAmountDigits(v <= 0 ? '' : String(v))}
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <label htmlFor="vietqr-memo" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Nội dung chuyển khoản <span className="text-xs font-normal text-slate-400">({cleanedMemo.length}/50)</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <input
                    type="checkbox"
                    checked={stripDiacritics}
                    onChange={(e) => setStripDiacritics(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  Tự bỏ dấu tiếng Việt
                </label>
              </div>
              <input
                id="vietqr-memo"
                type="text"
                maxLength={60}
                placeholder="VO KE THIEN chuyen tien"
                value={memo}
                onChange={(e) => setMemo(e.target.value)}
                className="w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3.5 py-3 text-sm font-medium text-slate-900 transition-colors placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800/60 dark:text-white"
              />
              {memo && cleanedMemo !== memo && stripDiacritics && (
                <p className="mt-1.5 text-xs text-slate-400">
                  Nội dung mã hóa trong QR: <span className="font-semibold text-slate-600 dark:text-slate-300">{cleanedMemo}</span>
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-gray-800">
              <button
                type="button"
                onClick={handleSaveAccount}
                disabled={accountNo.length < 3}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-45 ${
                  justSaved
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500'
                }`}
              >
                {justSaved ? <Check className="h-4 w-4" /> : <BookmarkPlus className="h-4 w-4" />}
                {justSaved ? 'Đã lưu tài khoản này!' : 'Lưu tài khoản này để dùng nhanh'}
              </button>

              <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                <ShieldCheck className="h-4 w-4 text-emerald-500" /> Chuẩn NAPAS 247 (EMVCo)
              </span>
            </div>
          </Card>
        </div>

        {/* Cột phải: Thẻ QR xem trước & xuất file */}
        <div className="min-w-0 lg:sticky lg:top-20 lg:col-span-5 lg:self-start">
          <QrCardPreview
            payload={payload}
            bank={bank}
            accountNo={accountNo}
            accountName={accountName}
            amount={amount}
            memo={cleanedMemo}
            template={template}
            showBranding={showBranding}
            onChangeTemplate={setTemplate}
            onToggleBranding={() => setShowBranding((b) => !b)}
            shareUrl={shareUrl}
          />
        </div>
      </div>
    </div>
  );
}
