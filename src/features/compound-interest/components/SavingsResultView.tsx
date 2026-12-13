import {
  ChevronDown,
  ChevronUp,
  Download,
  Info,
  PiggyBank,
  Table2,
  TrendingUp,
} from 'lucide-react';
import { useState } from 'react';
import { Card, CardTitle } from '../../../components/ui/Card';
import { formatNum, formatVnd } from '../../../lib/format';
import {
  buildSavingsCsv,
  formatShortVietnameseMoney,
  type SavingsResult,
} from '../lib/compound';
import { GrowthChart } from './GrowthChart';

interface Props {
  result: SavingsResult;
}

export function SavingsResultView({ result }: Props) {
  const [showAll, setShowAll] = useState(false);

  const basePct = result.finalBalance > 0 ? (result.initialPrincipal / result.finalBalance) * 100 : 0;
  const contribPct = result.finalBalance > 0 ? (result.totalAddedContribution / result.finalBalance) * 100 : 0;
  const interestPct = result.finalBalance > 0 ? (result.totalInterest / result.finalBalance) * 100 : 0;

  const visibleRows = showAll ? result.rows : result.rows.slice(0, 10);

  const handleExportCsv = () => {
    const csv = buildSavingsCsv(result);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bang-tinh-lai-kep-${result.rows.length}-ky.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 lg:space-y-6">
      {/* Thẻ kết quả nổi bật */}
      <section
        aria-live="polite"
        className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900"
      >
        <div className="h-1 bg-gradient-to-r from-blue-600 via-sky-400 to-emerald-500" />
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Tổng số tiền nhận được cuối kỳ
            </span>
            <span className="num inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
              <TrendingUp className="h-3.5 w-3.5" />+{formatNum(result.profitPercent, 1)}% lợi nhuận
            </span>
          </div>

          <div className="mt-3 flex items-center gap-4">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <PiggyBank className="h-7 w-7" />
            </div>
            <div className="min-w-0">
              <div className="num break-all text-3xl font-extrabold leading-tight tracking-tight text-blue-600 dark:text-blue-400 sm:text-4xl">
                {formatVnd(result.finalBalance)}
              </div>
              <p className="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">
                {formatShortVietnameseMoney(result.finalBalance)}
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-gray-800/60">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Tổng vốn đã bỏ ra</div>
              <div className="num mt-1 text-lg font-bold text-slate-900 dark:text-white">
                {formatVnd(result.totalInvested)}
              </div>
              <div className="num text-[11px] text-slate-400">
                Gốc {formatVnd(result.initialPrincipal)}
                {result.totalAddedContribution > 0 ? ` + Góp ${formatVnd(result.totalAddedContribution)}` : ''}
              </div>
            </div>

            <div className="rounded-xl bg-emerald-50/70 p-3.5 dark:bg-emerald-500/10">
              <div className="text-xs font-medium text-emerald-700 dark:text-emerald-300">Tổng tiền lãi sinh ra</div>
              <div className="num mt-1 text-lg font-bold text-emerald-600 dark:text-emerald-400">
                +{formatVnd(result.totalInterest)}
              </div>
              <div className="num text-[11px] font-medium text-emerald-700/80 dark:text-emerald-300/80">
                {result.monthlyPayout
                  ? `Nhận đều ~${formatVnd(result.monthlyPayout)} / tháng`
                  : `Chiếm ${formatNum(interestPct, 1)}% tổng tài sản cuối kỳ`}
              </div>
            </div>
          </div>

          {/* Thẻ Giá trị thực sau lạm phát (khi nhập lạm phát > 0%) */}
          {result.inflationPercent > 0 && (
            <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-3 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div>
                <span className="font-bold">
                  Giá trị thực sau lạm phát ({formatNum(result.inflationPercent, 1)}%/năm):{' '}
                  <span className="num text-sm">{formatVnd(result.realValue)}</span>
                </span>
                <p className="mt-0.5 text-[11px] opacity-85">
                  Tương đương sức mua của {formatShortVietnameseMoney(result.realValue)} ở thời điểm hiện tại.
                </p>
              </div>
            </div>
          )}

          {/* Thanh tỷ trọng ngang 3 phần: Vốn gốc / Góp thêm / Lãi kép */}
          <div className="mt-5 space-y-2.5">
            <div
              className="flex h-4 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-gray-800"
              role="img"
              aria-label="Thanh tỷ trọng Vốn gốc, Tiền góp thêm và Tiền lãi kép"
            >
              {basePct > 0 && (
                <div
                  className="h-full bg-blue-600 transition-all duration-500"
                  style={{ width: `${basePct}%` }}
                  title={`Vốn gốc: ${formatNum(basePct, 1)}%`}
                />
              )}
              {contribPct > 0 && (
                <div
                  className="h-full bg-sky-400 transition-all duration-500"
                  style={{ width: `${contribPct}%` }}
                  title={`Tiền góp thêm: ${formatNum(contribPct, 1)}%`}
                />
              )}
              {interestPct > 0 && (
                <div
                  className="h-full bg-emerald-500 transition-all duration-500"
                  style={{ width: `${interestPct}%` }}
                  title={`Tiền lãi kép: ${formatNum(interestPct, 1)}%`}
                />
              )}
            </div>

            <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-3">
              <div className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 dark:bg-gray-800/50">
                <span className="flex items-center gap-1.5 text-slate-500">
                  <span className="h-2 w-2 rounded-full bg-blue-600" /> Vốn gốc
                </span>
                <span className="num font-bold">{formatNum(basePct, 1)}%</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 dark:bg-gray-800/50">
                <span className="flex items-center gap-1.5 text-slate-500">
                  <span className="h-2 w-2 rounded-full bg-sky-400" /> Góp thêm
                </span>
                <span className="num font-bold">{formatNum(contribPct, 1)}%</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 dark:bg-gray-800/50">
                <span className="flex items-center gap-1.5 text-slate-500">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" /> Lãi kép
                </span>
                <span className="num font-bold text-emerald-600 dark:text-emerald-400">
                  {formatNum(interestPct, 1)}%
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Biểu đồ tăng trưởng theo từng năm / kỳ */}
      <GrowthChart initialPrincipal={result.initialPrincipal} rows={result.rows} />

      {/* Bảng chi tiết theo từng năm / kỳ tái tục */}
      {result.rows.length > 0 && (
        <Card>
          <CardTitle
            icon={<Table2 className="h-4 w-4" />}
            action={
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:text-blue-600 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-200"
              >
                <Download className="h-3.5 w-3.5" /> Xuất CSV
              </button>
            }
          >
            Chi tiết tăng trưởng ({result.rows.length} kỳ)
          </CardTitle>

          {/* Desktop / Tablet */}
          <div className="hidden overflow-x-auto sm:block">
            <table className="num w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-right font-bold uppercase text-slate-500 dark:border-gray-800 dark:text-slate-400">
                  <th className="py-2.5 pr-2 text-left">Năm / Kỳ</th>
                  <th className="px-2 py-2.5">Góp trong kỳ</th>
                  <th className="px-2 py-2.5 text-emerald-600 dark:text-emerald-400">Lãi trong kỳ</th>
                  <th className="px-2 py-2.5">Tổng vốn góp</th>
                  <th className="px-2 py-2.5">Tổng lãi tích lũy</th>
                  <th className="py-2.5 pl-2 text-blue-600 dark:text-blue-400">Số dư cuối kỳ</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((r) => (
                  <tr
                    key={r.period}
                    className="border-b border-slate-100 hover:bg-slate-50/70 dark:border-gray-800/70 dark:hover:bg-gray-800/40"
                  >
                    <td className="py-2.5 pr-2 text-left font-semibold text-slate-700 dark:text-slate-200">{r.label}</td>
                    <td className="px-2 py-2.5 text-right">{formatVnd(r.periodContribution)}</td>
                    <td className="px-2 py-2.5 text-right font-semibold text-emerald-600 dark:text-emerald-400">
                      +{formatVnd(r.periodInterest)}
                    </td>
                    <td className="px-2 py-2.5 text-right">{formatVnd(r.totalPrincipal)}</td>
                    <td className="px-2 py-2.5 text-right text-emerald-700 dark:text-emerald-300">
                      +{formatVnd(r.totalInterest)}
                    </td>
                    <td className="py-2.5 pl-2 text-right font-bold text-blue-600 dark:text-blue-400">
                      {formatVnd(r.endingBalance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile */}
          <ul className="num space-y-2 sm:hidden">
            {visibleRows.map((r) => (
              <li
                key={r.period}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs dark:border-gray-800 dark:bg-gray-800/50"
              >
                <div className="flex items-center justify-between font-bold">
                  <span>{r.label}</span>
                  <span className="text-sm text-blue-600 dark:text-blue-400">{formatVnd(r.endingBalance)}</span>
                </div>
                <div className="mt-1.5 grid grid-cols-2 gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>Tổng vốn: {formatVnd(r.totalPrincipal)}</span>
                  <span className="text-right text-emerald-600 dark:text-emerald-400">
                    Lãi kỳ: +{formatVnd(r.periodInterest)}
                  </span>
                </div>
              </li>
            ))}
          </ul>

          {result.rows.length > 10 && (
            <button
              type="button"
              onClick={() => setShowAll((s) => !s)}
              className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-100 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-200 dark:bg-gray-800 dark:text-slate-200 dark:hover:bg-gray-700"
            >
              {showAll ? (
                <>
                  <ChevronUp className="h-4 w-4" /> Thu gọn (chỉ hiện 10 dòng đầu)
                </>
              ) : (
                <>
                  <ChevronDown className="h-4 w-4" /> Xem tất cả {result.rows.length} dòng
                </>
              )}
            </button>
          )}
        </Card>
      )}
    </div>
  );
}
