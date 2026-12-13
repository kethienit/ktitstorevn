import { BarChart3 } from 'lucide-react';
import { useState } from 'react';
import { tierColor } from '../../data/tariffs';
import { formatDec2, formatInt, formatNum, formatVnd } from '../../lib/format';
import type { CalcResult } from '../../types';
import { Card, CardTitle } from '../ui/Card';
import { SegmentedControl } from '../ui/SegmentedControl';

type Metric = 'amount' | 'kwh';

export function TierChart({ result }: { result: CalcResult }) {
  const [metric, setMetric] = useState<Metric>('amount');
  const total = metric === 'amount' ? result.preTax : result.kwh;
  const val = (t: CalcResult['tiers'][number]) => (metric === 'amount' ? t.amount : t.kwh);
  const pct = (v: number) => (total > 0 ? (v / total) * 100 : 0);

  return (
    <Card>
      <CardTitle
        icon={<BarChart3 className="h-4 w-4" />}
        action={
          <SegmentedControl<Metric>
            ariaLabel="Thước đo biểu đồ"
            size="sm"
            className="!w-auto"
            value={metric}
            onChange={setMetric}
            options={[
              { value: 'amount', label: 'Theo tiền' },
              { value: 'kwh', label: 'Theo kWh' },
            ]}
          />
        }
      >
        Phân bổ theo bậc
      </CardTitle>

      {/* Thanh tổng thể dạng stacked */}
      <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-gray-800" role="img" aria-label="Tỷ trọng theo bậc">
        {result.tiers
          .filter((t) => val(t) > 0)
          .map((t) => (
            <div
              key={t.index}
              className="h-full transition-all duration-500 first:rounded-l-full last:rounded-r-full"
              style={{ width: `${pct(val(t))}%`, background: tierColor(t.index) }}
              title={`Bậc ${t.index}: ${formatNum(pct(val(t)), 1)}%`}
            />
          ))}
      </div>

      <ul className="mt-5 space-y-3.5">
        {result.tiers.map((t) => {
          const used = t.kwh > 1e-9;
          const p = pct(val(t));
          const fill = t.capacity ? Math.min(100, (t.kwh / t.capacity) * 100) : used ? 100 : 0;
          const color = tierColor(t.index);
          return (
            <li key={t.index} className={used ? '' : 'opacity-45'}>
              <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                <span className="flex items-center gap-2 font-medium">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
                  Bậc {t.index}
                  <span className="num text-xs font-normal text-slate-400">
                    {formatNum(t.kwh, 2)}
                    {t.capacity ? ` / ${formatInt(t.capacity)}` : ''} kWh
                  </span>
                </span>
                <span className="num text-right">
                  <span className="font-semibold">{metric === 'amount' ? formatVnd(t.amount) : `${formatDec2(t.kwh)} kWh`}</span>
                  <span className="ml-2 inline-block w-12 text-xs text-slate-400">{formatNum(p, 1)}%</span>
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-gray-800">
                <div
                  className="h-full rounded-full transition-all duration-500 ease-out"
                  style={{ width: `${metric === 'amount' ? p : fill}%`, background: color }}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-xs text-slate-400 dark:text-slate-500">
        {metric === 'amount'
          ? 'Độ dài thanh = tỷ trọng tiền điện (chưa VAT) của từng bậc.'
          : 'Độ dài thanh = mức lấp đầy định mức của từng bậc.'}
      </p>
    </Card>
  );
}
