import { describe, expect, it } from 'vitest';
import { calcCostFromKwh, calcKwhFromCost, calculate, getTierBounds } from './calculator';
import { TARIFFS } from '../data/tariffs';
import { formatCompactVnd, groupThousands, onlyDigits } from './format';

const NEW = TARIFFS.new5;
const OLD = TARIFFS.old6;

describe('getTierBounds', () => {
  it('định mức 1 hộ theo biểu giá mới', () => {
    expect(getTierBounds(NEW, 1).map((b) => b.capacity)).toEqual([100, 100, 200, 300, null]);
  });
  it('nhân định mức theo số hộ', () => {
    const b = getTierBounds(NEW, 2);
    expect(b.map((x) => x.capacity)).toEqual([200, 200, 400, 600, null]);
    expect(b[1]).toMatchObject({ from: 201, to: 400 });
  });
});

describe('calcCostFromKwh', () => {
  it('100 kWh biểu giá mới', () => {
    expect(calcCostFromKwh(100, NEW, 1, 8).preTax).toBe(190_100);
  });
  it('412 kWh biểu giá mới', () => {
    const r = calcCostFromKwh(412, NEW, 1, 8);
    expect(r.preTax).toBe(190_100 + 228_900 + 578_800 + 12 * 3456);
    expect(r.currentTier).toBe(4);
  });
  it('2 hộ: 200 kWh vẫn ở bậc 1', () => {
    const r = calcCostFromKwh(200, NEW, 2, 8);
    expect(r.preTax).toBe(200 * 1901);
    expect(r.currentTier).toBe(1);
  });
  it('biểu giá cũ 50 kWh', () => {
    expect(calcCostFromKwh(50, OLD, 1, 10).preTax).toBe(99_200);
  });
  it('VAT 10%', () => {
    const r = calcCostFromKwh(100, NEW, 1, 10);
    expect(r.vat).toBeCloseTo(19_010);
    expect(r.total).toBeCloseTo(209_110);
  });
});

describe('calcKwhFromCost', () => {
  it('đúng biên bậc 1', () => {
    const r = calcKwhFromCost(190_100, NEW, 1, 8);
    expect(r.kwh).toBeCloseTo(100);
    expect(r.currentTier).toBe(1);
  });
  it('vượt sang bậc cuối không giới hạn', () => {
    const r = calcKwhFromCost(10_000_000, NEW, 1, 8);
    expect(r.currentTier).toBe(5);
    expect(calcCostFromKwh(r.kwh, NEW, 1, 8).preTax).toBeCloseTo(10_000_000, 4);
  });
  it.each([
    [NEW, 1], [NEW, 3], [OLD, 1], [OLD, 4],
  ])('nghịch đảo khớp với tính thuận (%#)', (tariff, n) => {
    for (const money of [1, 50_000, 300_000, 777_777, 1_500_000, 2_345_678, 9_999_999]) {
      const kwh = calcKwhFromCost(money, tariff, n, 8).kwh;
      expect(calcCostFromKwh(kwh, tariff, n, 8).preTax).toBeCloseTo(money, 4);
    }
  });
});

describe('calculate', () => {
  it('đã gồm VAT 8%: 1.080.000 -> trước thuế 1.000.000', () => {
    const r = calculate({ mode: 'moneyToKwh', value: 1_080_000, vatIncluded: true, vatRatePercent: 8, households: 1, tariff: NEW })!;
    expect(r.preTax).toBeCloseTo(1_000_000);
    expect(r.vat).toBeCloseTo(80_000);
    expect(r.total).toBeCloseTo(1_080_000);
  });
  it('chưa gồm VAT', () => {
    const r = calculate({ mode: 'moneyToKwh', value: 1_000_000, vatIncluded: false, vatRatePercent: 8, households: 1, tariff: NEW })!;
    expect(r.preTax).toBeCloseTo(1_000_000);
    expect(r.total).toBeCloseTo(1_080_000);
  });
  it('giá trị 0 trả về null', () => {
    expect(calculate({ mode: 'moneyToKwh', value: 0, vatIncluded: true, vatRatePercent: 8, households: 1, tariff: NEW })).toBeNull();
  });
});

describe('format', () => {
  it('parse chuỗi dán', () => {
    expect(onlyDigits('1.500.000đ')).toBe('1500000');
    expect(onlyDigits('1,500,000')).toBe('1500000');
    expect(onlyDigits('-00450abc')).toBe('450');
  });
  it('nhóm hàng nghìn', () => {
    expect(groupThousands('1500000')).toBe('1.500.000');
    expect(groupThousands('999')).toBe('999');
  });
  it('rút gọn', () => {
    expect(formatCompactVnd(300_000)).toBe('300k');
    expect(formatCompactVnd(1_000_000)).toBe('1 triệu');
  });
});
