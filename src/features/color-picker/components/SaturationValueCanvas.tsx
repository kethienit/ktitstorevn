import { useRef, type PointerEvent } from 'react';
import type { HSVA, RGBA } from '../lib/colorMath';

interface Props {
  hsva: HSVA;
  rgba: RGBA;
  onChange: (next: Partial<HSVA>) => void;
}

const CHECKER_BG =
  'repeating-conic-gradient(#cbd5e1 0% 25%, #ffffff 0% 50%) 50% / 12px 12px';

export function SaturationValueCanvas({ hsva, rgba, onChange }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);

  const updateFromPointer = (clientX: number, clientY: number) => {
    const el = boxRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const xRatio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const yRatio = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));

    onChange({
      s: Number((xRatio * 100).toFixed(1)),
      v: Number(((1 - yRatio) * 100).toFixed(1)),
    });
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const pureHueCss = `hsl(${hsva.h}, 100%, 50%)`;
  const opaqueRgbCss = `rgb(${rgba.r}, ${rgba.g}, ${rgba.b})`;

  return (
    <div className="space-y-4">
      {/* Bảng chọn màu 2D (Saturation × Brightness/Value) */}
      <div
        ref={boxRef}
        role="application"
        aria-label="Bảng chọn sắc độ và độ sáng 2D"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{ backgroundColor: pureHueCss }}
        className="relative h-56 w-full cursor-crosshair touch-none select-none overflow-hidden rounded-2xl border border-slate-200/80 shadow-inner sm:h-64 dark:border-gray-700"
      >
        {/* Lớp gradient trắng -> trong suốt (trục X: Saturation) */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: 'linear-gradient(to right, #ffffff, rgba(255,255,255,0))' }}
        />
        {/* Lớp gradient trong suốt -> đen (trục Y: Value/Brightness) */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: 'linear-gradient(to bottom, rgba(0,0,0,0), #000000)' }}
        />

        {/* Con trỏ tròn hiển thị màu hiện tại */}
        <div
          className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(15,23,42,0.55),0_2px_6px_rgba(0,0,0,0.35)]"
          style={{
            left: `${hsva.s}%`,
            top: `${100 - hsva.v}%`,
            backgroundColor: opaqueRgbCss,
          }}
        />
      </div>

      {/* Thanh trượt Hue (0° - 360°) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
          <label htmlFor="picker-hue-slider">Tông màu (Hue)</label>
          <span className="num font-mono font-semibold text-slate-800 dark:text-slate-200">
            {Math.round(hsva.h)}°
          </span>
        </div>
        <input
          id="picker-hue-slider"
          type="range"
          min={0}
          max={360}
          step={1}
          value={Math.round(hsva.h)}
          onChange={(e) => onChange({ h: Number(e.target.value) % 360 })}
          aria-label="Thanh trượt tông màu Hue"
          style={{
            background:
              'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
          }}
          className="h-3.5 w-full cursor-pointer appearance-none rounded-full border border-slate-200/70 outline-none dark:border-gray-700 [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-slate-900 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-slate-900 [&::-webkit-slider-thumb]:shadow-md"
        />
      </div>

      {/* Thanh trượt Alpha / Opacity (0% - 100%) trên nền caro */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
          <label htmlFor="picker-alpha-slider">Độ trong suốt (Alpha / Opacity)</label>
          <span className="num font-mono font-semibold text-slate-800 dark:text-slate-200">
            {Math.round(hsva.a * 100)}%
          </span>
        </div>
        <div
          className="relative h-3.5 w-full rounded-full border border-slate-200/80 dark:border-gray-700"
          style={{ background: CHECKER_BG }}
        >
          <div
            className="pointer-events-none absolute inset-0 rounded-full"
            style={{
              background: `linear-gradient(to right, rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, 0), ${opaqueRgbCss})`,
            }}
          />
          <input
            id="picker-alpha-slider"
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(hsva.a * 100)}
            onChange={(e) => onChange({ a: Number(e.target.value) / 100 })}
            aria-label="Thanh trượt độ trong suốt Alpha"
            className="relative z-10 h-full w-full cursor-pointer appearance-none bg-transparent outline-none [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white [&::-moz-range-thumb]:bg-slate-900 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:bg-slate-900 [&::-webkit-slider-thumb]:shadow-md"
          />
        </div>
      </div>
    </div>
  );
}
