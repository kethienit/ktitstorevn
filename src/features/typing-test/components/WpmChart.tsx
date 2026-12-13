import { Activity } from 'lucide-react';
import { useState } from 'react';
import { Card, CardTitle } from '../../../components/ui/Card';

export interface WpmSample {
  second: number;
  netWpm: number;
  rawWpm: number;
}

export function WpmChart({ samples }: { samples: WpmSample[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (samples.length < 2) return null;

  const maxWpm = Math.max(...samples.map((s) => Math.max(s.netWpm, s.rawWpm)), 20);
  const yCeiling = Math.ceil(maxWpm / 20) * 20;

  const W = 640;
  const H = 200;
  const padL = 42;
  const padR = 16;
  const padT = 16;
  const padB = 26;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const xOf = (i: number) => padL + (i / (samples.length - 1)) * innerW;
  const yOf = (val: number) => padT + innerH * (1 - val / yCeiling);

  const netPoints = samples.map((s, i) => `${xOf(i).toFixed(1)},${yOf(s.netWpm).toFixed(1)}`).join(' ');
  const rawPoints = samples.map((s, i) => `${xOf(i).toFixed(1)},${yOf(s.rawWpm).toFixed(1)}`).join(' ');
  const areaPath = `M ${xOf(0).toFixed(1)},${(padT + innerH).toFixed(1)} L ${netPoints.replace(/ /g, ' L ')} L ${xOf(samples.length - 1).toFixed(1)},${(padT + innerH).toFixed(1)} Z`;

  const activeIdx = hoverIdx !== null && hoverIdx < samples.length ? hoverIdx : samples.length - 1;
  const active = samples[activeIdx];

  return (
    <Card>
      <CardTitle icon={<Activity className="h-4 w-4" />}>Biểu đồ tốc độ WPM theo từng giây</CardTitle>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2 text-xs dark:bg-gray-800/60">
        <span className="num font-bold text-slate-800 dark:text-slate-100">Giây thứ {active.second}</span>
        <div className="num flex items-center gap-4">
          <span className="font-bold text-blue-600 dark:text-blue-400">Net: {active.netWpm} WPM</span>
          <span className="text-slate-500 dark:text-slate-400">Raw: {active.rawWpm} WPM</span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full select-none"
        role="img"
        aria-label="Biểu đồ đường tốc độ gõ WPM theo từng giây"
        onMouseLeave={() => setHoverIdx(null)}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((r) => {
          const y = padT + innerH * (1 - r);
          return (
            <g key={r}>
              <line
                x1={padL}
                y1={y}
                x2={W - padR}
                y2={y}
                className="stroke-slate-200 dark:stroke-gray-800"
                strokeDasharray={r === 0 ? undefined : '3 3'}
              />
              <text x={padL - 8} y={y + 3.5} textAnchor="end" className="fill-slate-400 text-[10px]">
                {Math.round(yCeiling * r)}
              </text>
            </g>
          );
        })}

        {/* Vùng tô mờ dưới đường Net WPM */}
        <path d={areaPath} fill="#3B82F6" opacity={0.12} />

        {/* Đường Raw WPM (nét đứt mờ) */}
        <polyline fill="none" stroke="#94A3B8" strokeWidth={1.75} strokeDasharray="4 4" points={rawPoints} />

        {/* Đường Net WPM chính */}
        <polyline fill="none" stroke="#2563EB" strokeWidth={2.75} strokeLinecap="round" strokeLinejoin="round" points={netPoints} />

        {/* Điểm hover tương tác */}
        {samples.map((s, i) => {
          const cx = xOf(i);
          const cy = yOf(s.netWpm);
          const isHot = i === activeIdx;
          return (
            <g key={s.second} onMouseEnter={() => setHoverIdx(i)} onClick={() => setHoverIdx(i)} className="cursor-pointer">
              <rect
                x={cx - innerW / Math.max(samples.length * 2, 1)}
                y={padT}
                width={innerW / Math.max(samples.length, 1)}
                height={innerH}
                fill="transparent"
              />
              {isHot && <circle cx={cx} cy={cy} r={4.5} fill="#2563EB" stroke="#FFFFFF" strokeWidth={2} />}
            </g>
          );
        })}
      </svg>
    </Card>
  );
}
