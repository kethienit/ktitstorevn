import { ChevronDown, ChevronsDown, SlidersHorizontal, Zap } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { HistoryPanel } from '../../components/history/HistoryPanel';
import { CurrencyInput } from '../../components/input/CurrencyInput';
import { HouseholdStepper } from '../../components/input/HouseholdStepper';
import { ModeTabs } from '../../components/input/ModeTabs';
import { QuickAmountChips } from '../../components/input/QuickAmountChips';
import { TariffSelector } from '../../components/input/TariffSelector';
import { VatOptions } from '../../components/input/VatOptions';
import { EmptyState } from '../../components/result/EmptyState';
import { ResultSummaryCard } from '../../components/result/ResultSummaryCard';
import { TierBreakdownTable } from '../../components/result/TierBreakdownTable';
import { TierChart } from '../../components/result/TierChart';
import { Card, FieldLabel } from '../../components/ui/Card';
import { MAX_HOUSEHOLDS, useCalculator } from '../../hooks/useCalculator';
import { useDebounce } from '../../hooks/useDebounce';
import { formKey, useHistory, type HistoryEntry } from '../../hooks/useHistory';
import { formatDec2, formatInt, formatVnd } from '../../lib/format';

const MONEY_CHIPS = [
  { label: '300k', value: 300_000 },
  { label: '500k', value: 500_000 },
  { label: '1 triệu', value: 1_000_000 },
  { label: '2 triệu', value: 2_000_000 },
];
const KWH_CHIPS = [
  { label: '100 kWh', value: 100 },
  { label: '200 kWh', value: 200 },
  { label: '300 kWh', value: 300 },
  { label: '500 kWh', value: 500 },
];

export default function ElectricityCalculator() {
  const { form, setForm, update, tariff, vatRate, vatError, value, result } = useCalculator();
  const history = useHistory();
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const isMoney = form.mode === 'moneyToKwh';

  const latest = useRef({ form, result });
  latest.current = { form, result };
  const pendingCommit = useRef(false);

  const commit = useCallback(() => {
    const { form: f, result: r } = latest.current;
    if (r) history.add(f, r.kwh, r.total);
  }, [history.add]);

  const debouncedKey = useDebounce(formKey(form), 1500);
  useEffect(() => {
    if (debouncedKey === formKey(latest.current.form)) commit();
  }, [debouncedKey, commit]);

  useEffect(() => {
    if (pendingCommit.current) {
      pendingCommit.current = false;
      commit();
    }
  }, [result, commit]);

  const pickChip = (v: number) => {
    pendingCommit.current = true;
    update(isMoney ? { amountDigits: String(v) } : { kwhDigits: String(v) });
  };

  const crossCheck = () => {
    if (!result) return;
    if (isMoney) update({ mode: 'kwhToMoney', kwhDigits: String(Math.round(result.kwh)) });
    else update({ mode: 'moneyToKwh', amountDigits: String(Math.round(result.total)), vatIncluded: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const loadHistory = (e: HistoryEntry) => {
    setForm(e.form);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resultRef = useRef<HTMLDivElement>(null);
  const [resultVisible, setResultVisible] = useState(true);
  useEffect(() => {
    const el = resultRef.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([entry]) => setResultVisible(entry.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const vatLabel = `${formatDec2(vatRate).replace(/,00$/, '')}%`;
  const configSummary = `${isMoney ? (form.vatIncluded ? 'Đã gồm VAT' : 'Chưa gồm VAT') + ' · ' : ''}VAT ${vatError ? '?' : vatLabel} · ${form.households} hộ · ${tariff.shortName}`;

  return (
    <div>
      <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
        {/* Cột trái: nhập liệu */}
        <div className="min-w-0 space-y-5 lg:sticky lg:top-20 lg:col-span-5 lg:self-start lg:space-y-6">
          <Card className="space-y-5">
            <ModeTabs mode={form.mode} onChange={(mode) => update({ mode })} />

            <div>
              <FieldLabel htmlFor="main-input" hint={isMoney ? 'Hỗ trợ dán số' : 'Số nguyên'}>
                {isMoney ? 'Số tiền điện' : 'Số điện tiêu thụ'}
              </FieldLabel>
              <CurrencyInput
                key={form.mode}
                id="main-input"
                digits={isMoney ? form.amountDigits : form.kwhDigits}
                onChange={(d) => update(isMoney ? { amountDigits: d } : { kwhDigits: d })}
                onCommit={commit}
                suffix={isMoney ? 'đ' : 'kWh'}
                maxDigits={isMoney ? 12 : 7}
                size="md"
                placeholder={isMoney ? 'VD: 1.500.000' : 'VD: 350'}
              />
            </div>

            <QuickAmountChips chips={isMoney ? MONEY_CHIPS : KWH_CHIPS} current={value} onPick={pickChip} />

            <div className="border-t border-slate-100 pt-4 dark:border-gray-800">
              <button
                type="button"
                onClick={() => setAdvancedOpen((o) => !o)}
                aria-expanded={advancedOpen}
                className="flex w-full items-center justify-between gap-3 text-left lg:hidden"
              >
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <SlidersHorizontal className="h-4 w-4 text-blue-600 dark:text-blue-400" /> Tùy chọn
                </span>
                <span className="flex min-w-0 items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                  <span className="truncate">{configSummary}</span>
                  <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${advancedOpen ? 'rotate-180' : ''}`} />
                </span>
              </button>
              <div className={`${advancedOpen ? 'mt-4 block' : 'hidden'} space-y-5 lg:mt-0 lg:block`}>
                <VatOptions
                  mode={form.mode}
                  vatIncluded={form.vatIncluded}
                  vatPreset={form.vatPreset}
                  customVat={form.customVat}
                  error={vatError}
                  onChange={update}
                />
                <HouseholdStepper value={form.households} max={MAX_HOUSEHOLDS} onChange={(households) => update({ households })} />
                <TariffSelector value={form.tariffId} onChange={(tariffId) => update({ tariffId })} />
              </div>
            </div>
          </Card>

          <div className="hidden lg:block">
            <HistoryPanel entries={history.entries} onSelect={loadHistory} onClear={history.clear} />
          </div>
        </div>

        {/* Cột phải: kết quả */}
        <div className="min-w-0 space-y-5 lg:col-span-7 lg:space-y-6">
          <div ref={resultRef} className="scroll-mt-20">
            {result ? (
              <ResultSummaryCard
                mode={form.mode}
                result={result}
                vatRate={vatRate}
                tierCount={tariff.tiers.length}
                onCrossCheck={crossCheck}
              />
            ) : (
              <EmptyState mode={form.mode} hasError={!!vatError} />
            )}
          </div>
          {result && (
            <>
              <TierChart result={result} />
              <TierBreakdownTable result={result} vatRate={vatRate} />
            </>
          )}
          <div className="lg:hidden">
            <HistoryPanel entries={history.entries} onSelect={loadHistory} onClear={history.clear} />
          </div>
        </div>
      </div>

      <p className="mt-6 text-center text-xs leading-relaxed text-slate-400 dark:text-slate-500">
        Nguồn biểu giá: QĐ 2892/QĐ-BCT (5 bậc, từ 01/11/2026) và QĐ 1279/QĐ-BCT (6 bậc). Đơn giá chưa gồm VAT. Kết quả mang tính tham khảo.
      </p>

      {/* Thanh dính đáy trên mobile khi thẻ kết quả bị cuộn khuất */}
      {result && (
        <div
          className={`fixed inset-x-0 bottom-0 z-20 p-3 transition-all duration-300 lg:hidden ${
            resultVisible ? 'pointer-events-none translate-y-full opacity-0' : 'translate-y-0 opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            className="flex w-full items-center justify-between gap-3 rounded-2xl bg-slate-900 px-4 py-3 text-white shadow-2xl dark:bg-blue-600"
          >
            <span className="num flex items-center gap-2 font-semibold">
              <Zap className="h-5 w-5 text-amber-400 dark:text-amber-300" fill="currentColor" />
              {isMoney ? `${formatInt(result.kwh)} kWh` : formatVnd(result.total)}
              <span className="text-xs font-normal text-slate-300 dark:text-blue-100">· Bậc {result.currentTier}</span>
            </span>
            <span className="flex items-center gap-1 text-sm">
              Xem kết quả <ChevronsDown className="h-4 w-4" />
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
