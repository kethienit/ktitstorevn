export interface RGBA {
  r: number; // 0..255
  g: number; // 0..255
  b: number; // 0..255
  a: number; // 0..1
}

export interface HSLA {
  h: number; // 0..360
  s: number; // 0..100
  l: number; // 0..100
  a: number; // 0..1
}

export interface HSVA {
  h: number; // 0..360
  s: number; // 0..100
  v: number; // 0..100
  a: number; // 0..1
}

export type WcagBadge = 'AAA' | 'AA' | 'Khó đọc';

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function byteToHex(n: number): string {
  return clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
}

export function rgbToHex(r: number, g: number, b: number, uppercase = true): string {
  const raw = `#${byteToHex(r)}${byteToHex(g)}${byteToHex(b)}`;
  return uppercase ? raw.toUpperCase() : raw.toLowerCase();
}

export function rgbaToHex8(r: number, g: number, b: number, a: number, uppercase = true): string {
  const alphaByte = byteToHex(clamp(a, 0, 1) * 255);
  const raw = `#${byteToHex(r)}${byteToHex(g)}${byteToHex(b)}${alphaByte}`;
  return uppercase ? raw.toUpperCase() : raw.toLowerCase();
}

/**
 * Đọc mã HEX 3, 4, 6 hoặc 8 ký tự (có hoặc không có dấu #) sang RGBA.
 */
export function hexToRgba(input: string): RGBA | null {
  const clean = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return { r, g, b, a: 1 };
  }
  if (/^[0-9a-fA-F]{4}$/.test(clean)) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    const a = Number((parseInt(clean[3] + clean[3], 16) / 255).toFixed(3));
    return { r, g, b, a };
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return { r, g, b, a: 1 };
  }
  if (/^[0-9a-fA-F]{8}$/.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const a = Number((parseInt(clean.slice(6, 8), 16) / 255).toFixed(3));
    return { r, g, b, a };
  }
  return null;
}

export function rgbToHsv(r: number, g: number, b: number, a = 1): HSVA {
  const rn = clamp(r, 0, 255) / 255;
  const gn = clamp(g, 0, 255) / 255;
  const bn = clamp(b, 0, 255) / 255;

  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }

  const s = max === 0 ? 0 : (d / max) * 100;
  const v = max * 100;

  return {
    h: Math.round(h) % 360,
    s: Number(s.toFixed(1)),
    v: Number(v.toFixed(1)),
    a: clamp(a, 0, 1),
  };
}

export function hsvToRgb(h: number, s: number, v: number, a = 1): RGBA {
  const hn = ((h % 360) + 360) % 360;
  const sn = clamp(s, 0, 100) / 100;
  const vn = clamp(v, 0, 100) / 100;

  const c = vn * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = vn - c;

  let rp = 0;
  let gp = 0;
  let bp = 0;

  if (hn < 60) [rp, gp, bp] = [c, x, 0];
  else if (hn < 120) [rp, gp, bp] = [x, c, 0];
  else if (hn < 180) [rp, gp, bp] = [0, c, x];
  else if (hn < 240) [rp, gp, bp] = [0, x, c];
  else if (hn < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];

  return {
    r: Math.round((rp + m) * 255),
    g: Math.round((gp + m) * 255),
    b: Math.round((bp + m) * 255),
    a: clamp(a, 0, 1),
  };
}

export function rgbToHsl(r: number, g: number, b: number, a = 1): HSLA {
  const rn = clamp(r, 0, 255) / 255;
  const gn = clamp(g, 0, 255) / 255;
  const bn = clamp(b, 0, 255) / 255;

  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;

  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }

  return {
    h: Math.round(h) % 360,
    s: Math.round(s * 100),
    l: Math.round(l * 100),
    a: clamp(a, 0, 1),
  };
}

export function hslToRgb(h: number, s: number, l: number, a = 1): RGBA {
  const hn = ((h % 360) + 360) % 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;

  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;

  let rp = 0;
  let gp = 0;
  let bp = 0;

  if (hn < 60) [rp, gp, bp] = [c, x, 0];
  else if (hn < 120) [rp, gp, bp] = [x, c, 0];
  else if (hn < 180) [rp, gp, bp] = [0, c, x];
  else if (hn < 240) [rp, gp, bp] = [0, x, c];
  else if (hn < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];

  return {
    r: Math.round((rp + m) * 255),
    g: Math.round((gp + m) * 255),
    b: Math.round((bp + m) * 255),
    a: clamp(a, 0, 1),
  };
}

/**
 * Hỗ trợ nhập 2 chiều từ chuỗi HEX (#f0a, #3b82f6, #3b82f6cc), rgb(...), rgba(...), hsl(...), hsla(...).
 */
export function parseColorInput(raw: string): HSVA | null {
  const str = raw.trim();
  if (!str) return null;

  // 1. HEX
  const hexRgba = hexToRgba(str);
  if (hexRgba) {
    return rgbToHsv(hexRgba.r, hexRgba.g, hexRgba.b, hexRgba.a);
  }

  // 2. rgb() / rgba()
  const rgbMatch = str.match(
    /^rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})(?:\s*[,/]\s*([0-9.]+%?))?\s*\)$/i,
  );
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    if (r > 255 || g > 255 || b > 255) return null;
    let a = 1;
    if (rgbMatch[4] !== undefined) {
      a = rgbMatch[4].endsWith('%')
        ? Number(rgbMatch[4].slice(0, -1)) / 100
        : Number(rgbMatch[4]);
    }
    if (!Number.isFinite(a)) return null;
    return rgbToHsv(r, g, b, clamp(a, 0, 1));
  }

  // 3. hsl() / hsla()
  const hslMatch = str.match(
    /^hsla?\(\s*(-?[0-9.]+)(?:deg)?\s*[, ]\s*([0-9.]+)%\s*[, ]\s*([0-9.]+)%(?:\s*[,/]\s*([0-9.]+%?))?\s*\)$/i,
  );
  if (hslMatch) {
    const h = Number(hslMatch[1]);
    const s = Number(hslMatch[2]);
    const l = Number(hslMatch[3]);
    if (s > 100 || l > 100) return null;
    let a = 1;
    if (hslMatch[4] !== undefined) {
      a = hslMatch[4].endsWith('%')
        ? Number(hslMatch[4].slice(0, -1)) / 100
        : Number(hslMatch[4]);
    }
    if (!Number.isFinite(a)) return null;
    const rgba = hslToRgb(h, s, l, clamp(a, 0, 1));
    return rgbToHsv(rgba.r, rgba.g, rgba.b, rgba.a);
  }

  return null;
}

export function formatRgbString({ r, g, b, a }: RGBA): string {
  const cleanA = Number(a.toFixed(2));
  if (cleanA >= 1) return `rgb(${r}, ${g}, ${b})`;
  return `rgba(${r}, ${g}, ${b}, ${cleanA})`;
}

export function formatHslString({ h, s, l, a }: HSLA): string {
  const cleanA = Number(a.toFixed(2));
  if (cleanA >= 1) return `hsl(${h}, ${s}%, ${l}%)`;
  return `hsla(${h}, ${s}%, ${l}%, ${cleanA})`;
}

/**
 * Độ chói tương đối theo chuẩn WCAG 2.1.
 */
export function getRelativeLuminance(r: number, g: number, b: number): number {
  const channel = (v: number) => {
    const s = clamp(v, 0, 255) / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/**
 * Tỷ lệ tương phản WCAG (1.0 -> 21.0).
 */
export function getContrastRatio(
  c1: { r: number; g: number; b: number },
  c2: { r: number; g: number; b: number },
): number {
  const l1 = getRelativeLuminance(c1.r, c1.g, c1.b);
  const l2 = getRelativeLuminance(c2.r, c2.g, c2.b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function getWcagBadge(ratio: number): WcagBadge {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  return 'Khó đọc';
}

export interface ColorSwatch {
  hex: string;
  label: string;
  r: number;
  g: number;
  b: number;
}

/**
 * Sinh dải sắc độ Tints & Shades (mặc định 11 mức từ sáng 94% -> tối 12%).
 */
export function generateTintsAndShades(r: number, g: number, b: number, count = 11): ColorSwatch[] {
  const hsl = rgbToHsl(r, g, b);
  const lightnessLevels = Array.from({ length: count }, (_, idx) => {
    // Từ 94% giảm đều xuống 12%
    return Math.round(94 - (idx * (94 - 12)) / Math.max(1, count - 1));
  });

  return lightnessLevels.map((l, idx) => {
    const rgb = hslToRgb(hsl.h, hsl.s, l);
    return {
      hex: rgbToHex(rgb.r, rgb.g, rgb.b, true),
      label: `${(idx + 1) * 100 - 50}`,
      r: rgb.r,
      g: rgb.g,
      b: rgb.b,
    };
  });
}

export interface ColorHarmonies {
  complementary: ColorSwatch[];
  analogous: ColorSwatch[];
  triadic: ColorSwatch[];
}

function makeHarmonySwatch(h: number, s: number, l: number, label: string): ColorSwatch {
  const hn = ((h % 360) + 360) % 360;
  const rgb = hslToRgb(hn, s, l);
  return {
    hex: rgbToHex(rgb.r, rgb.g, rgb.b, true),
    label,
    r: rgb.r,
    g: rgb.g,
    b: rgb.b,
  };
}

/**
 * Sinh các bộ phối màu hài hòa: Bổ túc (Complementary), Tương đồng (Analogous) và Bộ ba (Triadic).
 */
export function generateHarmonies(r: number, g: number, b: number): ColorHarmonies {
  const { h, s, l } = rgbToHsl(r, g, b);
  const safeS = s < 10 ? 65 : s;
  const safeL = clamp(l, 25, 75);

  return {
    complementary: [
      makeHarmonySwatch(h, s, l, 'Màu gốc'),
      makeHarmonySwatch(h + 180, safeS, safeL, 'Bổ túc (+180°)'),
    ],
    analogous: [
      makeHarmonySwatch(h - 30, safeS, safeL, 'Tương đồng (-30°)'),
      makeHarmonySwatch(h, s, l, 'Màu gốc'),
      makeHarmonySwatch(h + 30, safeS, safeL, 'Tương đồng (+30°)'),
    ],
    triadic: [
      makeHarmonySwatch(h, s, l, 'Màu gốc'),
      makeHarmonySwatch(h + 120, safeS, safeL, 'Bộ ba (+120°)'),
      makeHarmonySwatch(h + 240, safeS, safeL, 'Bộ ba (+240°)'),
    ],
  };
}
