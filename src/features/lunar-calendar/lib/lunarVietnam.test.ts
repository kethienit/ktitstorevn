import { describe, expect, it } from 'vitest';
import {
  getCanChiInfo,
  getLeapMonthOfLunarYear,
  getLunarMonthLength,
  lunarToSolar,
  solarToLunar,
} from './lunarVietnam';

describe('lunarVietnam (Hồ Ngọc Đức – UTC+7)', () => {
  it('17/02/2026 (DL) <-> 01/01/2026 (AL – Tết Bính Ngọ)', () => {
    const l = solarToLunar(17, 2, 2026);
    expect(l).toEqual({ lunarDay: 1, lunarMonth: 1, lunarYear: 2026, isLeapMonth: false });
    expect(lunarToSolar(1, 1, 2026, false)).toEqual({ day: 17, month: 2, year: 2026 });
    expect(getCanChiInfo({ day: 17, month: 2, year: 2026 }, l).yearCanChi).toBe('Bính Ngọ');
  });

  it('05/02/2027 (DL) <-> 29/12/2026 (AL – Giao thừa, tháng Chạp 2026 thiếu không có ngày 30)', () => {
    const l = solarToLunar(5, 2, 2027);
    expect(l).toEqual({ lunarDay: 29, lunarMonth: 12, lunarYear: 2026, isLeapMonth: false });
    expect(lunarToSolar(29, 12, 2026, false)).toEqual({ day: 5, month: 2, year: 2027 });
    expect(getLunarMonthLength(12, 2026, false)).toBe(29);
    expect(lunarToSolar(30, 12, 2026, false)).toBeNull();
  });

  it('06/02/2027 (DL) <-> 01/01/2027 (AL – Tết Đinh Mùi, Thứ Bảy, Bính Thìn / Nhâm Dần / Đinh Mùi)', () => {
    const l = solarToLunar(6, 2, 2027);
    expect(l).toEqual({ lunarDay: 1, lunarMonth: 1, lunarYear: 2027, isLeapMonth: false });
    expect(lunarToSolar(1, 1, 2027, false)).toEqual({ day: 6, month: 2, year: 2027 });

    const info = getCanChiInfo({ day: 6, month: 2, year: 2027 }, l);
    expect(info.weekday).toBe('Thứ Bảy');
    expect(info.dayCanChi).toBe('Bính Thìn');
    expect(info.monthCanChi).toBe('Nhâm Dần');
    expect(info.yearCanChi).toBe('Đinh Mùi');
  });

  it('16/04/2027 (DL) <-> 10/03/2027 (AL – Giỗ Tổ Hùng Vương, Thứ Sáu)', () => {
    const l = solarToLunar(16, 4, 2027);
    expect(l).toEqual({ lunarDay: 10, lunarMonth: 3, lunarYear: 2027, isLeapMonth: false });
    expect(lunarToSolar(10, 3, 2027, false)).toEqual({ day: 16, month: 4, year: 2027 });
    expect(getCanChiInfo({ day: 16, month: 4, year: 2027 }, l).weekday).toBe('Thứ Sáu');
  });

  it('năm nhuận 2025 (có tháng 6 nhuận AL) đổi 2 chiều chính xác tuyệt đối', () => {
    expect(getLeapMonthOfLunarYear(2025)).toBe(6);
    const solar = lunarToSolar(15, 6, 2025, true);
    expect(solar).toEqual({ day: 8, month: 8, year: 2025 });
    expect(solarToLunar(8, 8, 2025)).toEqual({
      lunarDay: 15,
      lunarMonth: 6,
      lunarYear: 2025,
      isLeapMonth: true,
    });
    // Tháng 5 năm 2025 không phải tháng nhuận -> trả về null
    expect(lunarToSolar(15, 5, 2025, true)).toBeNull();
  });
});
