import {
  AlertTriangle,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Download,
  Scale,
  Table2,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { Card, CardTitle } from '../../../components/ui/Card';
import { formatNum, formatVnd } from '../../../lib/format';
import {
  buildScheduleCsv,
  type InstallmentResult,
  type InterestMethod,
} from '../lib/installment';

interface Props {
  result: InstallmentResult;
  method: InterestMethod;
}

export function InstallmentResultView({ result, method }: Props) {
  const [showAll, setShowAll] = useState(false);

  const highCost = result.extraCostPercent >= 12 || result.effectiveAprAnnual >= 24;
  const isVariableMonthly = method === 'declining_principal' && result.firstMonthPayment !== result.lastMonthPayment;

  const downPct = result.grandTotal > 0 ? (result.downPayment / result.grandTotal) * 100 : 0;
  const loanPct = result.grandTotal > 0 ? (result.loanAmount / result.grandTotal) * 100 : 0;
  const extraPct = result.grandTotal > 0 ? (result.totalExtraCost / result.grandTotal) * 100 : 0;

  const flatVsAnnuityDiff = result.compareFlatInterest - result.compareAnnuityInterest;
  const visibleRows = showAll ? result.schedule : result.schedule.slice(0, 6);

  const handleExportCsv = () => {
    const csv = buildScheduleCsv(result);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lich-tra-gop-${result.months}-thang.csv`;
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
        <div className="h-1 bg-gradient-to-r from-blue-600 via-indigo-500 to-amber-500" />
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Số tiền đóng hàng tháng
            </span>
            <span
              className={`num inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${
                highCost
                  ? 'bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400'
                  : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
              }`}
            >
              {highCost && <AlertTriangle className="h-3.5 w-3.5" />}
              APR thực tế: ~{formatNum(result.effectiveAprAnnual, 1)}%/năm
            </span>
          </div>

          <div className="mt-3 flex items-center gap-4">
            <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
              <Wallet className="h-7 w-7" />
            </div>
            <div className="min-w-0">
              {isVariableMonthly ? (
                <div>
                  <div className="num text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                    Tháng đầu: <span className="text-blue-600 dark:text-blue-400">{formatVnd(result.firstMonthPayment)}</span>
                  </div>
                  <div className="num mt-1 text-sm font-semibold text-slate-500 dark:text-slate-400">
                    → Tháng cuối: <span className="text-emerald-600 dark:text-emerald-400">{formatVnd(result.lastMonthPayment)}</span>
                  </div>
                </div>
              ) : (
                <div className="num text-3xl font-extrabold leading-none tracking-tight text-blue-600 dark:text-blue-400 sm:text-4xl">
                  {formatVnd(result.firstMonthPayment)}
                  <span className="ml-1.5 text-base font-semibold text-slate-400">/ tháng</span>
                </div>
              )}
              <p className="num mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Vay <strong>{formatVnd(result.loanAmount)}</strong> trong <strong>{result.months} tháng</strong>
                {result.upfrontFees > 0 ? ` · Phí trả 1 lần: ${formatVnd(result.upfrontFees)}` : ''}
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-gray-800/60">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Tổng phải trả</div>
              <div className="num mt-1 text-lg font-bold text-slate-900 dark:text-white">
                {formatVnd(result.grandTotal)}
              </div>
              <div className="text-[11px] text-slate-400">Gồm trả trước + gốc + lãi &amp; phí</div>
            </div>

            <div
              className={`rounded-xl p-3.5 ${
                highCost
                  ? 'bg-red-50/70 dark:bg-red-500/10'
                  : 'bg-amber-50/70 dark:bg-amber-500/10'
              }`}
            >
              <div className="text-xs font-medium text-slate-600 dark:text-slate-300">Chênh lệch lãi &amp; phí</div>
              <div
                className={`num mt-1 text-lg font-bold ${
                  highCost ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                +{formatVnd(result.totalExtraCost)}
              </div>
              <div className="num text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Đội giá +{formatNum(result.extraCostPercent, 1)}% so với trả thẳng
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 p-3.5 dark:bg-gray-800/60">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Chi tiết chênh lệch</div>
              <div className="num mt-1 text-sm font-bold text-slate-800 dark:text-slate-100">
                Lãi: {formatVnd(result.totalInterest)}
              </div>
              <div className="num mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Phí khác: {formatVnd(result.totalFees)}
              </div>
            </div>
          </div>

          {/* Hộp so sánh nhanh Lãi phẳng vs Dư nợ giảm dần */}
          {flatVsAnnuityDiff > 0 && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-blue-100 bg-blue-50/60 px-3.5 py-2.5 text-xs text-slate-700 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-slate-200">
              <Scale className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
              <span>
                <strong>So sánh nhanh:</strong> Cùng mức lãi suất này, tính theo <strong>Lãi phẳng</strong> tốn{' '}
                <strong className="num text-red-600 dark:text-red-400">{formatVnd(result.compareFlatInterest)}</strong>{' '}
                tiền lãi — cao hơn{' '}
                <strong className="num text-blue-600 dark:text-blue-400">{formatVnd(flatVsAnnuityDiff)}</strong> so với{' '}
                <strong>Dư nợ giảm dần (PMT)</strong> ({formatVnd(result.compareAnnuityInterest)}).
              </span>
            </div>
          )}
        </div>
      </section>

      {/* Biểu đồ tỷ trọng ngang 3 phần: Trả trước / Gốc vay / Lãi & Phí */}
      <Card>
        <CardTitle icon={<BarChart3 className="h-4 w-4" />}>Cơ cấu tổng số tiền phải trả</CardTitle>

        <div
          className="flex h-5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-gray-800"
          role="img"
          aria-label="Biểu đồ tỷ trọng Trả trước, Gốc vay và Lãi phí"
        >
          {downPct > 0 && (
            <div
              className="h-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${downPct}%` }}
              title={`Trả trước: ${formatNum(downPct, 1)}%`}
            />
          )}
          {loanPct > 0 && (
            <div
              className="h-full bg-blue-600 transition-all duration-500"
              style={{ width: `${loanPct}%` }}
              title={`Gốc vay: ${formatNum(loanPct, 1)}%`}
            />
          )}
          {extraPct > 0 && (
            <div
              className={`h-full transition-all duration-500 ${highCost ? 'bg-red-500' : 'bg-amber-500'}`}
              style={{ width: `${extraPct}%` }}
              title={`Lãi & Phí: ${formatNum(extraPct, 1)}%`}
            />
          )}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-gray-800/60">
            <span className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Trả trước
            </span>
            <span className="num text-right text-xs font-bold">
              {formatVnd(result.downPayment)}{' '}
              <span className="font-normal text-slate-400">({formatNum(downPct, 1)}%)</span>
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-gray-800/60">
            <span className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> Gốc vay
            </span>
            <span className="num text-right text-xs font-bold">
              {formatVnd(result.loanAmount)}{' '}
              <span className="font-normal text-slate-400">({formatNum(loanPct, 1)}%)</span>
            </span>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-gray-800/60">
            <span className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
              <span className={`h-2.5 w-2.5 rounded-full ${highCost ? 'bg-red-500' : 'bg-amber-500'}`} /> Lãi &amp; Phí
            </span>
            <span className="num text-right text-xs font-bold">
              {formatVnd(result.totalExtraCost)}{' '}
              <span className="font-normal text-slate-400">({formatNum(extraPct, 1)}%)</span>
            </span>
          </div>
        </div>
      </Card>

      {/* Bảng lịch trả nợ chi tiết từng tháng */}
      {result.schedule.length > 0 && (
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
            Lịch trả nợ chi tiết ({result.months} kỳ)
          </CardTitle>

          {/* Bảng Desktop / Tablet */}
          <div className="hidden overflow-x-auto sm:block">
            <table className="num w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-right font-bold uppercase text-slate-500 dark:border-gray-800 dark:text-slate-400">
                  <th className="py-2.5 pr-2 text-center">Kỳ</th>
                  <th className="px-2 py-2.5">Dư nợ đầu kỳ</th>
                  <th className="px-2 py-2.5">Tiền gốc</th>
                  <th className="px-2 py-2.5">Tiền lãi</th>
                  <th className="px-2 py-2.5">Phí khác</th>
                  <th className="px-2 py-2.5 text-blue-600 dark:text-blue-400">Tổng đóng</th>
                  <th className="py-2.5 pl-2">Dư nợ cuối</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((r) => (
                  <tr
                    key={r.month}
                    className="border-b border-slate-100 hover:bg-slate-50/70 dark:border-gray-800/70 dark:hover:bg-gray-800/40"
                  >
                    <td className="py-2.5 pr-2 text-center font-semibold text-slate-500">Tháng {r.month}</td>
                    <td className="px-2 py-2.5 text-right">{formatVnd(r.openingBalance)}</td>
                    <td className="px-2 py-2.5 text-right font-medium">{formatVnd(r.principal)}</td>
                    <td className="px-2 py-2.5 text-right text-amber-600 dark:text-amber-400">{formatVnd(r.interest)}</td>
                    <td className="px-2 py-2.5 text-right text-slate-500">{formatVnd(r.otherFee)}</td>
                    <td className="px-2 py-2.5 text-right font-bold text-blue-600 dark:text-blue-400">
                      {formatVnd(r.totalPayment)}
                    </td>
                    <td className="py-2.5 pl-2 text-right font-medium text-slate-500">{formatVnd(r.endingBalance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Danh sách thẻ Mobile */}
          <ul className="num space-y-2 sm:hidden">
            {visibleRows.map((r) => (
              <li
                key={r.month}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs dark:border-gray-800 dark:bg-gray-800/50"
              >
                <div className="flex items-center justify-between font-bold">
                  <span>Tháng {r.month}</span>
                  <span className="text-sm text-blue-600 dark:text-blue-400">{formatVnd(r.totalPayment)}</span>
                </div>
                <div className="mt-1.5 grid grid-cols-2 gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>Gốc: {formatVnd(r.principal)}</span>
                  <span className="text-right">Lãi: {formatVnd(r.interest)}</span>
                  <span>Phí khác: {formatVnd(r.otherFee)}</span>
                  <span className="text-right">Còn lại: {formatVnd(r.endingBalance)}</span>
                </div>
              </li>
            ))}
          </ul>

          {result.schedule.length > 6 && (
            <button
              type="button"
              onClick={() => setShowAll((s) => !s)}
              className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-100 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-200 dark:bg-gray-800 dark:text-slate-200 dark:hover:bg-gray-700"
            >
              {showAll ? (
                <>
                  <ChevronUp className="h-4 w-4" /> Thu gọn (chỉ hiện 6 kỳ đầu)
                </>
              ) : (
                <>
                  <ChevronDown className="h-4 w-4" /> Xem tất cả {result.schedule.length} kỳ trả nợ
                </>
              )}
            </button>
          )}
        </Card>
      )}
    </div>
  );
}
