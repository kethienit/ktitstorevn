import { describe, expect, it } from 'vitest';
import {
  formatHslString,
  formatRgbString,
  generateHarmonies,
  generateTintsAndShades,
  getContrastRatio,
  getWcagBadge,
  hexToRgba,
  hslToRgb,
  hsvToRgb,
  parseColorInput,
  rgbaToHex8,
  rgbToHex,
  rgbToHsl,
  rgbToHsv,
} from './colorMath';

describe('Color Picker Math (HEX / RGB / HSL / HSV / WCAG / Harmonies)', () => {
  it('converts boundary colors (#000000, #FFFFFF, #808080) accurately across HEX/RGB/HSL/HSV', () => {
    // Black
    expect(hexToRgba('#000000')).toEqual({ r: 0, g: 0, b: 0, a: 1 });
    expect(rgbToHsl(0, 0, 0)).toEqual({ h: 0, s: 0, l: 0, a: 1 });
    expect(rgbToHsv(0, 0, 0)).toEqual({ h: 0, s: 0, v: 0, a: 1 });
    expect(hsvToRgb(0, 0, 0)).toEqual({ r: 0, g: 0, b: 0, a: 1 });

    // White
    expect(hexToRgba('#FFFFFF')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(rgbToHsl(255, 255, 255)).toEqual({ h: 0, s: 0, l: 100, a: 1 });
    expect(rgbToHsv(255, 255, 255)).toEqual({ h: 0, s: 0, v: 100, a: 1 });

    // Neutral Gray #808080
    const gray = hexToRgba('#808080')!;
    expect(gray).toEqual({ r: 128, g: 128, b: 128, a: 1 });
    expect(rgbToHsl(gray.r, gray.g, gray.b).s).toBe(0);
    expect(rgbToHsl(gray.r, gray.g, gray.b).l).toBe(50);
  });

  it('converts primary accent #3B82F6 round-trip across RGB, HSL, and HSV', () => {
    const rgba = hexToRgba('#3B82F6')!;
    expect(rgba).toEqual({ r: 59, g: 130, b: 246, a: 1 });

    const hsl = rgbToHsl(rgba.r, rgba.g, rgba.b);
    expect(hsl).toEqual({ h: 217, s: 91, l: 60, a: 1 });
    expect(formatHslString(hsl)).toBe('hsl(217, 91%, 60%)');

    const backFromHsl = hslToRgb(hsl.h, hsl.s, hsl.l);
    expect(Math.abs(backFromHsl.r - 59)).toBeLessThanOrEqual(2);
    expect(Math.abs(backFromHsl.g - 130)).toBeLessThanOrEqual(2);
    expect(Math.abs(backFromHsl.b - 246)).toBeLessThanOrEqual(2);

    const hsv = rgbToHsv(rgba.r, rgba.g, rgba.b);
    const backFromHsv = hsvToRgb(hsv.h, hsv.s, hsv.v);
    expect(Math.abs(backFromHsv.r - 59)).toBeLessThanOrEqual(1);
    expect(Math.abs(backFromHsv.g - 130)).toBeLessThanOrEqual(1);
    expect(Math.abs(backFromHsv.b - 246)).toBeLessThanOrEqual(1);
    expect(rgbToHex(59, 130, 246, false)).toBe('#3b82f6');
  });

  it('supports shorthand 3-char HEX (#09F, #f0a) and 8-char Alpha HEX (#3B82F6CC)', () => {
    expect(hexToRgba('#09F')).toEqual({ r: 0, g: 153, b: 255, a: 1 });
    expect(hexToRgba('#f0a')).toEqual({ r: 255, g: 0, b: 170, a: 1 });

    const alphaHex = rgbaToHex8(59, 130, 246, 0.8, true);
    expect(alphaHex).toBe('#3B82F6CC');
    const parsedAlpha = hexToRgba('#3B82F6CC')!;
    expect(parsedAlpha.r).toBe(59);
    expect(parsedAlpha.g).toBe(130);
    expect(parsedAlpha.b).toBe(246);
    expect(parsedAlpha.a).toBeCloseTo(0.8, 2);
    expect(formatRgbString(parsedAlpha)).toBe('rgba(59, 130, 246, 0.8)');
  });

  it('parses flexible user text input (HEX, rgb, rgba, hsl)', () => {
    expect(parseColorInput('#f0a')).not.toBeNull();
    expect(parseColorInput('rgb(59, 130, 246)')?.h).toBe(217);
    expect(parseColorInput('rgba(59, 130, 246, 0.5)')?.a).toBe(0.5);
    expect(parseColorInput('hsl(217, 91%, 60%)')?.h).toBe(217);
    expect(parseColorInput('not-a-color')).toBeNull();
  });

  it('computes WCAG Contrast Ratio accurately (White on Black = 21:1)', () => {
    const ratio = getContrastRatio({ r: 255, g: 255, b: 255 }, { r: 0, g: 0, b: 0 });
    expect(ratio).toBe(21);
    expect(getWcagBadge(ratio)).toBe('AAA');

    const sameRatio = getContrastRatio({ r: 120, g: 120, b: 120 }, { r: 120, g: 120, b: 120 });
    expect(sameRatio).toBe(1);
    expect(getWcagBadge(sameRatio)).toBe('Khó đọc');
  });

  it('generates Complementary harmony (+180° hue) and monotonic Tints & Shades', () => {
    // Pure Red (#FF0000, hue=0) -> Complementary should be Cyan (#00FFFF, hue=180)
    const harmonies = generateHarmonies(255, 0, 0);
    expect(harmonies.complementary).toHaveLength(2);
    expect(harmonies.complementary[0].hex).toBe('#FF0000');
    expect(harmonies.complementary[1].hex).toBe('#00FFFF');
    expect(harmonies.analogous).toHaveLength(3);
    expect(harmonies.triadic).toHaveLength(3);

    const scale = generateTintsAndShades(59, 130, 246, 11);
    expect(scale).toHaveLength(11);
    // First swatch is much lighter than last swatch
    const firstLum = scale[0].r + scale[0].g + scale[0].b;
    const lastLum = scale[10].r + scale[10].g + scale[10].b;
    expect(firstLum).toBeGreaterThan(lastLum);
  });
});
