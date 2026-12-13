import { TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { Card, CardTitle } from '../../../components/ui/Card';
import { formatVnd } from '../../../lib/format';
import type { GrowthRow } from '../lib/compound';

interface Props {
  initialPrincipal: number;
  rows: GrowthRow[];
}

function formatAxisMoney(val: number): string {
  if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(val >= 10_000_000_000 ? 0 : 1)}tỷ`;
  if (val >= 1_000_000) return `${Math.round(val / 1_000_000)}tr`;
  if (val >= 1_000) return `${Math.round(val / 1_000)}k`;
  return String(Math.round(val));
}

export function GrowthChart({ initialPrincipal, rows }: Props) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (rows.length < 2) return null;

  const maxVal = Math.max(...rows.map((r) => r.endingBalance), 1);
  const activeIdx = hoveredIdx !== null && hoveredIdx < rows.length ? hoveredIdx : rows.length - 1;
  const active = rows[activeIdx];

  const chartW = 640;
  const chartH = 240;
  const padL = 56;
  const padR = 14;
  const padT = 16;
  const padB = 30;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const step = innerW / rows.length;
  const barW = Math.max(4, Math.min(34, step * 0.68));
  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const labelEvery = rows.length > 24 ? 5 : rows.length > 12 ? 2 : 1;

  return (
    <Card>
      <CardTitle icon={<TrendingUp className="h-4 w-4" />}>Biểu đồ tăng trưởng tài sản</CardTitle>

      {/* Thanh tooltip tóm tắt năm đang rê chuột (mặc định hiển thị năm cuối) */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-gray-800 dark:bg-gray-800/60">
        <span className="font-bold text-slate-900 dark:text-white">{active.label}</span>
        <div className="num flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="text-slate-600 dark:text-slate-300">
            Tổng vốn: <strong>{formatVnd(active.totalPrincipal)}</strong>
          </span>
          <span className="text-emerald-600 dark:text-emerald-400">
            Tổng lãi: <strong>+{formatVnd(active.totalInterest)}</strong>
          </span>
          <span className="text-blue-600 dark:text-blue-400">
            Tổng tài sản: <strong>{formatVnd(active.endingBalance)}</strong>
          </span>
        </div>
      </div>

      {/* SVG Stacked Bar Chart */}
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${chartW} ${chartH}`}
          className="h-auto w-full min-w-[320px] select-none"
          role="img"
          aria-label="Biểu đồ cột chồng tăng trưởng vốn và tiền lãi theo thời gian"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          {/* Đường lưới ngang & nhãn trục Y */}
          {yTicks.map((ratio) => {
            const y = padT + innerH * (1 - ratio);
            return (
              <g key={ratio}>
                <line
                  x1={padL}
                  y1={y}
                  x2={chartW - padR}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-gray-800"
                  strokeDasharray={ratio === 0 ? undefined : '3 3'}
                  strokeWidth={1}
                />
                <text
                  x={padL - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] font-medium dark:fill-slate-500"
                >
                  {formatAxisMoney(maxVal * ratio)}
                </text>
              </g>
            );
          })}

          {/* Các cột chồng: Vốn gốc (dưới) + Góp thêm (giữa) + Lãi kép (trên) */}
          {rows.map((r, i) => {
            const xCenter = padL + step * i + step / 2;
            const x = xCenter - barW / 2;
            const baseH = (initialPrincipal / maxVal) * innerH;
            const contribH = (r.totalContributed / maxVal) * innerH;
            const interestH = (r.totalInterest / maxVal) * innerH;

            const yBase = padT + innerH - baseH;
            const yContrib = yBase - contribH;
            const yInterest = yContrib - interestH;
            const isHighlighted = i === activeIdx;

            return (
              <g
                key={r.period}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(i)}
                onClick={() => setHoveredIdx(i)}
              >
                {/* Vùng chạm rộng theo cột */}
                <rect x={padL + step * i} y={padT} width={step} height={innerH} fill="transparent" />

                {/* Vốn gốc ban đầu */}
                {baseH > 0 && (
                  <rect
                    x={x}
                    y={yBase}
                    width={barW}
                    height={baseH}
                    fill="#2563EB"
                    opacity={hoveredIdx === null || isHighlighted ? 1 : 0.45}
                  />
                )}

                {/* Tiền góp thêm */}
                {contribH > 0 && (
                  <rect
                    x={x}
                    y={yContrib}
                    width={barW}
                    height={contribH}
                    fill="#38BDF8"
                    opacity={hoveredIdx === null || isHighlighted ? 1 : 0.45}
                  />
                )}

                {/* Tiền lãi kép (chồng lên đỉnh, bo tròn góc trên) */}
                {interestH > 0 && (
                  <rect
                    x={x}
                    y={yInterest}
                    width={barW}
                    height={interestH}
                    rx={Math.min(4, barW / 3)}
                    fill="#10B981"
                    opacity={hoveredIdx === null || isHighlighted ? 1 : 0.45}
                  />
                )}

                {/* Nhãn trục X */}
                {(i % labelEvery === 0 || i === rows.length - 1) && (
                  <text
                    x={xCenter}
                    y={chartH - 8}
                    textAnchor="middle"
                    className={`text-[10px] ${
                      isHighlighted
                        ? 'fill-blue-600 font-bold dark:fill-blue-400'
                        : 'fill-slate-400 font-medium dark:fill-slate-500'
                    }`}
                  >
                    {r.period}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Chú giải 3 màu */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-[11px] font-medium text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-blue-600" /> Vốn gốc ban đầu
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-sky-400" /> Tiền góp thêm
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Tiền lãi kép
        </span>
      </div>
    </Card>
  );
}
