import {
  Banknote,
  ChevronDown,
  Droplets,
  Gauge,
  History,
  Minus,
  Plus,
  SlidersHorizontal,
  Trash2,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CurrencyInput } from '../../components/input/CurrencyInput';
import { QuickAmountChips } from '../../components/input/QuickAmountChips';
import { Card, CardTitle, FieldLabel } from '../../components/ui/Card';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { useDebounce } from '../../hooks/useDebounce';
import { formatInt, formatVnd, onlyDigits, timeAgo } from '../../lib/format';
import { WaterResultView } from './components/WaterResultView';
import { useWaterHistory } from './hooks/useWaterHistory';
import {
  calculateWater,
  DEFAULT_CUSTOM_TIERS,
  DEFAULT_TAX_BY_REGION,
  type HouseholdPolicy,
  type WaterMode,
  type WaterRegion,
  type WaterTaxConfig,
  type WaterTierDef,
} from './lib/waterCalculator';

const M3_CHIPS = [
  { label: '10 m³', value: 10 },
  { label: '16 m³', value: 16 },
  { label: '20 m³', value: 20 },
  { label: '25 m³', value: 25 },
  { label: '30 m³', value: 30 },
  { label: '50 m³', value: 50 },
];

const MONEY_CHIPS = [
  { label: '100k', value: 100_000 },
  { label: '200k', value: 200_000 },
  { label: '300k', value: 300_000 },
  { label: '500k', value: 500_000 },
];

const FIXED_PRICE_CHIPS = [
  { label: '15.000đ', value: 15_000 },
  { label: '20.000đ', value: 20_000 },
  { label: '25.000đ', value: 25_000 },
];

const REGION_LABEL: Record<WaterRegion, string> = {
  hcm: 'TP.HCM (SAWACO)',
  hanoi: 'Hà Nội (HAWACOM)',
  custom: 'Tỉnh khác / Trọ',
};

export default function WaterCalculator() {
  const history = useWaterHistory();
  const [mode, setMode] = useState<WaterMode>('m3ToMoney');
  const [region, setRegion] = useState<WaterRegion>('hcm');

  // Nhập số khối trực tiếp hoặc theo chỉ số đồng hồ cũ & mới
  const [useMeter, setUseMeter] = useState(false);
  const [m3Digits, setM3Digits] = useState('20');
  const [oldIndexText, setOldIndexText] = useState('120');
  const [newIndexText, setNewIndexText] = useState('140');

  // Nhập số tiền cho tab tính ngược
  const [moneyDigits, setMoneyDigits] = useState('250000');
  const [taxIncluded, setTaxIncluded] = useState(true);

  // Định mức & chính sách
  const [quotaUnits, setQuotaUnits] = useState(4);
  const [policy, setPolicy] = useState<HouseholdPolicy>('normal');
  const [tax, setTax] = useState<WaterTaxConfig>(DEFAULT_TAX_BY_REGION.hcm);
  const [taxOpen, setTaxOpen] = useState(false);

  // Tùy chỉnh tỉnh khác / phòng trọ
  const [customType, setCustomType] = useState<'fixed' | 'tiered'>('fixed');
  const [fixedPriceDigits, setFixedPriceDigits] = useState('20000');
  const [customTiers, setCustomTiers] = useState<WaterTierDef[]>(DEFAULT_CUSTOM_TIERS);

  const handleRegionChange = (next: WaterRegion) => {
    setRegion(next);
    setTax(DEFAULT_TAX_BY_REGION[next]);
    if (next === 'hcm') setQuotaUnits(4);
    else if (next === 'hanoi') setQuotaUnits(1);
  };

  const meterError = useMemo(() => {
    if (mode !== 'm3ToMoney' || !useMeter) return null;
    const oldVal = Number(onlyDigits(oldIndexText) || 0);
    const newVal = Number(onlyDigits(newIndexText) || 0);
    if (newVal < oldVal) return 'Chỉ số đồng hồ mới không được nhỏ hơn chỉ số cũ.';
    return null;
  }, [mode, useMeter, oldIndexText, newIndexText]);

  const effectiveValue = useMemo(() => {
    if (mode === 'moneyToM3') return Number(moneyDigits || 0);
    if (useMeter) {
      if (meterError) return 0;
      const oldVal = Number(onlyDigits(oldIndexText) || 0);
      const newVal = Number(onlyDigits(newIndexText) || 0);
      return Math.max(0, newVal - oldVal);
    }
    return Number(m3Digits || 0);
  }, [mode, moneyDigits, useMeter, meterError, oldIndexText, newIndexText, m3Digits]);

  const result = useMemo(
    () =>
      calculateWater({
        region,
        mode,
        value: effectiveValue,
        taxIncluded,
        quotaUnits,
        policy,
        tax,
        customType,
        fixedPrice: Number(fixedPriceDigits || 0),
        customTiers,
      }),
    [region, mode, effectiveValue, taxIncluded, quotaUnits, policy, tax, customType, fixedPriceDigits, customTiers],
  );

  // Tự động lưu lịch sử 5 lần tính gần nhất (sau 1,5 giây ngừng gõ)
  const latestRef = useRef({ region, mode, valueDigits: String(effectiveValue), quotaUnits, policy, result });
  latestRef.current = { region, mode, valueDigits: String(effectiveValue), quotaUnits, policy, result };

  const commitHistory = useCallback(() => {
    const cur = latestRef.current;
    if (!cur.result || cur.result.totalM3 <= 0) return;
    history.add({
      region: cur.region,
      mode: cur.mode,
      valueDigits: cur.valueDigits,
      quotaUnits: cur.quotaUnits,
      policy: cur.policy,
      totalM3: cur.result.totalM3,
      totalPayment: cur.result.totalPayment,
    });
  }, [history.add]);

  const debouncedSig = useDebounce(`${region}|${mode}|${effectiveValue}|${quotaUnits}|${policy}`, 1500);
  useEffect(() => {
    if (debouncedSig) commitHistory();
  }, [debouncedSig, commitHistory]);

  const updateCustomTier = (idx: number, patch: Partial<WaterTierDef>) => {
    setCustomTiers((prev) => prev.map((t, i) => (i === idx ? { ...t, ...patch } : t)));
  };

  return (
    <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
      {/* Cột trái: Khung nhập liệu & cấu hình */}
      <div className="min-w-0 space-y-5 lg:sticky lg:top-20 lg:col-span-5 lg:self-start">
        <Card className="space-y-5">
          <SegmentedControl<WaterMode>
            ariaLabel="Chế độ tính tiền nước"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'm3ToMoney', label: 'Số khối (m³) → Tiền', icon: <Gauge className="h-4 w-4 shrink-0" /> },
              { value: 'moneyToM3', label: 'Tiền nước → Số khối', icon: <Banknote className="h-4 w-4 shrink-0" /> },
            ]}
          />

          {/* Khu vực biểu giá */}
          <div>
            <FieldLabel>Biểu giá nước sinh hoạt (2026)</FieldLabel>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-gray-800">
              {(['hcm', 'hanoi', 'custom'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => handleRegionChange(r)}
                  className={`rounded-lg px-2 py-2 text-xs font-semibold transition-all ${
                    region === r
                      ? 'bg-white text-blue-600 shadow-sm dark:bg-gray-700 dark:text-blue-400'
                      : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                  }`}
                >
                  {r === 'hcm' ? 'TP.HCM' : r === 'hanoi' ? 'Hà Nội' : 'Tỉnh / Trọ'}
                </button>
              ))}
            </div>
          </div>

          {/* Khối nhập liệu chính */}
          {mode === 'm3ToMoney' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Lượng nước tiêu thụ</span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400">
                  <input
                    type="checkbox"
                    checked={useMeter}
                    onChange={(e) => setUseMeter(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                  />
                  Nhập chỉ số đồng hồ
                </label>
              </div>

              {useMeter ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="water-old" className="mb-1 block text-xs text-slate-500">
                        Chỉ số cũ
                      </label>
                      <input
                        id="water-old"
                        type="text"
                        inputMode="numeric"
                        value={oldIndexText}
                        onChange={(e) => setOldIndexText(onlyDigits(e.target.value).slice(0, 7))}
                        className="num w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-2.5 text-base font-bold focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="water-new" className="mb-1 block text-xs text-slate-500">
                        Chỉ số mới
                      </label>
                      <input
                        id="water-new"
                        type="text"
                        inputMode="numeric"
                        value={newIndexText}
                        onChange={(e) => setNewIndexText(onlyDigits(e.target.value).slice(0, 7))}
                        className="num w-full rounded-xl border-2 border-slate-200 bg-slate-50 px-3 py-2.5 text-base font-bold focus:border-blue-500 focus:bg-white focus:outline-none dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                      />
                    </div>
                  </div>
                  {meterError ? (
                    <p className="text-xs font-medium text-red-500">{meterError}</p>
                  ) : (
                    <p className="num text-xs text-slate-500">
                      Tiêu thụ tự tính: <strong className="text-sky-600 dark:text-sky-400">{effectiveValue} m³</strong>
                    </p>
                  )}
                </div>
              ) : (
                <>
                  <CurrencyInput
                    id="water-m3"
                    digits={m3Digits}
                    onChange={setM3Digits}
                    suffix="m³"
                    maxDigits={6}
                    size="md"
                    placeholder="VD: 20"
                  />
                  <QuickAmountChips
                    chips={M3_CHIPS}
                    current={Number(m3Digits || 0)}
                    onPick={(v) => setM3Digits(String(v))}
                  />
                </>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <FieldLabel htmlFor="water-money">Tổng số tiền nước (VNĐ)</FieldLabel>
              <CurrencyInput
                id="water-money"
                digits={moneyDigits}
                onChange={setMoneyDigits}
                suffix="đ"
                maxDigits={11}
                size="md"
                placeholder="VD: 250.000"
              />
              <QuickAmountChips
                chips={MONEY_CHIPS}
                current={Number(moneyDigits || 0)}
                onPick={(v) => setMoneyDigits(String(v))}
              />
              <SegmentedControl<'yes' | 'no'>
                ariaLabel="Tiền nước đã gồm thuế phí hay chưa"
                size="sm"
                value={taxIncluded ? 'yes' : 'no'}
                onChange={(v) => setTaxIncluded(v === 'yes')}
                options={[
                  { value: 'yes', label: 'Đã gồm thuế & phí' },
                  { value: 'no', label: 'Chưa thuế & phí' },
                ]}
              />
            </div>
          )}

          {/* Cấu hình theo từng khu vực */}
          {region !== 'custom' ? (
            <div className="space-y-4 border-t border-slate-100 pt-4 dark:border-gray-800">
              <div>
                <FieldLabel
                  hint={
                    region === 'hcm'
                      ? quotaUnits === 0
                        ? 'Chưa đăng ký định mức'
                        : `Bậc 1: ${4 * quotaUnits} m³`
                      : `Bậc 1: ${10 * quotaUnits} m³`
                  }
                >
                  {region === 'hcm' ? 'Số nhân khẩu đăng ký định mức' : 'Số hộ dùng chung đồng hồ'}
                </FieldLabel>
                <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-gray-800">
                  <button
                    type="button"
                    onClick={() => setQuotaUnits((q) => Math.max(region === 'hcm' ? 0 : 1, q - 1))}
                    aria-label="Giảm"
                    className="grid h-10 w-10 place-items-center rounded-lg text-slate-600 hover:bg-white hover:text-blue-600 dark:text-slate-300 dark:hover:bg-gray-700"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <div className="num flex flex-1 items-center justify-center gap-2 text-sm font-bold">
                    <Users className="h-4 w-4 text-slate-400" />
                    {quotaUnits} {region === 'hcm' ? 'người' : 'hộ'}
                  </div>
                  <button
                    type="button"
                    onClick={() => setQuotaUnits((q) => Math.min(region === 'hcm' ? 20 : 50, q + 1))}
                    aria-label="Tăng"
                    className="grid h-10 w-10 place-items-center rounded-lg text-slate-600 hover:bg-white hover:text-blue-600 dark:text-slate-300 dark:hover:bg-gray-700"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div>
                <FieldLabel>Đối tượng áp dụng</FieldLabel>
                <SegmentedControl<HouseholdPolicy>
                  ariaLabel="Đối tượng hộ sử dụng nước"
                  size="sm"
                  value={policy}
                  onChange={setPolicy}
                  options={[
                    { value: 'normal', label: 'Hộ dân cư' },
                    { value: 'poor', label: region === 'hcm' ? 'Hộ nghèo / Cận nghèo' : 'Hộ nghèo / Chính sách' },
                  ]}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-gray-800">
              <SegmentedControl<'fixed' | 'tiered'>
                ariaLabel="Kiểu giá tùy chỉnh"
                size="sm"
                value={customType}
                onChange={setCustomType}
                options={[
                  { value: 'fixed', label: 'Giá cố định (Phòng trọ)' },
                  { value: 'tiered', label: 'Bậc thang địa phương' },
                ]}
              />

              {customType === 'fixed' ? (
                <div className="space-y-2.5">
                  <FieldLabel htmlFor="water-fixed">Đơn giá mỗi m³ (VNĐ)</FieldLabel>
                  <CurrencyInput
                    id="water-fixed"
                    digits={fixedPriceDigits}
                    onChange={setFixedPriceDigits}
                    suffix="đ/m³"
                    maxDigits={7}
                    size="md"
                    placeholder="20.000"
                  />
                  <QuickAmountChips
                    chips={FIXED_PRICE_CHIPS}
                    current={Number(fixedPriceDigits || 0)}
                    onPick={(v) => setFixedPriceDigits(String(v))}
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  {customTiers.map((t, i) => (
                    <div key={i} className="grid grid-cols-[auto_1fr_1fr] items-center gap-2 text-xs">
                      <span className="font-bold text-slate-500">B{i + 1}</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        disabled={i === customTiers.length - 1}
                        value={i === customTiers.length - 1 ? 'Không giới hạn' : String(t.capacity ?? 10)}
                        onChange={(e) => updateCustomTier(i, { capacity: Number(onlyDigits(e.target.value) || 1) })}
                        className="num rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold disabled:opacity-60 dark:border-gray-700 dark:bg-gray-800"
                      />
                      <input
                        type="text"
                        inputMode="numeric"
                        value={String(t.price)}
                        onChange={(e) => updateCustomTier(i, { price: Number(onlyDigits(e.target.value) || 1) })}
                        className="num rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold dark:border-gray-700 dark:bg-gray-800"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Mục mở rộng: Thuế & Phí */}
          <div className="border-t border-slate-100 pt-4 dark:border-gray-800">
            <button
              type="button"
              onClick={() => setTaxOpen((o) => !o)}
              aria-expanded={taxOpen}
              className="flex w-full items-center justify-between gap-2 text-left text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              <span className="flex items-center gap-1.5">
                <SlidersHorizontal className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                Thuế GTGT &amp; Phí thoát nước / BVMT ({tax.enabled ? 'Đang bật' : 'Đang tắt'})
              </span>
              <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${taxOpen ? 'rotate-180' : ''}`} />
            </button>

            {taxOpen && (
              <div className="mt-3 space-y-3 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={tax.enabled}
                    onChange={(e) => setTax((t) => ({ ...t, enabled: e.target.checked }))}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  Tính kèm thuế GTGT &amp; phí môi trường / thoát nước
                </label>

                {tax.enabled && (
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <span className="mb-1 block text-[11px] text-slate-500">VAT nước (%)</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={tax.waterVatPercent}
                        onChange={(e) =>
                          setTax((t) => ({ ...t, waterVatPercent: Number(e.target.value.replace(/[^\d.]/g, '') || 0) }))
                        }
                        className="num w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-bold dark:border-gray-700 dark:bg-gray-800"
                      />
                    </div>
                    <div>
                      <span className="mb-1 block text-[11px] text-slate-500">
                        {region === 'hcm' ? 'Thoát nước (%)' : 'BVMT (%)'}
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={tax.envFeePercent}
                        onChange={(e) =>
                          setTax((t) => ({ ...t, envFeePercent: Number(e.target.value.replace(/[^\d.]/g, '') || 0) }))
                        }
                        className="num w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-bold dark:border-gray-700 dark:bg-gray-800"
                      />
                    </div>
                    <div>
                      <span className="mb-1 block text-[11px] text-slate-500">VAT phí (%)</span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={tax.envVatPercent}
                        onChange={(e) =>
                          setTax((t) => ({ ...t, envVatPercent: Number(e.target.value.replace(/[^\d.]/g, '') || 0) }))
                        }
                        className="num w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-bold dark:border-gray-700 dark:bg-gray-800"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </Card>

        {/* Lịch sử 5 lần tính gần nhất */}
        <Card>
          <CardTitle
            icon={<History className="h-4 w-4" />}
            action={
              history.entries.length > 0 && (
                <button
                  type="button"
                  onClick={history.clear}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-400 hover:bg-red-50 hover:text-red-500"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Xóa
                </button>
              )
            }
          >
            Lịch sử tính nước gần đây
          </CardTitle>
          {history.entries.length === 0 ? (
            <p className="text-xs text-slate-400">5 lần tính gần nhất sẽ tự lưu tại đây.</p>
          ) : (
            <ul className="-mx-2 space-y-1">
              {history.entries.map((e) => (
                <li key={e.id}>
                  <button
                    type="button"
                    onClick={() => {
                      handleRegionChange(e.region);
                      setMode(e.mode);
                      setUseMeter(false);
                      setQuotaUnits(e.quotaUnits);
                      setPolicy(e.policy);
                      if (e.mode === 'm3ToMoney') setM3Digits(e.valueDigits);
                      else setMoneyDigits(e.valueDigits);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors hover:bg-slate-50 dark:hover:bg-gray-800"
                  >
                    <span className="min-w-0">
                      <span className="num block truncate font-bold text-slate-800 dark:text-slate-100">
                        {formatInt(e.totalM3)} m³ → {formatVnd(e.totalPayment)}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {REGION_LABEL[e.region]} · {timeAgo(e.timestamp)}
                      </span>
                    </span>
                    <Droplets className="h-4 w-4 shrink-0 text-sky-500" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Cột phải: Kết quả chi tiết */}
      <div className="min-w-0 lg:col-span-7">
        {result ? (
          <WaterResultView mode={mode} region={region} result={result} />
        ) : (
          <Card className="grid min-h-[300px] place-items-center text-center">
            <div>
              <Droplets className="mx-auto h-10 w-10 text-sky-400" />
              <p className="mt-3 text-base font-bold text-slate-700 dark:text-slate-200">
                {meterError ? 'Kiểm tra lại chỉ số đồng hồ nước' : 'Nhập số m³ hoặc số tiền nước để tính'}
              </p>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
