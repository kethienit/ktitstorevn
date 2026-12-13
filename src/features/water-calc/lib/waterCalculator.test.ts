import { describe, expect, it } from 'vitest';
import {
  calculateWater,
  DEFAULT_CUSTOM_TIERS,
  DEFAULT_TAX_BY_REGION,
  type WaterCalcInput,
} from './waterCalculator';

const HCM_BASE: WaterCalcInput = {
  region: 'hcm',
  mode: 'm3ToMoney',
  value: 16,
  taxIncluded: true,
  quotaUnits: 4,
  policy: 'normal',
  tax: DEFAULT_TAX_BY_REGION.hcm,
  customType: 'fixed',
  fixedPrice: 20_000,
  customTiers: DEFAULT_CUSTOM_TIERS,
};

const HANOI_BASE: WaterCalcInput = {
  ...HCM_BASE,
  region: 'hanoi',
  quotaUnits: 1,
  tax: DEFAULT_TAX_BY_REGION.hanoi,
};

describe('calculateWater – TP.HCM (SAWACO 2026)', () => {
  it('đơn giá đã gồm thuế phí khớp chính xác: B1 = 9.206, B2 = 17.725, B3 = 19.786 đ/m³', () => {
    const r1 = calculateWater({ ...HCM_BASE, value: 1 })!;
    expect(Math.round(r1.totalPayment)).toBe(9_206);

    // 4 người: B1 = 16 m³, B2 = 8 m³ (17..24), B3 = từ 25 m³
    const r16 = calculateWater({ ...HCM_BASE, value: 16 })!;
    expect(Math.round(r16.avgPricePerM3)).toBe(9_206);
    expect(r16.currentTier).toBe(1);

    const r20 = calculateWater({ ...HCM_BASE, value: 20 })!;
    expect(r20.currentTier).toBe(2);
    expect(Math.round(r20.tiers[1].unitPrice * r20.effectiveMultiplier)).toBe(17_725);

    const r30 = calculateWater({ ...HCM_BASE, value: 30 })!;
    expect(r30.currentTier).toBe(3);
    expect(r30.isAtHighestTier).toBe(true);
    expect(Math.round(r30.tiers[2].unitPrice * r30.effectiveMultiplier)).toBe(19_786);
  });

  it('tính ngược TP.HCM (tiền -> m³) khớp 2 chiều chính xác với tính xuôi', () => {
    for (const m3 of [10, 16, 20, 30]) {
      const forward = calculateWater({ ...HCM_BASE, value: m3 })!;
      const reverse = calculateWater({
        ...HCM_BASE,
        mode: 'moneyToM3',
        value: forward.totalPayment,
        taxIncluded: true,
      })!;
      expect(reverse.totalM3).toBeCloseTo(m3, 4);
    }
  });

  it('0 nhân khẩu cảnh báo chưa đăng ký định mức và tính bậc cao nhất 14.400 đ/m³', () => {
    const r = calculateWater({ ...HCM_BASE, quotaUnits: 0, value: 10 })!;
    expect(r.noQuotaWarning).toBe(true);
    expect(r.baseWaterCost).toBe(144_000);
  });
});

describe('calculateWater – Hà Nội (HAWACOM 2026)', () => {
  it('1 hộ dùng 10 m³, 20 m³, 35 m³ khớp biểu giá 4 bậc + VAT 5% + BVMT 10%', () => {
    const r10 = calculateWater({ ...HANOI_BASE, value: 10 })!;
    expect(r10.baseWaterCost).toBe(85_000);
    expect(Math.round(r10.totalPayment)).toBe(Math.round(85_000 * 1.15));

    const r20 = calculateWater({ ...HANOI_BASE, value: 20 })!;
    expect(r20.baseWaterCost).toBe(85_000 + 99_000);
    expect(r20.currentTier).toBe(2);

    const r35 = calculateWater({ ...HANOI_BASE, value: 35 })!;
    expect(r35.baseWaterCost).toBe(85_000 + 99_000 + 160_000 + 5 * 27_000);
    expect(r35.currentTier).toBe(4);
    expect(r35.isAtHighestTier).toBe(true);

    // Kiểm tra ngược chiều cho Hà Nội
    const rev = calculateWater({
      ...HANOI_BASE,
      mode: 'moneyToM3',
      value: r35.totalPayment,
      taxIncluded: true,
    })!;
    expect(rev.totalM3).toBeCloseTo(35, 4);
  });
});
