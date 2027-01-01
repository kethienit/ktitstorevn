import {
  BookmarkPlus,
  Check,
  Copy,
  FileCode2,
  Palette,
  Pipette,
  Shuffle,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Card } from '../../components/ui/Card';
import { SlidingTrack } from '../../components/ui/SlidingTrack';
import {
  BRAND_COLORS,
  PASTEL_COLORS,
  POPULAR_COLORS,
  TAILWIND_PALETTE,
} from './data/palettes';
import { SaturationValueCanvas } from './components/SaturationValueCanvas';
import {
  formatHslString,
  formatRgbString,
  generateHarmonies,
  generateTintsAndShades,
  getContrastRatio,
  getWcagBadge,
  hsvToRgb,
  parseColorInput,
  rgbaToHex8,
  rgbToHex,
  rgbToHsl,
  rgbToHsv,
  type HSVA,
  type WcagBadge,
} from './lib/colorMath';

const RECENT_KEY = 'ktit:color-picker:recent:v1';
const SAVED_KEY = 'ktit:color-picker:saved:v1';
const MAX_RECENT = 12;

type PaletteTab = 'popular' | 'tailwind' | 'pastel' | 'brand';

interface EyeDropperInstance {
  open: () => Promise<{ sRGBHex: string }>;
}

declare global {
  interface Window {
    EyeDropper?: new () => EyeDropperInstance;
  }
}

function loadStringList(key: string, fallback: string[]): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.every((x) => typeof x === 'string')) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return fallback;
}

function badgeClass(badge: WcagBadge): string {
  if (badge === 'AAA') return 'bg-emerald-500 text-white';
  if (badge === 'AA') return 'bg-blue-600 text-white';
  return 'bg-amber-500 text-slate-950';
}

const CHECKER_PREVIEW_BG =
  'repeating-conic-gradient(#cbd5e1 0% 25%, #f8fafc 0% 50%) 50% / 16px 16px';

export default function ColorPickerPage() {
  // Mặc định màu xanh KTIT (#3B82F6 -> HSV 217, 76, 96.5)
  const [hsva, setHsva] = useState<HSVA>(() => rgbToHsv(59, 130, 246, 1));
  const [uppercaseHex, setUppercaseHex] = useState(true);
  const [paletteTab, setPaletteTab] = useState<PaletteTab>('popular');
  const [directInput, setDirectInput] = useState('#3B82F6');
  const [inputFocused, setInputFocused] = useState(false);
  const [inputInvalid, setInputInvalid] = useState(false);

  const [recentColors, setRecentColors] = useState<string[]>(() =>
    loadStringList(RECENT_KEY, ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#0EA5E9']),
  );
  const [savedColors, setSavedColors] = useState<string[]>(() =>
    loadStringList(SAVED_KEY, ['#2563EB', '#10B981', '#F59E0B']),
  );
  const [toast, setToast] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    };
  }, []);

  const supportsEyeDropper =
    typeof window !== 'undefined' && typeof window.EyeDropper === 'function';

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(recentColors));
    } catch {
      // ignore
    }
  }, [recentColors]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(savedColors));
    } catch {
      // ignore
    }
  }, [savedColors]);

  const rgba = useMemo(() => hsvToRgb(hsva.h, hsva.s, hsva.v, hsva.a), [hsva]);
  const hsla = useMemo(() => rgbToHsl(rgba.r, rgba.g, rgba.b, rgba.a), [rgba]);

  const hex6 = useMemo(
    () => rgbToHex(rgba.r, rgba.g, rgba.b, uppercaseHex),
    [rgba.r, rgba.g, rgba.b, uppercaseHex],
  );
  const hex8 = useMemo(
    () => rgbaToHex8(rgba.r, rgba.g, rgba.b, rgba.a, uppercaseHex),
    [rgba, uppercaseHex],
  );
  const hasAlpha = rgba.a < 0.999;
  const primaryHex = hasAlpha ? hex8 : hex6;
  const rgbString = useMemo(() => formatRgbString(rgba), [rgba]);
  const hslString = useMemo(() => formatHslString(hsla), [hsla]);
  const cssSnippet = useMemo(
    () => `background-color: ${hasAlpha ? rgbString : hex6};`,
    [hasAlpha, rgbString, hex6],
  );

  // Đồng bộ ô nhập trực tiếp khi người dùng không đang gõ
  useEffect(() => {
    if (!inputFocused) {
      setDirectInput(primaryHex);
      setInputInvalid(false);
    }
  }, [primaryHex, inputFocused]);

  // Tính độ tương phản WCAG với chữ Trắng & chữ Đen (trộn nền trắng nếu có Alpha)
  const effectiveBg = useMemo(() => {
    const a = rgba.a;
    return {
      r: Math.round(rgba.r * a + 255 * (1 - a)),
      g: Math.round(rgba.g * a + 255 * (1 - a)),
      b: Math.round(rgba.b * a + 255 * (1 - a)),
    };
  }, [rgba]);

  const whiteContrast = useMemo(
    () => getContrastRatio({ r: 255, g: 255, b: 255 }, effectiveBg),
    [effectiveBg],
  );
  const blackContrast = useMemo(
    () => getContrastRatio({ r: 0, g: 0, b: 0 }, effectiveBg),
    [effectiveBg],
  );
  const whiteBadge = getWcagBadge(whiteContrast);
  const blackBadge = getWcagBadge(blackContrast);

  const tintsAndShades = useMemo(
    () => generateTintsAndShades(rgba.r, rgba.g, rgba.b, 11),
    [rgba.r, rgba.g, rgba.b],
  );
  const harmonies = useMemo(
    () => generateHarmonies(rgba.r, rgba.g, rgba.b),
    [rgba.r, rgba.g, rgba.b],
  );

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
      toastTimerRef.current = null;
    }, 2200);
  };

  const pushRecent = (hexUpper: string) => {
    const clean = hexUpper.toUpperCase();
    setRecentColors((prev) => [clean, ...prev.filter((c) => c.toUpperCase() !== clean)].slice(0, MAX_RECENT));
  };

  const selectHex = (hex: string, recordRecent = true) => {
    const parsed = parseColorInput(hex);
    if (!parsed) return;
    setHsva(parsed);
    if (recordRecent) {
      const rgb = hsvToRgb(parsed.h, parsed.s, parsed.v, parsed.a);
      pushRecent(rgbToHex(rgb.r, rgb.g, rgb.b, true));
    }
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    pushRecent(rgbToHex(rgba.r, rgba.g, rgba.b, true));
    showToast(`Đã sao chép: ${text}`);
    if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
      copiedTimerRef.current = null;
    }, 1600);
  };

  const handleEyeDropper = async () => {
    if (!window.EyeDropper) return;
    try {
      const dropper = new window.EyeDropper();
      const result = await dropper.open();
      if (result?.sRGBHex) {
        selectHex(result.sRGBHex, true);
        showToast(`Đã hút màu: ${result.sRGBHex.toUpperCase()}`);
      }
    } catch {
      // user cancelled Esc
    }
  };

  const handleRandomColor = () => {
    const h = Math.floor(Math.random() * 360);
    const s = 55 + Math.floor(Math.random() * 40);
    const v = 65 + Math.floor(Math.random() * 32);
    const next: HSVA = { h, s, v, a: 1 };
    setHsva(next);
    const rgb = hsvToRgb(h, s, v, 1);
    pushRecent(rgbToHex(rgb.r, rgb.g, rgb.b, true));
  };

  const handleDirectInputChange = (val: string) => {
    setDirectInput(val);
    const parsed = parseColorInput(val);
    if (parsed) {
      setHsva(parsed);
      setInputInvalid(false);
    } else {
      setInputInvalid(val.trim().length > 0);
    }
  };

  const handleRgbChannelChange = (channel: 'r' | 'g' | 'b', raw: number) => {
    const clamped = Math.min(255, Math.max(0, Math.round(raw || 0)));
    const nextR = channel === 'r' ? clamped : rgba.r;
    const nextG = channel === 'g' ? clamped : rgba.g;
    const nextB = channel === 'b' ? clamped : rgba.b;
    setHsva(rgbToHsv(nextR, nextG, nextB, rgba.a));
  };

  const handleSaveCurrentColor = () => {
    const upper = rgbToHex(rgba.r, rgba.g, rgba.b, true);
    setSavedColors((prev) => {
      if (prev.includes(upper)) return prev;
      return [upper, ...prev];
    });
    showToast(`Đã lưu màu ${upper} vào bảng màu cá nhân`);
  };

  const handleCopySavedCssVars = () => {
    if (savedColors.length === 0) return;
    const lines = [
      ':root {',
      ...savedColors.map((hex, i) => `  --color-${i + 1}: ${uppercaseHex ? hex.toUpperCase() : hex.toLowerCase()};`),
      '}',
    ];
    handleCopy('saved-css', lines.join('\n'));
  };

  return (
    <div className="space-y-6">
      {/* Toast xác nhận sao chép */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xl dark:bg-blue-600"
        >
          <Check className="h-4 w-4 text-emerald-400 dark:text-white" />
          <span>{toast}</span>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12 lg:gap-6">
        {/* ==================== CỘT TRÁI: BỘ CHỌN MÀU & KHO BẢNG MÀU ==================== */}
        <div className="min-w-0 space-y-5 lg:col-span-6">
          <Card className="space-y-5">
            {/* Header + Eyedropper + Random */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-pink-50 text-pink-600 dark:bg-pink-500/15 dark:text-pink-400">
                  <Palette className="h-5 w-5" />
                </span>
                <div>
                  <h1 className="text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                    Chọn &amp; Lấy Mã Màu
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Kéo chọn trực quan hoặc dán mã HEX, RGB, HSL bất kỳ
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {supportsEyeDropper && (
                  <button
                    type="button"
                    onClick={handleEyeDropper}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-400 hover:text-blue-600 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-200 dark:hover:border-blue-500"
                    title="Hút màu bất kỳ trên màn hình"
                  >
                    <Pipette className="h-3.5 w-3.5" />
                    Hút màu
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleRandomColor}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-400 hover:text-blue-600 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-200 dark:hover:border-blue-500"
                  title="Tạo màu ngẫu nhiên"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Ngẫu nhiên
                </button>
              </div>
            </div>

            {/* Bảng chọn 2D + Hue + Alpha */}
            <SaturationValueCanvas
              hsva={hsva}
              rgba={rgba}
              onChange={(patch) => setHsva((prev) => ({ ...prev, ...patch }))}
            />

            {/* Ô nhập / dán mã màu 2 chiều */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="direct-color-input"
                  className="font-semibold text-slate-700 dark:text-slate-300"
                >
                  Nhập hoặc dán mã màu trực tiếp
                </label>
                <span className="text-slate-400">
                  Hỗ trợ <code className="font-mono">#f0a</code>,{' '}
                  <code className="font-mono">#3b82f6</code>,{' '}
                  <code className="font-mono">rgb(...)</code>,{' '}
                  <code className="font-mono">hsl(...)</code>
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <span
                  className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 shadow-inner dark:border-gray-700"
                  style={{
                    backgroundColor: `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, ${rgba.a})`,
                  }}
                />
                <input
                  id="direct-color-input"
                  type="text"
                  value={directInput}
                  onFocus={() => setInputFocused(true)}
                  onBlur={() => setInputFocused(false)}
                  onChange={(e) => handleDirectInputChange(e.target.value)}
                  placeholder="VD: #3B82F6, rgb(59, 130, 246), hsl(217, 91%, 60%)"
                  className={`w-full rounded-xl border-2 bg-slate-50 px-3.5 py-2 font-mono text-sm font-semibold text-slate-900 transition focus:bg-white focus:outline-none dark:bg-gray-800/70 dark:text-white ${
                    inputInvalid
                      ? 'border-rose-400 focus:border-rose-500'
                      : 'border-slate-200 focus:border-blue-500 dark:border-gray-700'
                  }`}
                />
              </div>
            </div>
          </Card>

          {/* Kho Bảng Màu Có Sẵn (4 Tabs) */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Kho bảng màu chọn nhanh
              </h2>
              <SlidingTrack
                activeIndex={(['popular', 'tailwind', 'pastel', 'brand'] as const).indexOf(
                  paletteTab,
                )}
                className="ktit-seg-track flex flex-wrap gap-1 text-xs"
              >
                {(
                  [
                    { id: 'popular', label: 'Phổ biến' },
                    { id: 'tailwind', label: 'Tailwind CSS' },
                    { id: 'pastel', label: 'Pastel' },
                    { id: 'brand', label: 'Thương hiệu' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPaletteTab(t.id)}
                    className={`ktit-seg-btn px-2.5 py-1${
                      paletteTab === t.id ? ' is-active' : ''
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </SlidingTrack>
            </div>

            {paletteTab === 'tailwind' ? (
              <div className="space-y-2">
                {TAILWIND_PALETTE.map((row) => (
                  <div key={row.family} className="flex items-center gap-2">
                    <span className="w-14 shrink-0 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {row.family}
                    </span>
                    <div className="grid flex-1 grid-cols-9 gap-1">
                      {row.shades.map((sh) => (
                        <button
                          key={sh.step}
                          type="button"
                          onClick={() => selectHex(sh.hex)}
                          title={`${row.family} ${sh.step} (${sh.hex})`}
                          aria-label={`${row.family} ${sh.step} ${sh.hex}`}
                          style={{ backgroundColor: sh.hex }}
                          className="h-7 rounded-md border border-black/10 transition hover:z-10 hover:scale-110 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:border-white/10"
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                {(paletteTab === 'popular'
                  ? POPULAR_COLORS
                  : paletteTab === 'pastel'
                    ? PASTEL_COLORS
                    : BRAND_COLORS
                ).map((item) => (
                  <button
                    key={`${item.name}-${item.hex}`}
                    type="button"
                    onClick={() => selectHex(item.hex)}
                    title={`${item.name} (${item.hex})`}
                    className="group flex flex-col items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-50/60 p-1.5 text-center transition hover:border-blue-400 hover:bg-white dark:border-gray-800 dark:bg-gray-900/50 dark:hover:border-blue-500"
                  >
                    <span
                      className="h-8 w-full rounded-lg border border-black/10 shadow-inner transition-transform group-hover:scale-105 dark:border-white/10"
                      style={{ backgroundColor: item.hex }}
                    />
                    <span className="w-full truncate text-[10px] font-semibold text-slate-700 dark:text-slate-300">
                      {item.name}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* ==================== CỘT PHẢI: PREVIEW, COPY 1 CHẠM, SẮC ĐỘ & PHỐI MÀU ==================== */}
        <div className="min-w-0 space-y-5 lg:col-span-6">
          {/* Live Preview + WCAG Contrast */}
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Xem trước &amp; Độ tương phản chữ (WCAG)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Kiểm tra ngay nên đặt chữ trắng hay chữ đen trên nền màu này
                </p>
              </div>
              <button
                type="button"
                onClick={handleSaveCurrentColor}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-500"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                Lưu màu này
              </button>
            </div>

            <div
              className="overflow-hidden rounded-2xl border border-slate-200 dark:border-gray-700"
              style={{ background: CHECKER_PREVIEW_BG }}
            >
              <div
                className="grid gap-3 p-4 sm:grid-cols-2 sm:p-5"
                style={{
                  backgroundColor: `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, ${rgba.a})`,
                }}
              >
                {/* Chữ trắng trên nền màu */}
                <div className="rounded-xl border border-white/25 bg-black/10 p-3 backdrop-blur-[1px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white/90">Chữ Trắng (#FFF)</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${badgeClass(whiteBadge)}`}
                    >
                      {whiteContrast}:1 · {whiteBadge}
                    </span>
                  </div>
                  <p className="mt-1.5 text-base font-extrabold text-white">
                    KTIT Store · Mẫu chữ Aa
                  </p>
                </div>

                {/* Chữ đen trên nền màu */}
                <div className="rounded-xl border border-black/15 bg-white/15 p-3 backdrop-blur-[1px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-950">Chữ Đen (#000)</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${badgeClass(blackBadge)}`}
                    >
                      {blackContrast}:1 · {blackBadge}
                    </span>
                  </div>
                  <p className="mt-1.5 text-base font-extrabold text-slate-950">
                    KTIT Store · Mẫu chữ Aa
                  </p>
                </div>
              </div>
            </div>

            {/* Các định dạng mã màu Copy 1 chạm */}
            <div className="space-y-2.5">
              {/* HEX */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5 dark:border-gray-800 dark:bg-gray-900/70">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      HEX
                    </span>
                    <button
                      type="button"
                      onClick={() => setUppercaseHex((u) => !u)}
                      className="rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:border-blue-400 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-300"
                    >
                      {uppercaseHex ? 'HOA → thường' : 'thường → HOA'}
                    </button>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-sm font-bold text-slate-900 dark:text-white">
                    <span>{hex6}</span>
                    {hasAlpha && (
                      <button
                        type="button"
                        onClick={() => handleCopy('hex8', hex8)}
                        className="rounded-md bg-blue-500/15 px-2 py-0.5 text-xs font-bold text-blue-600 hover:bg-blue-500/25 dark:text-blue-400"
                        title="Sao chép mã HEX 8 ký tự kèm Alpha"
                      >
                        Alpha: {hex8}
                      </button>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('hex', primaryHex)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {copiedKey === 'hex' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  Copy
                </button>
              </div>

              {/* RGB / RGBA + 3 kênh R, G, B riêng lẻ */}
              <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5 dark:border-gray-800 dark:bg-gray-900/70">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {hasAlpha ? 'RGBA' : 'RGB'}
                    </span>
                    <div className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                      {rgbString}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('rgb', rgbString)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    {copiedKey === 'rgb' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    Copy
                  </button>
                </div>

                {/* 3 kênh R - G - B */}
                <div className="grid grid-cols-3 gap-2 border-t border-slate-200/70 pt-2 dark:border-gray-800">
                  {(
                    [
                      { ch: 'r', label: 'R', color: 'accent-red-500' },
                      { ch: 'g', label: 'G', color: 'accent-emerald-500' },
                      { ch: 'b', label: 'B', color: 'accent-blue-500' },
                    ] as const
                  ).map(({ ch, label, color }) => (
                    <div key={ch} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        <span>{label}</span>
                        <input
                          type="number"
                          min={0}
                          max={255}
                          aria-label={`Kênh màu ${label}`}
                          value={rgba[ch]}
                          onChange={(e) => handleRgbChannelChange(ch, Number(e.target.value))}
                          className="num w-14 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-right font-mono text-xs text-slate-900 outline-none focus:border-blue-500 dark:border-gray-700 dark:bg-gray-800 dark:text-white"
                        />
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={255}
                        value={rgba[ch]}
                        aria-label={`Thanh trượt kênh ${label}`}
                        onChange={(e) => handleRgbChannelChange(ch, Number(e.target.value))}
                        className={`h-1.5 w-full cursor-pointer ${color}`}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* HSL / HSLA */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5 dark:border-gray-800 dark:bg-gray-900/70">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {hasAlpha ? 'HSLA' : 'HSL'}
                  </span>
                  <div className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                    {hslString}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('hsl', hslString)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {copiedKey === 'hsl' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  Copy
                </button>
              </div>

              {/* CSS Snippet */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5 dark:border-gray-800 dark:bg-gray-900/70">
                <div className="min-w-0">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    CSS Snippet
                  </span>
                  <div className="truncate font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {cssSnippet}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('css', cssSnippet)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {copiedKey === 'css' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  Copy
                </button>
              </div>
            </div>
          </Card>

          {/* Dải sắc độ (Tints & Shades) & Phối màu hài hòa */}
          <Card className="space-y-4">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                  <Sparkles className="h-4 w-4 text-amber-500" />
                  Dải sắc độ (Tints &amp; Shades)
                </h2>
                <span className="text-[11px] text-slate-400">Bấm ô bất kỳ để chọn</span>
              </div>
              <div className="grid grid-cols-11 gap-1">
                {tintsAndShades.map((sw) => (
                  <button
                    key={sw.label}
                    type="button"
                    onClick={() => selectHex(sw.hex)}
                    title={sw.hex}
                    aria-label={`Sắc độ ${sw.hex}`}
                    className="group flex flex-col items-center gap-1 focus:outline-none"
                  >
                    <span
                      style={{ backgroundColor: sw.hex }}
                      className="h-9 w-full rounded-lg border border-black/10 transition-transform group-hover:scale-110 dark:border-white/10"
                    />
                    <span className="hidden font-mono text-[9px] text-slate-400 sm:inline">
                      {sw.hex.slice(1, 4)}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 border-t border-slate-100 pt-3 dark:border-gray-800">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Phối màu hài hòa tự động
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {(
                  [
                    { title: 'Bổ túc (Complementary)', list: harmonies.complementary },
                    { title: 'Tương đồng (Analogous)', list: harmonies.analogous },
                    { title: 'Bộ ba (Triadic)', list: harmonies.triadic },
                  ] as const
                ).map((group) => (
                  <div
                    key={group.title}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-2.5 dark:border-gray-800 dark:bg-gray-900/50"
                  >
                    <p className="mb-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      {group.title}
                    </p>
                    <div className="flex gap-1.5">
                      {group.list.map((sw, idx) => (
                        <button
                          key={`${sw.hex}-${idx}`}
                          type="button"
                          onClick={() => selectHex(sw.hex)}
                          title={`${sw.label}: ${sw.hex}`}
                          style={{ backgroundColor: sw.hex }}
                          className="h-8 flex-1 rounded-lg border border-black/10 transition hover:scale-105 dark:border-white/10"
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          {/* Lịch sử 12 màu gần nhất & Bảng màu cá nhân đã lưu */}
          <Card className="space-y-4">
            {/* Màu đã lưu */}
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Màu đã lưu ({savedColors.length})
                </h2>
                {savedColors.length > 0 && (
                  <button
                    type="button"
                    onClick={handleCopySavedCssVars}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-blue-400 hover:text-blue-600 dark:border-gray-700 dark:bg-gray-800 dark:text-slate-200"
                  >
                    <FileCode2 className="h-3.5 w-3.5" />
                    Copy CSS Variables
                  </button>
                )}
              </div>

              {savedColors.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 py-3 text-center text-xs text-slate-400 dark:border-gray-800">
                  Chưa có màu đã lưu. Bấm &ldquo;Lưu màu này&rdquo; ở trên để tạo bộ màu riêng.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {savedColors.map((hex) => (
                    <div
                      key={hex}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-1 pl-1.5 pr-1 dark:border-gray-800 dark:bg-gray-900"
                    >
                      <button
                        type="button"
                        onClick={() => selectHex(hex, false)}
                        className="flex items-center gap-1.5 text-xs font-mono font-semibold text-slate-700 hover:text-blue-600 dark:text-slate-200"
                      >
                        <span
                          className="h-5 w-5 rounded-md border border-black/10 dark:border-white/10"
                          style={{ backgroundColor: hex }}
                        />
                        <span>{uppercaseHex ? hex.toUpperCase() : hex.toLowerCase()}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSavedColors((prev) => prev.filter((item) => item !== hex))
                        }
                        aria-label={`Xóa màu ${hex}`}
                        className="rounded-md p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/15"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 12 màu gần nhất */}
            {recentColors.length > 0 && (
              <div className="border-t border-slate-100 pt-3 dark:border-gray-800">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Màu vừa chọn / sao chép gần đây ({recentColors.length}/{MAX_RECENT})
                  </span>
                  <button
                    type="button"
                    onClick={() => setRecentColors([])}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="h-3 w-3" />
                    Xóa lịch sử
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {recentColors.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => selectHex(hex, false)}
                      title={hex}
                      aria-label={`Màu gần đây ${hex}`}
                      style={{ backgroundColor: hex }}
                      className="h-7 w-7 rounded-lg border border-black/10 shadow-sm transition hover:scale-110 dark:border-white/15"
                    />
                  ))}
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
