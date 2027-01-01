import { ArrowLeftRight, Check, Copy, RefreshCw, WifiOff } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Card } from '../../../components/ui/Card';
import {
  COMPARE_CODES,
  CURRENCY_MAP,
  convertCurrency,
  formatCurrencyValue,
} from '../data/currencies';
import { useExchangeRates } from '../hooks/useExchangeRates';
import { readVietnameseNumber } from '../lib/numberToWords';
import { CurrencySelect } from './CurrencySelect';

interface Props {
  amountText: string;
  fromCode: string;
  toCode: string;
  onChangeAmount: (v: string) => void;
  onChangeFrom: (code: string) => void;
  onChangeTo: (code: string) => void;
}

export function CurrencyConverterPanel({
  amountText,
  fromCode,
  toCode,
  onChangeAmount,
  onChangeFrom,
  onChangeTo,
}: Props) {
  const { rates, source, updatedAt, loading, error, refresh } = useExchangeRates();
  const [copied, setCopied] = useState(false);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    };
  }, []);

  const amount = useMemo(() => {
    const cleaned = amountText.replace(/,/g, '.').replace(/[^\d.]/g, '');
    const n = Number(cleaned);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  }, [amountText]);

  const result = useMemo(
    () => convertCurrency(amount, fromCode, toCode, rates),
    [amount, fromCode, toCode, rates],
  );

  const unitRate = useMemo(() => convertCurrency(1, fromCode, toCode, rates), [fromCode, toCode, rates]);

  // Tự động đọc bằng chữ tiếng Việt khi đồng tiền đích hoặc gốc là VND
  const vndWords = useMemo(() => {
    if (toCode === 'VND' && result > 0) {
      return readVietnameseNumber(Math.round(result), { zeroTen: 'le', unit: 'dong', capitalize: true });
    }
    if (fromCode === 'VND' && amount > 0) {
      return readVietnameseNumber(Math.round(amount), { zeroTen: 'le', unit: 'dong', capitalize: true });
    }
    return '';
  }, [fromCode, toCode, amount, result]);

  const comparisons = useMemo(
    () =>
      COMPARE_CODES.map((code) => ({
        info: CURRENCY_MAP.get(code)!,
        value: convertCurrency(amount, fromCode, code, rates),
      })),
    [amount, fromCode, rates],
  );

  const handleSwap = () => {
    const prevFrom = fromCode;
    onChangeFrom(toCode);
    onChangeTo(prevFrom);
  };

  const handleCopyResult = async () => {
    const text = `${formatCurrencyValue(result, toCode)} ${toCode}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copiedTimerRef.current = null;
      }, 2000);
    } catch {
      /* bỏ qua */
    }
  };

  const updatedLabel = updatedAt
    ? new Date(updatedAt).toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
      })
    : null;

  return (
    <div className="space-y-6">
      <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
        {/* Cột trái: Form chuyển đổi */}
        <div className="min-w-0 lg:col-span-6">
          <Card className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Quy đổi ngoại tệ
              </span>

              <button
                type="button"
                onClick={refresh}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600 transition-colors hover:bg-blue-50 hover:text-blue-600 disabled:opacity-60 dark:bg-gray-800 dark:text-slate-300"
              >
                <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
                {loading
                  ? 'Đang cập nhật...'
                  : source === 'fallback' || error
                    ? 'Làm mới tỷ giá'
                    : `Cập nhật ${updatedLabel ?? ''}`}
              </button>
            </div>

            {(source === 'fallback' || error) && (
              <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                <WifiOff className="h-3.5 w-3.5 shrink-0" />
                Đang dùng tỷ giá tham khảo offline (nhấn &ldquo;Làm mới tỷ giá&rdquo; khi có mạng).
              </div>
            )}

            <div>
              <label htmlFor="fx-amount" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Số tiền cần chuyển đổi
              </label>
              <div className="relative">
                <input
                  id="fx-amount"
                  type="text"
                  inputMode="decimal"
                  value={amountText}
                  onChange={(e) => onChangeAmount(e.target.value.replace(/[^\d.,]/g, '').slice(0, 18))}
                  placeholder="VD: 100"
                  className="num w-full rounded-xl border-2 border-slate-200 bg-slate-50 py-2.5 pl-3.5 pr-16 text-lg font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800/60 dark:text-white"
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400">
                  {fromCode}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
              <CurrencySelect label="Từ loại tiền" value={fromCode} onChange={onChangeFrom} />
              <button
                type="button"
                onClick={handleSwap}
                title="Đảo chiều 2 loại tiền"
                aria-label="Đảo chiều 2 loại tiền"
                className="mx-auto grid h-11 w-11 place-items-center rounded-xl border border-slate-200 bg-white text-blue-600 shadow-sm transition-all hover:border-blue-400 hover:bg-blue-50 active:scale-95 dark:border-gray-700 dark:bg-gray-800 dark:text-blue-400"
              >
                <ArrowLeftRight className="h-4 w-4" />
              </button>
              <CurrencySelect label="Sang loại tiền" value={toCode} onChange={onChangeTo} />
            </div>
          </Card>
        </div>

        {/* Cột phải: Kết quả quy đổi & đọc chữ VND */}
        <div className="min-w-0 lg:col-span-6">
          <Card className="flex h-full flex-col justify-between space-y-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Kết quả quy đổi
                </span>
                <button
                  type="button"
                  onClick={handleCopyResult}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                    copied
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-blue-600 dark:bg-gray-800 dark:text-slate-200'
                  }`}
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Đã chép' : 'Sao chép'}
                </button>
              </div>

              <div className="mt-4 rounded-2xl border border-blue-100 bg-blue-50/50 p-5 dark:border-blue-500/20 dark:bg-blue-500/10">
                <div className="num text-sm text-slate-500 dark:text-slate-400">
                  {formatCurrencyValue(amount, fromCode)} {fromCode} =
                </div>
                <div className="num mt-1 break-all text-3xl font-extrabold tracking-tight text-blue-600 dark:text-blue-400 sm:text-4xl">
                  {formatCurrencyValue(result, toCode)}{' '}
                  <span className="text-xl font-bold text-slate-500 dark:text-slate-400">{toCode}</span>
                </div>
                <div className="num mt-3 text-xs text-slate-500 dark:text-slate-400">
                  1 {fromCode} ≈ <span className="font-semibold text-slate-700 dark:text-slate-200">{formatCurrencyValue(unitRate, toCode)} {toCode}</span>
                </div>
              </div>

              {vndWords && (
                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-gray-800 dark:bg-gray-800/60">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Đọc bằng chữ ({toCode === 'VND' ? 'Kết quả VND' : 'Số tiền VND'})
                  </div>
                  <p className="mt-1 text-sm font-bold text-slate-800 dark:text-slate-100">{vndWords}</p>
                </div>
              )}
            </div>

            <p className="text-[11px] text-slate-400 dark:text-slate-500">
              Nguồn tỷ giá tham khảo thị trường từ open.er-api.com (tự động lưu đệm 6 giờ). Tỷ giá giao dịch thực tế có thể chênh lệch tùy ngân hàng.
            </p>
          </Card>
        </div>
      </div>

      {/* Bảng quy đổi nhanh sang 6 ngoại tệ phổ biến */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Quy đổi nhanh sang 6 đồng tiền phổ biến
          </h2>
          <span className="num text-xs text-slate-400">
            Cơ sở: {formatCurrencyValue(amount, fromCode)} {fromCode}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {comparisons.map(({ info, value }) => (
            <button
              key={info.code}
              type="button"
              onClick={() => onChangeTo(info.code)}
              className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-all ${
                toCode === info.code
                  ? 'border-blue-500 bg-blue-50/70 dark:border-blue-400 dark:bg-blue-500/15'
                  : 'border-slate-200 bg-slate-50/70 hover:border-blue-300 dark:border-gray-800 dark:bg-gray-800/50'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <span className="text-2xl leading-none">{info.flag}</span>
                <span>
                  <span className="block text-sm font-bold text-slate-900 dark:text-white">{info.code}</span>
                  <span className="block text-[11px] text-slate-400">{info.nameVi}</span>
                </span>
              </span>
              <span className="num text-right text-sm font-bold text-slate-900 dark:text-slate-100">
                {formatCurrencyValue(value, info.code)}
              </span>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}
