import { ArrowLeftRight, Zap } from 'lucide-react';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import { tierColor } from '../../data/tariffs';
import { formatDec2, formatInt, formatVnd } from '../../lib/format';
import type { CalcResult, Mode } from '../../types';

interface Props {
  mode: Mode;
  result: CalcResult;
  vatRate: number;
  tierCount: number;
  onCrossCheck: () => void;
}

function Stat({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div className="min-w-0 rounded-xl bg-slate-50 p-3 dark:bg-gray-800/60 sm:p-4">
      <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</div>
      <div
        className={`num mt-1 whitespace-nowrap text-sm font-semibold sm:text-lg ${accent ? 'text-blue-600 dark:text-blue-400' : ''}`}
      >
        {value}
      </div>
      {sub && <div className="num mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">{sub}</div>}
    </div>
  );
}

export function ResultSummaryCard({ mode, result, vatRate, tierCount, onCrossCheck }: Props) {
  const isMoney = mode === 'moneyToKwh';
  const animKwh = useAnimatedNumber(result.kwh);
  const animTotal = useAnimatedNumber(result.total);
  const color = tierColor(result.currentTier);
  const avgWithVat = result.avgPrice * (1 + vatRate / 100);

  return (
    <section
      aria-live="polite"
      className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-200/50 transition-colors dark:border-gray-800 dark:bg-gray-900 dark:shadow-none"
    >
      <div className="h-1 bg-gradient-to-r from-blue-600 via-violet-500 to-amber-500" />
      <div className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-amber-400/10 blur-3xl dark:bg-amber-400/10" />
      <div className="relative p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {isMoney ? 'Số điện ước tính' : 'Tiền điện phải trả (gồm VAT)'}
          </h2>
          <span
            className="ktit-tier-badge inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold"
            style={{ background: `${color}1A`, color }}
          >
            <span className="ktit-tier-dot h-1.5 w-1.5 rounded-full" style={{ background: color }} />
            Đang ở Bậc {result.currentTier}/{tierCount}
          </span>
        </div>

        <div className="mt-3 flex items-center gap-4">
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-amber-100 text-amber-500 dark:bg-amber-400/10 dark:text-amber-400 sm:h-16 sm:w-16">
            <Zap className="h-7 w-7 sm:h-8 sm:w-8" fill="currentColor" />
          </div>
          <div className="min-w-0">
            {isMoney ? (
              <>
                <div className="num flex items-baseline gap-2 text-[40px] font-bold leading-none tracking-tight text-amber-500 dark:text-amber-400 sm:text-5xl">
                  <span className="text-2xl text-amber-400/80 sm:text-3xl">≈</span>
                  {formatInt(animKwh)}
                  <span className="text-xl font-semibold text-slate-400 sm:text-2xl">kWh</span>
                </div>
                <div className="num mt-2 text-sm text-slate-500 dark:text-slate-400">
                  Chính xác: <span className="font-semibold text-slate-700 dark:text-slate-200">{formatDec2(result.kwh)} kWh</span>
                </div>
              </>
            ) : (
              <>
                <div
                  className={`num flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 font-bold leading-tight tracking-tight text-amber-500 dark:text-amber-400 sm:leading-none ${
                    animTotal >= 1_000_000_000
                      ? 'text-[22px] sm:text-4xl'
                      : 'text-[30px] sm:text-5xl'
                  }`}
                >
                  <span className="break-all">{formatInt(animTotal)}</span>
                  <span className="text-lg font-semibold text-slate-400 sm:text-2xl">đ</span>
                </div>
                <div className="num mt-2 text-sm text-slate-500 dark:text-slate-400">
                  Cho <span className="font-semibold text-slate-700 dark:text-slate-200">{formatInt(result.kwh)} kWh</span> điện tiêu thụ
                </div>
              </>
            )}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
          <Stat label="Tiền trước thuế" value={formatVnd(result.preTax)} />
          <Stat label={`Thuế VAT (${formatDec2(vatRate).replace(/,00$/, '')}%)`} value={formatVnd(result.vat)} />
          <Stat label="Tổng thanh toán" value={formatVnd(result.total)} accent />
          <Stat label="Bình quân / kWh" value={formatVnd(result.avgPrice)} sub={`${formatVnd(avgWithVat)} gồm VAT`} />
        </div>

        <button
          type="button"
          onClick={onCrossCheck}
          className="mt-4 inline-flex items-center gap-2 rounded-lg text-sm font-medium text-blue-600 hover:text-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:text-blue-400 dark:hover:text-blue-300"
        >
          <ArrowLeftRight className="h-4 w-4" />
          {isMoney
            ? `Đối chiếu: tính tiền cho ${formatInt(result.kwh)} kWh`
            : `Đối chiếu: tính ngược từ ${formatVnd(result.total)}`}
        </button>
      </div>
    </section>
  );
}
