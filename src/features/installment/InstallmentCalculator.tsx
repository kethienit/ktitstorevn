import { ChevronDown, CreditCard, Landmark, Percent, Smartphone, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CurrencyInput } from '../../components/input/CurrencyInput';
import { QuickAmountChips } from '../../components/input/QuickAmountChips';
import { Card, FieldLabel } from '../../components/ui/Card';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { formatNum, formatVnd, onlyDigits } from '../../lib/format';
import { InstallmentResultView } from './components/InstallmentResultView';
import {
  calculateInstallment,
  type FeeMode,
  type InterestMethod,
  type RateUnit,
} from './lib/installment';

const PRICE_CHIPS = [
  { label: '10 triệu', value: 10_000_000 },
  { label: '20 triệu', value: 20_000_000 },
  { label: '30 triệu', value: 30_000_000 },
  { label: '50 triệu', value: 50_000_000 },
  { label: '100 triệu', value: 100_000_000 },
  { label: '500 triệu', value: 500_000_000 },
];

const DOWN_PCT_CHIPS = [0, 20, 30, 50];
const MONTH_CHIPS = [3, 6, 9, 12, 18, 24, 36];

interface PresetConfig {
  id: string;
  label: string;
  desc: string;
  price: number;
  downPct: number;
  months: number;
  rate: string;
  rateUnit: RateUnit;
  method: InterestMethod;
  convVal: string;
  convMode: FeeMode;
  insVal: string;
  collFee: string;
}

const PRESETS: PresetConfig[] = [
  {
    id: 'cc0',
    label: 'Trả góp 0% thẻ tín dụng',
    desc: 'Lãi 0% · Phí chuyển đổi 5%',
    price: 25_000_000,
    downPct: 0,
    months: 12,
    rate: '0',
    rateUnit: 'month',
    method: 'annuity',
    convVal: '5',
    convMode: 'percent',
    insVal: '0',
    collFee: '0',
  },
  {
    id: 'phone_bike',
    label: 'Điện thoại / Xe máy (Cty TC)',
    desc: 'Trả trước 20% · Lãi phẳng 2%/tháng',
    price: 25_000_000,
    downPct: 20,
    months: 12,
    rate: '2',
    rateUnit: 'month',
    method: 'flat',
    convVal: '0',
    convMode: 'percent',
    insVal: '0',
    collFee: '12000',
  },
  {
    id: 'bank_loan',
    label: 'Vay tiêu dùng ngân hàng',
    desc: 'Dư nợ giảm dần · 12%/năm',
    price: 100_000_000,
    downPct: 0,
    months: 24,
    rate: '12',
    rateUnit: 'year',
    method: 'annuity',
    convVal: '0',
    convMode: 'percent',
    insVal: '0',
    collFee: '0',
  },
];

export default function InstallmentCalculator() {
  const [priceDigits, setPriceDigits] = useState('25000000');
  const [downMode, setDownMode] = useState<'percent' | 'vnd'>('percent');
  const [downPercentText, setDownPercentText] = useState('20');
  const [downVndDigits, setDownVndDigits] = useState('5000000');
  const [monthsText, setMonthsText] = useState('12');
  const [rateText, setRateText] = useState('2');
  const [rateUnit, setRateUnit] = useState<RateUnit>('month');
  const [method, setMethod] = useState<InterestMethod>('flat');

  // Phí đi kèm (thu gọn mặc định)
  const [feesOpen, setFeesOpen] = useState(false);
  const [convFeeText, setConvFeeText] = useState('0');
  const [convFeeMode, setConvFeeMode] = useState<FeeMode>('percent');
  const [insFeeText, setInsFeeText] = useState('0');
  const [insFeeMode, setInsFeeMode] = useState<FeeMode>('percent');
  const [collFeeDigits, setCollFeeDigits] = useState('12000');

  const productPrice = Number(priceDigits || 0);
  const months = Math.max(1, Math.min(360, Number(onlyDigits(monthsText) || 1)));
  const ratePercent = Math.max(0, Number(rateText.replace(',', '.') || 0));

  // Đồng bộ 2 chiều giữa % trả trước và VNĐ trả trước
  const downPayment = useMemo(() => {
    if (productPrice <= 0) return 0;
    if (downMode === 'percent') {
      const pct = Math.min(80, Math.max(0, Number(downPercentText.replace(',', '.') || 0)));
      return Math.round((productPrice * pct) / 100);
    }
    return Math.min(productPrice, Number(downVndDigits || 0));
  }, [productPrice, downMode, downPercentText, downVndDigits]);

  const downPercentComputed = productPrice > 0 ? (downPayment / productPrice) * 100 : 0;
  const loanAmount = Math.max(0, productPrice - downPayment);

  const handlePriceChange = (d: string) => {
    setPriceDigits(d);
    const nextPrice = Number(d || 0);
    if (downMode === 'percent') {
      const pct = Math.min(80, Math.max(0, Number(downPercentText.replace(',', '.') || 0)));
      setDownVndDigits(String(Math.round((nextPrice * pct) / 100)));
    }
  };

  const handleDownPercentChange = (val: string) => {
    const cleaned = val.replace(/[^\d.,]/g, '').slice(0, 5);
    setDownPercentText(cleaned);
    const pct = Math.min(80, Math.max(0, Number(cleaned.replace(',', '.') || 0)));
    setDownVndDigits(String(Math.round((productPrice * pct) / 100)));
  };

  const handleDownVndChange = (d: string) => {
    setDownVndDigits(d);
    const vnd = Math.min(productPrice, Number(d || 0));
    const pct = productPrice > 0 ? (vnd / productPrice) * 100 : 0;
    setDownPercentText(String(Number(pct.toFixed(1))));
  };

  const handlePickDownPct = (pct: number) => {
    setDownMode('percent');
    setDownPercentText(String(pct));
    setDownVndDigits(String(Math.round((productPrice * pct) / 100)));
  };

  // Quy đổi tự động khi đổi đơn vị lãi suất %/tháng <-> %/năm
  const handleRateUnitChange = (nextUnit: RateUnit) => {
    if (nextUnit === rateUnit) return;
    const cur = Number(rateText.replace(',', '.') || 0);
    const converted = nextUnit === 'year' ? cur * 12 : cur / 12;
    setRateUnit(nextUnit);
    setRateText(cur === 0 ? '0' : String(Number(converted.toFixed(2))));
  };

  const applyPreset = (p: PresetConfig) => {
    setPriceDigits(String(p.price));
    setDownMode('percent');
    setDownPercentText(String(p.downPct));
    setDownVndDigits(String(Math.round((p.price * p.downPct) / 100)));
    setMonthsText(String(p.months));
    setRateUnit(p.rateUnit);
    setRateText(p.rate);
    setMethod(p.method);
    setConvFeeMode(p.convMode);
    setConvFeeText(p.convVal);
    setInsFeeMode('percent');
    setInsFeeText(p.insVal);
    setCollFeeDigits(p.collFee);
    if (Number(p.convVal) > 0 || Number(p.collFee) > 0) setFeesOpen(true);
  };

  const result = useMemo(
    () =>
      calculateInstallment({
        productPrice,
        downPayment,
        months,
        ratePercent,
        rateUnit,
        method,
        conversionFeeValue: Number(convFeeText.replace(',', '.') || 0),
        conversionFeeMode: convFeeMode,
        insuranceFeeValue: Number(insFeeText.replace(',', '.') || 0),
        insuranceFeeMode: insFeeMode,
        collectionFeeMonthly: Number(collFeeDigits || 0),
      }),
    [
      productPrice,
      downPayment,
      months,
      ratePercent,
      rateUnit,
      method,
      convFeeText,
      convFeeMode,
      insFeeText,
      insFeeMode,
      collFeeDigits,
    ],
  );

  return (
    <div className="space-y-5">
      {/* Dải mẫu cấu hình nhanh (Presets) */}
      <div className="grid gap-2.5 sm:grid-cols-3">
        {PRESETS.map((p, idx) => {
          const Icon = idx === 0 ? CreditCard : idx === 1 ? Smartphone : Landmark;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p)}
              className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition-all hover:border-blue-400 hover:shadow-sm dark:border-gray-800 dark:bg-gray-900 dark:hover:border-blue-500/60"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                <Icon className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs font-bold text-slate-900 dark:text-white">{p.label}</span>
                <span className="mt-0.5 block truncate text-[11px] text-slate-500 dark:text-slate-400">{p.desc}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
        {/* Cột trái: Khung nhập thông số */}
        <div className="min-w-0 lg:sticky lg:top-20 lg:col-span-5 lg:self-start">
          <Card className="space-y-5">
            {/* Giá sản phẩm */}
            <div className="space-y-2.5">
              <FieldLabel htmlFor="inst-price">Giá sản phẩm / Tổng số tiền</FieldLabel>
              <CurrencyInput
                id="inst-price"
                digits={priceDigits}
                onChange={handlePriceChange}
                suffix="đ"
                maxDigits={12}
                size="md"
                placeholder="VD: 25.000.000"
              />
              <QuickAmountChips
                chips={PRICE_CHIPS}
                current={productPrice}
                onPick={(v) => handlePriceChange(String(v))}
              />
            </div>

            {/* Trả trước (% hoặc VNĐ) */}
            <div className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-gray-800">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Số tiền trả trước</span>
                <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs dark:bg-gray-800">
                  <button
                    type="button"
                    onClick={() => setDownMode('percent')}
                    className={`rounded-md px-2.5 py-1 font-semibold ${
                      downMode === 'percent'
                        ? 'bg-white text-blue-600 shadow-sm dark:bg-gray-700 dark:text-blue-400'
                        : 'text-slate-500'
                    }`}
                  >
                    Theo %
                  </button>
                  <button
                    type="button"
                    onClick={() => setDownMode('vnd')}
                    className={`rounded-md px-2.5 py-1 font-semibold ${
                      downMode === 'vnd'
                        ? 'bg-white text-blue-600 shadow-sm dark:bg-gray-700 dark:text-blue-400'
                        : 'text-slate-500'
                    }`}
                  >
                    Theo VNĐ
                  </button>
                </div>
              </div>

              {downMode === 'percent' ? (
                <div className="relative">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={downPercentText}
                    onChange={(e) => handleDownPercentChange(e.target.value)}
                    placeholder="0 – 80"
                    className="num w-full rounded-xl border-2 border-slate-200 bg-slate-50 py-2.5 pl-3.5 pr-24 text-base font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800/60 dark:text-white"
                  />
                  <span className="num pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                    % ({formatVnd(downPayment)})
                  </span>
                </div>
              ) : (
                <CurrencyInput
                  id="inst-down-vnd"
                  digits={downVndDigits}
                  onChange={handleDownVndChange}
                  suffix="đ"
                  maxDigits={12}
                  size="md"
                  placeholder="0"
                />
              )}

              <div className="flex gap-1.5">
                {DOWN_PCT_CHIPS.map((pct) => {
                  const active = Math.abs(downPercentComputed - pct) < 0.05;
                  return (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => handlePickDownPct(pct)}
                      className={`num flex-1 rounded-full border py-1.5 text-xs font-semibold transition-all ${
                        active
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-300'
                      }`}
                    >
                      {pct}%
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between rounded-xl bg-blue-50/70 px-3.5 py-2 text-xs dark:bg-blue-500/10">
                <span className="font-medium text-slate-600 dark:text-slate-300">Số tiền cần vay</span>
                <span className="num text-sm font-bold text-blue-600 dark:text-blue-400">{formatVnd(loanAmount)}</span>
              </div>
            </div>

            {/* Kỳ hạn trả góp */}
            <div className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-gray-800">
              <FieldLabel htmlFor="inst-months" hint="Tối đa 360 tháng">
                Kỳ hạn trả góp (tháng)
              </FieldLabel>
              <div className="flex flex-wrap gap-1.5">
                {MONTH_CHIPS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMonthsText(String(m))}
                    className={`num rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                      months === m
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-300'
                    }`}
                  >
                    {m}T
                  </button>
                ))}
                <input
                  id="inst-months"
                  type="text"
                  inputMode="numeric"
                  value={monthsText}
                  onChange={(e) => setMonthsText(onlyDigits(e.target.value).slice(0, 3))}
                  placeholder="Khác"
                  className="num w-16 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-center text-xs font-bold focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                />
              </div>
            </div>

            {/* Lãi suất */}
            <div className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-gray-800">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="inst-rate" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Lãi suất công bố
                </label>
                <span className="num text-xs text-slate-400">
                  ≈ {formatNum(rateUnit === 'month' ? ratePercent * 12 : ratePercent / 12, 2)}%/
                  {rateUnit === 'month' ? 'năm' : 'tháng'}
                </span>
              </div>
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <div className="relative">
                  <input
                    id="inst-rate"
                    type="text"
                    inputMode="decimal"
                    value={rateText}
                    onChange={(e) => setRateText(e.target.value.replace(/[^\d.,]/g, '').slice(0, 6))}
                    placeholder="0"
                    className="num w-full rounded-xl border-2 border-slate-200 bg-slate-50 py-2.5 pl-3.5 pr-9 text-base font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800/60 dark:text-white"
                  />
                  <Percent className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                </div>
                <SegmentedControl<RateUnit>
                  ariaLabel="Đơn vị lãi suất"
                  size="sm"
                  className="!w-auto"
                  value={rateUnit}
                  onChange={handleRateUnitChange}
                  options={[
                    { value: 'month', label: '%/tháng' },
                    { value: 'year', label: '%/năm' },
                  ]}
                />
              </div>
            </div>

            {/* Phương thức tính lãi (3 chế độ) */}
            <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-gray-800">
              <FieldLabel>Phương thức tính lãi</FieldLabel>
              <div className="space-y-1.5">
                {(
                  [
                    {
                      id: 'flat',
                      title: 'Lãi phẳng (trên dư nợ ban đầu)',
                      desc: 'Lãi tính cố định trên toàn bộ gốc vay ban đầu (phổ biến ở cty tài chính).',
                    },
                    {
                      id: 'annuity',
                      title: 'Dư nợ giảm dần – Trả đều (PMT)',
                      desc: 'Tổng tiền đóng cố định mỗi tháng, gốc tăng dần, lãi giảm dần.',
                    },
                    {
                      id: 'declining_principal',
                      title: 'Dư nợ giảm dần – Gốc cố định',
                      desc: 'Gốc chia đều mỗi tháng, lãi giảm dần nên tiền đóng giảm dần từng kỳ.',
                    },
                  ] as const
                ).map((opt) => {
                  const active = method === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMethod(opt.id)}
                      className={`w-full rounded-xl border p-3 text-left transition-all ${
                        active
                          ? 'border-blue-500 bg-blue-50/70 dark:border-blue-400 dark:bg-blue-500/15'
                          : 'border-slate-200 bg-white hover:border-slate-300 dark:border-gray-800 dark:bg-gray-900'
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-white">{opt.title}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mục mở rộng thu gọn mặc định: Phí đi kèm / Phí ẩn */}
            <div className="border-t border-slate-100 pt-4 dark:border-gray-800">
              <button
                type="button"
                onClick={() => setFeesOpen((o) => !o)}
                aria-expanded={feesOpen}
                className="flex w-full items-center justify-between gap-2 text-left text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                <span className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                  Phí đi kèm / Phí ẩn (Chuyển đổi, Bảo hiểm, Thu hộ)
                </span>
                <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${feesOpen ? 'rotate-180' : ''}`} />
              </button>

              {feesOpen && (
                <div className="mt-4 space-y-3.5">
                  {/* Phí chuyển đổi / hồ sơ */}
                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>Phí chuyển đổi / hồ sơ (1 lần)</span>
                      <div className="flex gap-1">
                        {(['percent', 'vnd'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setConvFeeMode(m)}
                            className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                              convFeeMode === m
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 text-slate-500 dark:bg-gray-800'
                            }`}
                          >
                            {m === 'percent' ? '%' : 'VNĐ'}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={convFeeText}
                      onChange={(e) => setConvFeeText(e.target.value.replace(/[^\d.,]/g, '').slice(0, 10))}
                      className="num w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                    />
                  </div>

                  {/* Phí bảo hiểm khoản vay */}
                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>Phí bảo hiểm khoản vay (1 lần)</span>
                      <div className="flex gap-1">
                        {(['percent', 'vnd'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setInsFeeMode(m)}
                            className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                              insFeeMode === m
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 text-slate-500 dark:bg-gray-800'
                            }`}
                          >
                            {m === 'percent' ? '%' : 'VNĐ'}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={insFeeText}
                      onChange={(e) => setInsFeeText(e.target.value.replace(/[^\d.,]/g, '').slice(0, 10))}
                      className="num w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                    />
                  </div>

                  {/* Phí thu hộ hàng tháng */}
                  <div>
                    <div className="mb-1 text-xs text-slate-500 dark:text-slate-400">
                      Phí thu hộ hàng tháng (VNĐ/tháng)
                    </div>
                    <CurrencyInput
                      id="inst-coll-fee"
                      digits={collFeeDigits}
                      onChange={setCollFeeDigits}
                      suffix="đ"
                      maxDigits={8}
                      size="md"
                      placeholder="12.000"
                    />
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Cột phải: Kết quả tổng quan, biểu đồ và lịch trả nợ */}
        <div className="min-w-0 lg:col-span-7">
          {result ? (
            <InstallmentResultView result={result} method={method} />
          ) : (
            <Card className="grid min-h-[300px] place-items-center text-center">
              <div>
                <p className="text-base font-bold text-slate-700 dark:text-slate-200">Nhập giá sản phẩm để tính trả góp</p>
                <p className="mt-1 text-xs text-slate-400">Hoặc bấm chọn 1 trong 3 mẫu cấu hình nhanh phía trên.</p>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
