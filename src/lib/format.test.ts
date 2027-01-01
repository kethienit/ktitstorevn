import { describe, expect, it } from 'vitest';
import { formatCompactVnd, formatInt, formatVnd, onlyDigits } from './format';

describe('format utilities', () => {
  it('formatVnd dùng non-breaking space (\\u00A0đ) để đơn vị đ không rớt dòng lẻ', () => {
    expect(formatVnd(1_500_000)).toBe('1.500.000\u00A0đ');
    expect(formatVnd(608_796.4)).toBe('608.796\u00A0đ');
    expect(formatVnd(0)).toBe('0\u00A0đ');
  });

  it('formatInt, onlyDigits và formatCompactVnd hoạt động nhất quán', () => {
    expect(formatInt(250_000)).toBe('250.000');
    expect(onlyDigits('00123abc45')).toBe('12345');
    expect(formatCompactVnd(1_500_000)).toBe('1,5 triệu');
    expect(formatCompactVnd(300_000)).toBe('300k');
  });
});
