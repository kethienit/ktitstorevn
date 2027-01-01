import { ArrowRightLeft, Check, Copy, FileText, QrCode } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CurrencyInput } from '../../../components/input/CurrencyInput';
import { QuickAmountChips } from '../../../components/input/QuickAmountChips';
import { Card, FieldLabel } from '../../../components/ui/Card';
import { SegmentedControl } from '../../../components/ui/SegmentedControl';
import { SlidingTrack } from '../../../components/ui/SlidingTrack';
import {
  readEnglishNumber,
  readVietnameseNumber,
  type MoneyUnit,
  type ZeroTenStyle,
} from '../lib/numberToWords';

const QUICK_CHIPS = [
  { label: '100k', value: 100_000 },
  { label: '500k', value: 500_000 },
  { label: '1 triệu', value: 1_000_000 },
  { label: '2 triệu', value: 2_000_000 },
  { label: '5 triệu', value: 5_000_000 },
  { label: '10 triệu', value: 10_000_000 },
  { label: '50 triệu', value: 50_000_000 },
];

interface Props {
  digits: string;
  onChangeDigits: (d: string) => void;
  onSendToConverter: (vndDigits: string) => void;
}

export function NumberToWordsPanel({ digits, onChangeDigits, onSendToConverter }: Props) {
  const [zeroTen, setZeroTen] = useState<ZeroTenStyle>('le');
  const [unit, setUnit] = useState<MoneyUnit>('dong');
  const [capitalize, setCapitalize] = useState(true);
  const [copiedKey, setCopiedKey] = useState<'vi' | 'en' | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    };
  }, []);

  const normalized = digits || '0';
  const numValue = Number(normalized);

  const viText = useMemo(
    () => readVietnameseNumber(normalized, { zeroTen, unit, capitalize }),
    [normalized, zeroTen, unit, capitalize],
  );

  const enText = useMemo(
    () => readEnglishNumber(normalized, { unit, capitalize }),
    [normalized, unit, capitalize],
  );

  const copyText = async (key: 'vi' | 'en', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = window.setTimeout(() => {
        setCopiedKey((c) => (c === key ? null : c));
        copiedTimerRef.current = null;
      }, 2200);
    } catch {
      /* bỏ qua */
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
      {/* Cột trái: Nhập số tiền & Tùy chọn */}
      <div className="min-w-0 lg:col-span-5">
        <Card className="space-y-5">
          <div>
            <FieldLabel htmlFor="words-amount" hint="Hỗ trợ tới 18 chữ số">
              Số tiền cần đọc (VNĐ)
            </FieldLabel>
            <CurrencyInput
              id="words-amount"
              digits={digits}
              onChange={onChangeDigits}
              suffix="đ"
              maxDigits={18}
              size="md"
              placeholder="VD: 1.500.000"
            />
          </div>

          <QuickAmountChips
            chips={QUICK_CHIPS}
            current={Number.isSafeInteger(numValue) ? numValue : -1}
            onPick={(v) => onChangeDigits(String(v))}
          />

          <div className="space-y-4 border-t border-slate-100 pt-4 dark:border-gray-800">
            <div>
              <FieldLabel>Cách đọc hàng chục bằng 0</FieldLabel>
              <SegmentedControl<ZeroTenStyle>
                ariaLabel="Cách đọc hàng chục bằng 0"
                size="sm"
                value={zeroTen}
                onChange={setZeroTen}
                options={[
                  { value: 'le', label: 'lẻ (miền Nam)' },
                  { value: 'linh', label: 'linh (miền Bắc)' },
                ]}
              />
            </div>

            <div>
              <FieldLabel>Đơn vị hiển thị</FieldLabel>
              <SlidingTrack
                activeIndex={(['dong', 'dong_chan', 'vnd', 'none'] as const).indexOf(unit)}
                className="ktit-seg-track grid grid-cols-2 gap-1"
              >
                {(
                  [
                    { value: 'dong', label: 'đồng' },
                    { value: 'dong_chan', label: 'đồng chẵn' },
                    { value: 'vnd', label: 'VND' },
                    { value: 'none', label: 'Chỉ đọc số' },
                  ] as const
                ).map((opt) => {
                  const active = unit === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setUnit(opt.value)}
                      className={`ktit-seg-btn px-3 py-2 text-xs${
                        active ? ' is-active' : ''
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </SlidingTrack>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={capitalize}
                onChange={(e) => setCapitalize(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              Viết hoa chữ cái đầu
            </label>
          </div>
        </Card>
      </div>

      {/* Cột phải: Kết quả đọc Tiếng Việt & Tiếng Anh */}
      <div className="min-w-0 space-y-5 lg:col-span-7">
        {/* Kết quả Tiếng Việt */}
        <Card className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              <FileText className="h-4 w-4" /> Bằng chữ (Tiếng Việt)
            </span>
            <button
              type="button"
              onClick={() => copyText('vi', viText)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                copiedKey === 'vi'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-blue-600 text-white hover:bg-blue-700 dark:bg-blue-500'
              }`}
            >
              {copiedKey === 'vi' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedKey === 'vi' ? 'Đã sao chép' : 'Sao chép'}
            </button>
          </div>

          <div className="rounded-2xl border border-blue-100 bg-blue-50/50 p-4 text-lg font-bold leading-relaxed text-slate-900 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-white sm:p-5 sm:text-xl">
            {viText}
          </div>
        </Card>

        {/* Kết quả Tiếng Anh */}
        <Card className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Bằng chữ (Tiếng Anh – Chứng từ quốc tế)
            </span>
            <button
              type="button"
              onClick={() => copyText('en', enText)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                copiedKey === 'en'
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-600 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-200'
              }`}
            >
              {copiedKey === 'en' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedKey === 'en' ? 'Đã sao chép' : 'Copy English'}
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-base font-semibold leading-relaxed text-slate-700 dark:border-gray-800 dark:bg-gray-800/60 dark:text-slate-200">
            {enText}
          </div>
        </Card>

        {/* Hành động nhanh liên kết với VietQR & Ngoại tệ */}
        <div className="flex flex-wrap items-center gap-3">
          {digits && digits !== '0' && digits.length <= 11 && (
            <Link
              to={`/tao-ma-vietqr?amount=${digits}`}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-emerald-700"
            >
              <QrCode className="h-4 w-4" />
              Tạo mã VietQR với số tiền này
            </Link>
          )}
          <button
            type="button"
            onClick={() => onSendToConverter(digits || '1000000')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:text-blue-600 dark:border-gray-700 dark:bg-gray-900 dark:text-slate-200"
          >
            <ArrowRightLeft className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            Quy đổi số này sang ngoại tệ
          </button>
        </div>
      </div>

      {copiedKey && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-medium text-white shadow-2xl dark:bg-emerald-600"
        >
          <Check className="h-4 w-4 text-emerald-400 dark:text-white" />
          Đã sao chép bản đọc {copiedKey === 'vi' ? 'Tiếng Việt' : 'Tiếng Anh'}!
        </div>
      )}
    </div>
  );
}
