import { describe, expect, it } from 'vitest';
import {
  formatAmountChip,
  getAmountSuggestions,
  MAX_SUGGESTED_AMOUNT,
} from './amountSuggestions';

describe('VietQR Smart Amount Suggestions', () => {
  it('formats Vietnamese chip labels cleanly without trailing zeros', () => {
    expect(formatAmountChip(0)).toBe('0k');
    expect(formatAmountChip(12_500)).toBe('12,5k');
    expect(formatAmountChip(30_000)).toBe('30k');
    expect(formatAmountChip(350_000)).toBe('350k');
    expect(formatAmountChip(1_000_000)).toBe('1 triệu');
    expect(formatAmountChip(1_250_000)).toBe('1,25tr');
    expect(formatAmountChip(3_000_000)).toBe('3tr');
    expect(formatAmountChip(3_500_000)).toBe('3,5tr');
    expect(formatAmountChip(30_000_000)).toBe('30tr');
  });

  it('returns default suggestions with 0k first when input is empty or 0', () => {
    const emptyRes = getAmountSuggestions('');
    expect(emptyRes).toEqual([
      { label: '0k', value: 0 },
      { label: '50k', value: 50_000 },
      { label: '100k', value: 100_000 },
      { label: '200k', value: 200_000 },
      { label: '500k', value: 500_000 },
      { label: '1 triệu', value: 1_000_000 },
    ]);
    expect(getAmountSuggestions(0)).toEqual(emptyRes);
    expect(getAmountSuggestions('0')).toEqual(emptyRes);
  });

  it('generates powers-of-10 dynamic suggestions for single digit "3"', () => {
    const res = getAmountSuggestions('3');
    expect(res.map((c) => c.value)).toEqual([
      0,
      30_000,
      300_000,
      3_000_000,
      30_000_000,
      300_000_000,
    ]);
    expect(res.map((c) => c.label)).toEqual(['0k', '30k', '300k', '3tr', '30tr', '300tr']);
  });

  it('generates powers-of-10 dynamic suggestions with formatted labels for "35" and "125"', () => {
    const res35 = getAmountSuggestions('35');
    expect(res35.map((c) => c.value)).toEqual([
      0,
      35_000,
      350_000,
      3_500_000,
      35_000_000,
      350_000_000,
    ]);
    expect(res35.map((c) => c.label)).toEqual([
      '0k',
      '35k',
      '350k',
      '3,5tr',
      '35tr',
      '350tr',
    ]);

    const res125 = getAmountSuggestions('125');
    expect(res125.map((c) => c.label)).toEqual(['0k', '125k', '1,25tr', '12,5tr', '125tr']);
  });

  it('handles formatted input with thousand separators (e.g. "50.000") and skips current value', () => {
    const res = getAmountSuggestions('50.000');
    expect(res.map((c) => c.value)).toEqual([
      0,
      500_000,
      5_000_000,
      50_000_000,
      500_000_000,
    ]);
  });

  it('never exceeds 500.000.000đ and falls back to default chips when input is very large', () => {
    const res = getAmountSuggestions(400_000_000);
    expect(res[0]).toEqual({ label: '0k', value: 0 });
    expect(res.every((c) => c.value <= MAX_SUGGESTED_AMOUNT)).toBe(true);
    expect(res.map((c) => c.value)).toEqual([0, 50_000, 100_000, 200_000, 500_000, 1_000_000]);
  });
});
