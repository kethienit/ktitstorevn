import {
  ChevronDown,
  Flame,
  GraduationCap,
  Landmark,
  Percent,
  PiggyBank,
  Rocket,
  TrendingUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { CurrencyInput } from '../../components/input/CurrencyInput';
import { QuickAmountChips } from '../../components/input/QuickAmountChips';
import { Card, FieldLabel } from '../../components/ui/Card';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { SlidingTrack } from '../../components/ui/SlidingTrack';
import { onlyDigits } from '../../lib/format';
import { SavingsResultView } from './components/SavingsResultView';
import {
  calculateCompound,
  calculateTermDeposit,
  type CompoundingFreq,
  type ContributionFreq,
  type ContributionTiming,
  type DepositPayoutMode,
} from './lib/compound';

type CalcTab = 'compound' | 'deposit';

const PRINCIPAL_CHIPS = [
  { label: '0đ', value: 0 },
  { label: '10 triệu', value: 10_000_000 },
  { label: '50 triệu', value: 50_000_000 },
  { label: '100 triệu', value: 100_000_000 },
  { label: '500 triệu', value: 500_000_000 },
];

const DEPOSIT_CHIPS = [
  { label: '10 triệu', value: 10_000_000 },
  { label: '50 triệu', value: 50_000_000 },
  { label: '100 triệu', value: 100_000_000 },
  { label: '200 triệu', value: 200_000_000 },
  { label: '500 triệu', value: 500_000_000 },
];

const YEAR_CHIPS = [1, 3, 5, 10, 15, 20, 30];
const TERM_MONTH_CHIPS = [1, 3, 6, 9, 12, 18, 24, 36];

const COMPOUND_PRESETS = [
  {
    id: 'student',
    label: 'Sinh viên tích lũy',
    desc: 'Gốc 5tr · Góp 1tr/tháng · 6% · 5 năm',
    initial: '5000000',
    contrib: '1000000',
    rate: '6',
    years: '5',
    icon: GraduationCap,
  },
  {
    id: 'saving',
    label: 'Tiết kiệm định kỳ',
    desc: 'Gốc 50tr · Góp 5tr/tháng · 6.5% · 10 năm',
    initial: '50000000',
    contrib: '5000000',
    rate: '6.5',
    years: '10',
    icon: PiggyBank,
  },
  {
    id: 'invest',
    label: 'Đầu tư dài hạn',
    desc: 'Gốc 100tr · Góp 10tr/tháng · 10% · 15 năm',
    initial: '100000000',
    contrib: '10000000',
    rate: '10',
    years: '15',
    icon: Rocket,
  },
];

export default function CompoundInterestCalculator() {
  const [tab, setTab] = useState<CalcTab>('compound');

  // --- State Tab 1: Lãi kép ---
  const [initialDigits, setInitialDigits] = useState('50000000');
  const [contribDigits, setContribDigits] = useState('5000000');
  const [contribFreq, setContribFreq] = useState<ContributionFreq>('monthly');
  const [contribTiming, setContribTiming] = useState<ContributionTiming>('end');
  const [rateText, setRateText] = useState('6.5');
  const [yearsText, setYearsText] = useState('10');
  const [compounding, setCompounding] = useState<CompoundingFreq>('monthly');
  const [inflationOpen, setInflationOpen] = useState(false);
  const [inflationText, setInflationText] = useState('0');

  // --- State Tab 2: Gửi tiết kiệm ngân hàng ---
  const [depPrincipalDigits, setDepPrincipalDigits] = useState('100000000');
  const [depTermText, setDepTermText] = useState('12');
  const [depRateText, setDepRateText] = useState('5.5');
  const [depPayoutMode, setDepPayoutMode] = useState<DepositPayoutMode>('end');
  const [depRolloverText, setDepRolloverText] = useState('3');

  const years = Math.max(1, Math.min(50, Number(onlyDigits(yearsText) || 1)));
  const rateNum = Math.max(0, Number(rateText.replace(',', '.') || 0));
  const depTerm = Math.max(1, Math.min(120, Number(onlyDigits(depTermText) || 1)));

  const compoundResult = useMemo(
    () =>
      calculateCompound({
        initialPrincipal: Number(initialDigits || 0),
        contribution: Number(contribDigits || 0),
        contributionFreq: contribFreq,
        contributionTiming: contribTiming,
        annualRatePercent: rateNum,
        years,
        compounding,
        inflationPercent: Math.max(0, Number(inflationText.replace(',', '.') || 0)),
      }),
    [initialDigits, contribDigits, contribFreq, contribTiming, rateNum, years, compounding, inflationText],
  );

  const depositResult = useMemo(
    () =>
      calculateTermDeposit({
        principal: Number(depPrincipalDigits || 0),
        termMonths: depTerm,
        annualRatePercent: Math.max(0, Number(depRateText.replace(',', '.') || 0)),
        payoutMode: depPayoutMode,
        rolloverCount: Math.max(1, Math.min(50, Number(onlyDigits(depRolloverText) || 1))),
      }),
    [depPrincipalDigits, depTerm, depRateText, depPayoutMode, depRolloverText],
  );

  const activeResult = tab === 'compound' ? compoundResult : depositResult;

  return (
    <div className="space-y-5">
      {/* Thanh chuyển 2 chế độ */}
      <div className="mx-auto max-w-xl">
        <SegmentedControl<CalcTab>
          ariaLabel="Chế độ tính tiết kiệm và lãi kép"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'compound', label: 'Lãi kép & Tích lũy dài hạn', icon: <TrendingUp className="h-4 w-4 shrink-0" /> },
            { value: 'deposit', label: 'Tiết kiệm ngân hàng', icon: <Landmark className="h-4 w-4 shrink-0" /> },
          ]}
        />
      </div>

      {/* Presets cho Tab 1 */}
      {tab === 'compound' && (
        <div className="grid gap-2.5 sm:grid-cols-3">
          {COMPOUND_PRESETS.map((p) => {
            const Icon = p.icon;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setInitialDigits(p.initial);
                  setContribDigits(p.contrib);
                  setContribFreq('monthly');
                  setRateText(p.rate);
                  setYearsText(p.years);
                  setCompounding('monthly');
                }}
                className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left transition-all hover:border-emerald-400 hover:shadow-sm dark:border-gray-800 dark:bg-gray-900 dark:hover:border-emerald-500/60"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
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
      )}

      <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
        {/* Cột trái: Form thông số */}
        <div className="min-w-0 lg:sticky lg:top-20 lg:col-span-5 lg:self-start">
          {tab === 'compound' ? (
            <Card className="space-y-5">
              {/* Số tiền gốc ban đầu */}
              <div className="space-y-2.5">
                <FieldLabel htmlFor="cmp-init" hint="Có thể nhập 0đ">
                  Số tiền gốc ban đầu
                </FieldLabel>
                <CurrencyInput
                  id="cmp-init"
                  digits={initialDigits}
                  onChange={setInitialDigits}
                  suffix="đ"
                  maxDigits={13}
                  size="md"
                  placeholder="0"
                />
                <QuickAmountChips
                  chips={PRINCIPAL_CHIPS}
                  current={Number(initialDigits || 0)}
                  onPick={(v) => setInitialDigits(v === 0 ? '' : String(v))}
                />
              </div>

              {/* Góp thêm định kỳ */}
              <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-gray-800">
                <FieldLabel htmlFor="cmp-contrib" hint="Để trống nếu chỉ gửi 1 cục">
                  Số tiền góp thêm định kỳ
                </FieldLabel>
                <CurrencyInput
                  id="cmp-contrib"
                  digits={contribDigits}
                  onChange={setContribDigits}
                  suffix="đ"
                  maxDigits={12}
                  size="md"
                  placeholder="0"
                />
                <div className="grid grid-cols-2 gap-2">
                  <SegmentedControl<ContributionFreq>
                    ariaLabel="Tần suất góp thêm"
                    size="sm"
                    value={contribFreq}
                    onChange={setContribFreq}
                    options={[
                      { value: 'monthly', label: 'Hàng tháng' },
                      { value: 'yearly', label: 'Hàng năm' },
                    ]}
                  />
                  <SegmentedControl<ContributionTiming>
                    ariaLabel="Thời điểm góp thêm"
                    size="sm"
                    value={contribTiming}
                    onChange={setContribTiming}
                    options={[
                      { value: 'end', label: 'Cuối kỳ' },
                      { value: 'start', label: 'Đầu kỳ' },
                    ]}
                  />
                </div>
              </div>

              {/* Lãi suất kỳ vọng + Slider 0 - 25% */}
              <div className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-gray-800">
                <FieldLabel htmlFor="cmp-rate" hint="Hỗ trợ 0% – 25%+">
                  Lãi suất kỳ vọng (%/năm)
                </FieldLabel>
                <div className="relative">
                  <input
                    id="cmp-rate"
                    type="text"
                    inputMode="decimal"
                    value={rateText}
                    onChange={(e) => setRateText(e.target.value.replace(/[^\d.,]/g, '').slice(0, 6))}
                    placeholder="0"
                    className="num w-full rounded-xl border-2 border-slate-200 bg-slate-50 py-2.5 pl-3.5 pr-9 text-base font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800/60 dark:text-white"
                  />
                  <Percent className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                </div>
                <input
                  type="range"
                  min={0}
                  max={25}
                  step={0.5}
                  value={Math.min(25, rateNum)}
                  onChange={(e) => setRateText(e.target.value)}
                  aria-label="Thanh trượt lãi suất kỳ vọng"
                  className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-emerald-600 dark:bg-gray-700"
                />
                <div className="num flex justify-between text-[11px] text-slate-400">
                  <span>0%</span>
                  <span>6%</span>
                  <span>12%</span>
                  <span>18%</span>
                  <span>25%</span>
                </div>
              </div>

              {/* Thời gian đầu tư (Năm) */}
              <div className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-gray-800">
                <FieldLabel htmlFor="cmp-years" hint="Tối đa 50 năm">
                  Thời gian đầu tư (Năm)
                </FieldLabel>
                <div className="flex flex-wrap gap-1.5">
                  {YEAR_CHIPS.map((y) => (
                    <button
                      key={y}
                      type="button"
                      onClick={() => setYearsText(String(y))}
                      className={`num rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                        years === y
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-300'
                      }`}
                    >
                      {y} năm
                    </button>
                  ))}
                  <input
                    id="cmp-years"
                    type="text"
                    inputMode="numeric"
                    value={yearsText}
                    onChange={(e) => setYearsText(onlyDigits(e.target.value).slice(0, 2))}
                    placeholder="Khác"
                    className="num w-16 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-center text-xs font-bold focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  />
                </div>
              </div>

              {/* Chu kỳ ghép lãi */}
              <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-gray-800">
                <FieldLabel>Chu kỳ ghép lãi vào gốc</FieldLabel>
                <SlidingTrack
                  activeIndex={(['monthly', 'quarterly', 'semiannual', 'yearly'] as const).indexOf(
                    compounding,
                  )}
                  className="ktit-seg-track grid grid-cols-2 gap-1"
                >
                  {(
                    [
                      { value: 'monthly', label: 'Hàng tháng' },
                      { value: 'quarterly', label: 'Hàng quý' },
                      { value: 'semiannual', label: 'Nửa năm' },
                      { value: 'yearly', label: 'Hàng năm' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setCompounding(opt.value)}
                      className={`ktit-seg-btn py-2 text-xs${
                        compounding === opt.value ? ' is-active' : ''
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </SlidingTrack>
              </div>

              {/* Tùy chọn mở rộng: Tỷ lệ lạm phát */}
              <div className="border-t border-slate-100 pt-4 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => setInflationOpen((o) => !o)}
                  aria-expanded={inflationOpen}
                  className="flex w-full items-center justify-between gap-2 text-left text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  <span className="flex items-center gap-1.5">
                    <Flame className="h-3.5 w-3.5 text-amber-500" />
                    Tỷ lệ lạm phát dự kiến ({inflationText || '0'}%/năm)
                  </span>
                  <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${inflationOpen ? 'rotate-180' : ''}`} />
                </button>

                {inflationOpen && (
                  <div className="mt-3 space-y-2">
                    <div className="flex gap-1.5">
                      {['0', '3.5', '4', '5'].map((v) => (
                        <button
                          key={v}
                          type="button"
                          onClick={() => setInflationText(v)}
                          className={`num flex-1 rounded-full border py-1 text-xs font-semibold ${
                            inflationText === v
                              ? 'border-amber-500 bg-amber-500 text-white'
                              : 'border-slate-200 bg-white text-slate-600 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-300'
                          }`}
                        >
                          {v}%
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={inflationText}
                      onChange={(e) => setInflationText(e.target.value.replace(/[^\d.,]/g, '').slice(0, 5))}
                      placeholder="VD: 3.5"
                      className="num w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                    />
                  </div>
                )}
              </div>
            </Card>
          ) : (
            /* Form Tab 2: Gửi Tiết Kiệm Ngân Hàng Có Kỳ Hạn */
            <Card className="space-y-5">
              <div className="space-y-2.5">
                <FieldLabel htmlFor="dep-amount">Số tiền gửi tiết kiệm</FieldLabel>
                <CurrencyInput
                  id="dep-amount"
                  digits={depPrincipalDigits}
                  onChange={setDepPrincipalDigits}
                  suffix="đ"
                  maxDigits={13}
                  size="md"
                  placeholder="VD: 100.000.000"
                />
                <QuickAmountChips
                  chips={DEPOSIT_CHIPS}
                  current={Number(depPrincipalDigits || 0)}
                  onPick={(v) => setDepPrincipalDigits(String(v))}
                />
              </div>

              <div className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-gray-800">
                <FieldLabel htmlFor="dep-term">Kỳ hạn gửi (Tháng)</FieldLabel>
                <div className="flex flex-wrap gap-1.5">
                  {TERM_MONTH_CHIPS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setDepTermText(String(m))}
                      className={`num rounded-full border px-3 py-1.5 text-xs font-semibold transition-all ${
                        depTerm === m
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-300'
                      }`}
                    >
                      {m}T
                    </button>
                  ))}
                  <input
                    id="dep-term"
                    type="text"
                    inputMode="numeric"
                    value={depTermText}
                    onChange={(e) => setDepTermText(onlyDigits(e.target.value).slice(0, 3))}
                    placeholder="Khác"
                    className="num w-16 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-center text-xs font-bold focus:border-blue-500 focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                  />
                </div>
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-gray-800">
                <FieldLabel htmlFor="dep-rate" hint="VD: 4.7%, 5.5%">
                  Lãi suất gửi (%/năm)
                </FieldLabel>
                <div className="relative">
                  <input
                    id="dep-rate"
                    type="text"
                    inputMode="decimal"
                    value={depRateText}
                    onChange={(e) => setDepRateText(e.target.value.replace(/[^\d.,]/g, '').slice(0, 6))}
                    className="num w-full rounded-xl border-2 border-slate-200 bg-slate-50 py-2.5 pl-3.5 pr-9 text-base font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800/60 dark:text-white"
                  />
                  <Percent className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                </div>
              </div>

              <div className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-gray-800">
                <FieldLabel>Phương thức nhận lãi</FieldLabel>
                <div className="space-y-1.5">
                  {(
                    [
                      { id: 'end', title: 'Nhận lãi cuối kỳ', desc: 'Lãi = Gốc × (Lãi suất / 100) × (Số tháng / 12).' },
                      { id: 'monthly', title: 'Nhận lãi hàng tháng', desc: 'Nhận đều tiền lãi mỗi tháng vào tài khoản thanh toán.' },
                      { id: 'rollover', title: 'Tự động tái tục gốc + lãi', desc: 'Tự gia hạn sổ nhiều kỳ liên tiếp để hưởng lãi kép.' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDepPayoutMode(opt.id)}
                      className={`w-full rounded-xl border p-3 text-left transition-all ${
                        depPayoutMode === opt.id
                          ? 'border-blue-500 bg-blue-50/70 dark:border-blue-400 dark:bg-blue-500/15'
                          : 'border-slate-200 bg-white hover:border-slate-300 dark:border-gray-800 dark:bg-gray-900'
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-white">{opt.title}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{opt.desc}</div>
                    </button>
                  ))}
                </div>

                {depPayoutMode === 'rollover' && (
                  <div className="pt-2">
                    <FieldLabel htmlFor="dep-rollover" hint="Số kỳ lặp lại liên tiếp (tối đa 50)">
                      Số lần tái tục (Số kỳ gửi)
                    </FieldLabel>
                    <input
                      id="dep-rollover"
                      type="text"
                      inputMode="numeric"
                      value={depRolloverText}
                      onChange={(e) => setDepRolloverText(onlyDigits(e.target.value).slice(0, 2))}
                      className="num w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800/60 dark:text-white"
                    />
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>

        {/* Cột phải: Kết quả, biểu đồ tăng trưởng & bảng chi tiết */}
        <div className="min-w-0 lg:col-span-7">
          {activeResult ? (
            <SavingsResultView result={activeResult} />
          ) : (
            <Card className="grid min-h-[300px] place-items-center text-center">
              <div>
                <p className="text-base font-bold text-slate-700 dark:text-slate-200">
                  Nhập số tiền gốc hoặc số tiền góp định kỳ để bắt đầu tính
                </p>
                <p className="mt-1 text-xs text-slate-400">Hoặc chọn nhanh một mẫu cấu hình phía trên.</p>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
