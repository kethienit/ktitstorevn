import { useEffect, useRef, useState } from 'react';
import { Activity, ChevronDown, ChevronUp, Pause, Play, Maximize2, Trash2 } from 'lucide-react';
import type { CircuitMode } from '../types';

export interface ScopeChannel {
  id: string;
  label: string;
  color: string;
}

export interface ScopeSample {
  t: number;
  values: Record<string, number>;
}

interface OscilloscopeDockProps {
  mode: CircuitMode;
  channels: ScopeChannel[];
  samplesRef: React.MutableRefObject<ScopeSample[]>;
  isOpen: boolean;
  isRunning?: boolean;
  onToggleOpen: () => void;
  onClearSamples: () => void;
}

const TIMEBASES = [
  { label: '2s', windowSec: 2 },
  { label: '5s', windowSec: 5 },
  { label: '10s', windowSec: 10 },
  { label: '20s', windowSec: 20 },
];

export function OscilloscopeDock({
  mode,
  channels,
  samplesRef,
  isOpen,
  isRunning = true,
  onToggleOpen,
  onClearSamples,
}: OscilloscopeDockProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [windowSec, setWindowSec] = useState(5);
  const [autoScale, setAutoScale] = useState(true);
  const [frozen, setFrozen] = useState(false);
  const [redrawTick, setRedrawTick] = useState(0);
  const [stats, setStats] = useState<
    Record<string, { instant: number; min: number; max: number; vpp: number }>
  >({});

  const frozenRef = useRef(frozen);
  frozenRef.current = frozen;
  const windowSecRef = useRef(windowSec);
  windowSecRef.current = windowSec;
  const autoScaleRef = useRef(autoScale);
  autoScaleRef.current = autoScale;
  const channelsRef = useRef(channels);
  channelsRef.current = channels;

  useEffect(() => {
    if (!isOpen) return;
    let rafId = 0;
    let frameCount = 0;
    const shouldAnimate = isRunning && !frozen;

    const drawFrame = (updateStatsNow: boolean) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(100, Math.floor(rect.width * dpr));
      const targetH = Math.max(80, Math.floor(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const w = canvas.width;
      const h = canvas.height;
      ctx.save();
      ctx.scale(dpr, dpr);
      const cssW = w / dpr;
      const cssH = h / dpr;

      // Dark scope screen background
      ctx.fillStyle = '#090E1A';
      ctx.fillRect(0, 0, cssW, cssH);

      // Grid lines (10 vertical, 4 horizontal)
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 10; i++) {
        const x = (cssW * i) / 10;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, cssH);
        ctx.stroke();
      }
      for (let j = 1; j < 4; j++) {
        const y = (cssH * j) / 4;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(cssW, y);
        ctx.stroke();
      }

      const samples = samplesRef.current;
      const activeChannels = channelsRef.current.slice(0, 4);
      if (samples.length === 0 || activeChannels.length === 0) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
        ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(
          activeChannels.length === 0
            ? 'Gắn Đầu dò (Probe) vào dây dẫn để xem dạng sóng trên Oscilloscope'
            : 'Bấm Play để bắt đầu ghi dạng sóng thời gian thực',
          cssW / 2,
          cssH / 2 + 4,
        );
        ctx.restore();
        return;
      }

      const latestT = samples[samples.length - 1].t;
      const tStart = latestT - windowSecRef.current;

      // Compute Y range
      let yMin = mode === 'digital' ? -0.2 : 0;
      let yMax = mode === 'digital' ? 1.4 : 12;

      const nextStats: Record<string, { instant: number; min: number; max: number; vpp: number }> =
        {};

      if (mode === 'analog') {
        let obsMin = Infinity;
        let obsMax = -Infinity;
        for (const ch of activeChannels) {
          let chMin = Infinity;
          let chMax = -Infinity;
          let instant = 0;
          for (let i = samples.length - 1; i >= 0; i--) {
            const s = samples[i];
            if (s.t < tStart) break;
            const v = s.values[ch.id];
            if (v !== undefined && Number.isFinite(v)) {
              if (i === samples.length - 1) instant = v;
              if (v < chMin) chMin = v;
              if (v > chMax) chMax = v;
              if (v < obsMin) obsMin = v;
              if (v > obsMax) obsMax = v;
            }
          }
          if (chMin !== Infinity) {
            nextStats[ch.id] = { instant, min: chMin, max: chMax, vpp: chMax - chMin };
          }
        }
        if (autoScaleRef.current && obsMin !== Infinity) {
          const pad = Math.max(0.5, (obsMax - obsMin) * 0.2);
          yMin = Math.min(0, obsMin - pad);
          yMax = Math.max(yMin + 1, obsMax + pad);
        }
      } else {
        for (const ch of activeChannels) {
          const last = samples[samples.length - 1]?.values[ch.id];
          nextStats[ch.id] = {
            instant: Number.isFinite(last) ? last : 0,
            min: 0,
            max: 1,
            vpp: 1,
          };
        }
      }

      // Draw Y-axis labels
      ctx.fillStyle = 'rgba(148, 163, 184, 0.75)';
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'left';
      if (mode === 'analog') {
        ctx.fillText(`${yMax.toFixed(1)}V`, 6, 13);
        ctx.fillText(`${((yMax + yMin) / 2).toFixed(1)}V`, 6, cssH / 2 - 3);
        ctx.fillText(`${yMin.toFixed(1)}V`, 6, cssH - 5);
      }

      // Draw waveforms
      const padTop = 14;
      const padBot = 14;
      const plotH = cssH - padTop - padBot;

      activeChannels.forEach((ch, chIdx) => {
        ctx.strokeStyle = ch.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        let started = false;
        let prevY = 0;

        // Digital mode stacks each channel cleanly in its own lane
        const laneH = plotH / Math.max(1, activeChannels.length);
        const laneTop = padTop + chIdx * laneH;

        for (let i = 0; i < samples.length; i++) {
          const s = samples[i];
          if (s.t < tStart) continue;
          const v = s.values[ch.id];
          if (v === undefined || !Number.isFinite(v)) continue;

          const x = ((s.t - tStart) / windowSecRef.current) * cssW;
          let y: number;
          if (mode === 'digital') {
            y = laneTop + (v >= 0.5 ? laneH * 0.2 : laneH * 0.8);
          } else {
            const norm = (v - yMin) / (yMax - yMin || 1);
            y = padTop + (1 - Math.max(0, Math.min(1, norm))) * plotH;
          }

          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            if (mode === 'digital') {
              // Step waveform (square wave)
              ctx.lineTo(x, prevY);
              ctx.lineTo(x, y);
            } else {
              ctx.lineTo(x, y);
            }
          }
          prevY = y;
        }
        ctx.stroke();

        if (mode === 'digital') {
          ctx.fillStyle = ch.color;
          ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillText(ch.label, 8, laneTop + 12);
        }
      });

      ctx.restore();

      // Throttle React state stats update to ~6Hz (hoặc cập nhật ngay khi vẽ khung tĩnh)
      frameCount++;
      if (!frozenRef.current && (updateStatsNow || frameCount % 10 === 0)) {
        setStats(nextStats);
      }
    };

    const renderLoop = () => {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      drawFrame(false);
      rafId = requestAnimationFrame(renderLoop);
    };

    const onVisibility = () => {
      if (document.hidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (shouldAnimate && !rafId) {
        rafId = requestAnimationFrame(renderLoop);
      } else if (!shouldAnimate) {
        drawFrame(true);
      }
    };

    const onResize = () => {
      if (!shouldAnimate && !document.hidden) {
        drawFrame(false);
      }
    };

    // Luôn vẽ 1 khung hình ngay khi mở / đổi tham số (kể cả khi đang Pause hoặc Freeze)
    if (!document.hidden) {
      drawFrame(true);
      if (shouldAnimate) {
        rafId = requestAnimationFrame(renderLoop);
      }
    }

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('resize', onResize);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
    };
  }, [isOpen, isRunning, frozen, mode, channels, windowSec, autoScale, redrawTick, samplesRef]);

  return (
    <div className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5">
        <button
          type="button"
          onClick={onToggleOpen}
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 hover:text-indigo-600 dark:text-slate-100 dark:hover:text-indigo-400"
        >
          <Activity className="h-4 w-4 text-indigo-500" />
          <span>Máy Hiện Sóng (Oscilloscope)</span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            {channels.length}/4 kênh
          </span>
          {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
        </button>

        {isOpen && (
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {/* Channel Badges */}
            <div className="hidden items-center gap-2 sm:flex">
              {channels.slice(0, 4).map((ch) => {
                const st = stats[ch.id];
                return (
                  <div
                    key={ch.id}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono dark:border-slate-800 dark:bg-slate-900"
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: ch.color }}
                    />
                    <span className="font-bold text-slate-700 dark:text-slate-200">{ch.label}</span>
                    {st && (
                      <span className="text-slate-500 dark:text-slate-400">
                        {mode === 'analog'
                          ? `${st.instant.toFixed(2)}V (Vpp ${st.vpp.toFixed(2)}V)`
                          : st.instant >= 0.5
                            ? 'HIGH (1)'
                            : 'LOW (0)'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Timebase */}
            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-800 dark:bg-slate-900">
              {TIMEBASES.map((tb) => (
                <button
                  key={tb.label}
                  type="button"
                  onClick={() => setWindowSec(tb.windowSec)}
                  className={`rounded-md px-2 py-0.5 font-mono font-semibold transition ${
                    windowSec === tb.windowSec
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {tb.label}
                </button>
              ))}
            </div>

            {mode === 'analog' && (
              <button
                type="button"
                onClick={() => setAutoScale((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-semibold transition ${
                  autoScale
                    ? 'border-indigo-500/40 bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400'
                    : 'border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-400'
                }`}
                title="Tự động căn chỉnh trục Y"
              >
                <Maximize2 className="h-3 w-3" />
                Auto-Y
              </button>
            )}

            <button
              type="button"
              onClick={() => setFrozen((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-semibold transition ${
                frozen
                  ? 'border-amber-500/40 bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400'
                  : 'border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-400'
              }`}
            >
              {frozen ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
              {frozen ? 'Tiếp tục' : 'Freeze'}
            </button>

            <button
              type="button"
              onClick={() => {
                onClearSamples();
                setStats({});
                setRedrawTick((t) => t + 1);
              }}
              className="rounded-lg border border-slate-200 p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:hover:bg-slate-800 dark:hover:text-white"
              title="Xóa dữ liệu sóng"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Canvas Plot Area */}
      {isOpen && (
        <div className="h-36 w-full px-3 pb-2.5 sm:h-40">
          <canvas
            ref={canvasRef}
            className="h-full w-full rounded-xl border border-slate-800 shadow-inner"
          />
        </div>
      )}
    </div>
  );
}
