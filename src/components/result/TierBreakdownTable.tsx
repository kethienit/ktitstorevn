import { Table2 } from 'lucide-react';
import { tierColor } from '../../data/tariffs';
import { formatDec2, formatInt, formatVnd } from '../../lib/format';
import type { CalcResult, TierBreakdown } from '../../types';
import { Card, CardTitle } from '../ui/Card';

const range = (t: TierBreakdown) => (t.to === null ? `Từ ${formatInt(t.from)}` : `${formatInt(t.from)} – ${formatInt(t.to)}`);

export function TierBreakdownTable({ result, vatRate }: { result: CalcResult; vatRate: number }) {
  const isCurrent = (t: TierBreakdown) => t.index === result.currentTier;
  const used = (t: TierBreakdown) => t.kwh > 1e-9;

  return (
    <Card>
      <CardTitle icon={<Table2 className="h-4 w-4" />}>Chi tiết từng bậc</CardTitle>

      {/* Desktop / tablet: bảng */}
      <div className="hidden overflow-x-auto sm:block">
        <table className="num w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-gray-800 dark:text-slate-400">
              <th className="py-2.5 pr-3">Bậc</th>
              <th className="px-3 py-2.5">Định mức (kWh)</th>
              <th className="px-3 py-2.5 text-right">kWh sử dụng</th>
              <th className="px-3 py-2.5 text-right">Đơn giá</th>
              <th className="py-2.5 pl-3 text-right">Thành tiền</th>
            </tr>
          </thead>
          <tbody>
            {result.tiers.map((t) => (
              <tr
                key={t.index}
                className={`border-b border-slate-100 transition-colors dark:border-gray-800/70 ${
                  isCurrent(t) ? 'bg-amber-50/70 dark:bg-amber-400/5' : ''
                } ${used(t) ? '' : 'text-slate-400 dark:text-slate-600'}`}
              >
                <td className="py-3 pr-3">
                  <span className="flex items-center gap-2 font-medium">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: tierColor(t.index), opacity: used(t) ? 1 : 0.4 }} />
                    {t.index}
                  </span>
                </td>
                <td className="px-3 py-3">{range(t)}</td>
                <td className="px-3 py-3 text-right font-medium">{formatDec2(t.kwh)}</td>
                <td className="px-3 py-3 text-right">{formatInt(t.price)}</td>
                <td className="py-3 pl-3 text-right font-semibold">{formatVnd(t.amount)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="text-sm">
            <tr>
              <td colSpan={2} className="pb-1 pt-3 font-semibold">Cộng (chưa VAT)</td>
              <td className="pb-1 pt-3 text-right font-semibold">{formatDec2(result.kwh)}</td>
              <td />
              <td className="pb-1 pt-3 text-right font-semibold">{formatVnd(result.preTax)}</td>
            </tr>
            <tr className="text-slate-500 dark:text-slate-400">
              <td colSpan={4} className="py-1">Thuế VAT {formatDec2(vatRate).replace(/,00$/, '')}%</td>
              <td className="py-1 text-right">+ {formatVnd(result.vat)}</td>
            </tr>
            <tr>
              <td colSpan={4} className="pt-2 text-base font-bold">Tổng thanh toán</td>
              <td className="pt-2 text-right text-base font-bold text-blue-600 dark:text-blue-400">{formatVnd(result.total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Mobile: danh sách thẻ */}
      <ul className="num space-y-2 sm:hidden">
        {result.tiers.map((t) => (
          <li
            key={t.index}
            className={`rounded-xl border p-3 ${
              isCurrent(t) ? 'border-amber-200 bg-amber-50/70 dark:border-amber-400/20 dark:bg-amber-400/5' : 'border-slate-100 dark:border-gray-800'
            } ${used(t) ? '' : 'opacity-50'}`}
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-semibold">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: tierColor(t.index) }} />
                Bậc {t.index}
                <span className="text-xs font-normal text-slate-400">{range(t)} kWh</span>
              </span>
              <span className="text-sm font-semibold">{formatVnd(t.amount)}</span>
            </div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {formatDec2(t.kwh)} kWh × {formatInt(t.price)} đ
            </div>
          </li>
        ))}
        <li className="space-y-1 rounded-xl bg-slate-50 p-3 text-sm dark:bg-gray-800/60">
          <div className="flex justify-between"><span>Cộng ({formatDec2(result.kwh)} kWh)</span><span className="font-semibold">{formatVnd(result.preTax)}</span></div>
          <div className="flex justify-between text-slate-500 dark:text-slate-400"><span>VAT {formatDec2(vatRate).replace(/,00$/, '')}%</span><span>+ {formatVnd(result.vat)}</span></div>
          <div className="flex justify-between pt-1 text-base font-bold"><span>Tổng</span><span className="text-blue-600 dark:text-blue-400">{formatVnd(result.total)}</span></div>
        </li>
      </ul>
    </Card>
  );
}
