import { describe, expect, it } from 'vitest';
import { buildScheduleCsv, calculateInstallment, type InstallmentInput } from './installment';

const BASE: InstallmentInput = {
  productPrice: 20_000_000,
  downPayment: 0,
  months: 12,
  ratePercent: 0,
  rateUnit: 'month',
  method: 'annuity',
  conversionFeeValue: 0,
  conversionFeeMode: 'percent',
  insuranceFeeValue: 0,
  insuranceFeeMode: 'percent',
  collectionFeeMonthly: 0,
};

describe('calculateInstallment', () => {
  it('1. Lãi suất 0% có phí chuyển đổi 5% (không lỗi chia cho 0)', () => {
    const r = calculateInstallment({
      ...BASE,
      productPrice: 24_000_000,
      months: 12,
      ratePercent: 0,
      method: 'annuity',
      conversionFeeValue: 5,
      conversionFeeMode: 'percent',
    })!;

    expect(r.loanAmount).toBe(24_000_000);
    expect(r.totalInterest).toBe(0);
    expect(r.conversionFee).toBe(1_200_000);
    expect(r.firstMonthPayment).toBe(2_000_000);
    expect(r.schedule.reduce((s, row) => s + row.principal, 0)).toBe(24_000_000);
    expect(r.schedule[r.schedule.length - 1].endingBalance).toBe(0);
    // Phí chuyển đổi 5% trả trước cho kỳ hạn 12 tháng -> APR thực tế khoảng ~9-10%/năm
    expect(r.effectiveAprAnnual).toBeGreaterThan(8);
    expect(r.effectiveAprAnnual).toBeLessThan(12);
  });

  it('2. Lãi phẳng 2%/tháng: tổng gốc khớp khoản vay, APR thực tế ~42%/năm', () => {
    const r = calculateInstallment({
      ...BASE,
      productPrice: 25_000_000,
      downPayment: 5_000_000,
      months: 12,
      ratePercent: 2,
      rateUnit: 'month',
      method: 'flat',
    })!;

    expect(r.loanAmount).toBe(20_000_000);
    expect(r.totalInterest).toBe(20_000_000 * 0.02 * 12); // 4.800.000
    expect(r.schedule.reduce((s, row) => s + row.principal, 0)).toBe(20_000_000);
    expect(r.schedule[r.schedule.length - 1].endingBalance).toBe(0);
    // Lãi phẳng 2%/tháng quy đổi APR thực tế xấp xỉ 41-43%/năm
    expect(r.effectiveAprAnnual).toBeGreaterThan(40);
    expect(r.effectiveAprAnnual).toBeLessThan(44);
  });

  it('3. Dư nợ giảm dần – Trả đều hàng tháng (PMT), lãi 12%/năm', () => {
    const r = calculateInstallment({
      ...BASE,
      productPrice: 100_000_000,
      downPayment: 0,
      months: 12,
      ratePercent: 12,
      rateUnit: 'year',
      method: 'annuity',
    })!;

    expect(r.monthlyRatePercent).toBeCloseTo(1);
    expect(r.schedule).toHaveLength(12);
    expect(r.schedule.reduce((s, row) => s + row.principal, 0)).toBe(100_000_000);
    expect(r.schedule[11].endingBalance).toBe(0);
    // Gốc tăng dần, lãi giảm dần
    expect(r.schedule[11].principal).toBeGreaterThan(r.schedule[0].principal);
    expect(r.schedule[11].interest).toBeLessThan(r.schedule[0].interest);
    // APR thực tế khớp ~12%/năm khi không có phí ẩn
    expect(r.effectiveAprAnnual).toBeCloseTo(12, 0);
    // So sánh: tổng lãi PMT phải nhỏ hơn nhiều so với tổng lãi phẳng cùng mức 1%/tháng
    expect(r.compareAnnuityInterest).toBeLessThan(r.compareFlatInterest);
  });

  it('4. Dư nợ giảm dần – Gốc cố định: đóng giảm dần mỗi tháng, dư nợ cuối = 0', () => {
    const r = calculateInstallment({
      ...BASE,
      productPrice: 30_000_000,
      downPayment: 6_000_000,
      months: 12,
      ratePercent: 12,
      rateUnit: 'year',
      method: 'declining_principal',
      collectionFeeMonthly: 12_000,
    })!;

    expect(r.loanAmount).toBe(24_000_000);
    expect(r.firstMonthPayment).toBe(2_000_000 + 240_000 + 12_000);
    expect(r.lastMonthPayment).toBe(2_000_000 + 20_000 + 12_000);
    expect(r.firstMonthPayment).toBeGreaterThan(r.lastMonthPayment);
    expect(r.totalCollectionFee).toBe(12_000 * 12);
    expect(r.schedule.reduce((s, row) => s + row.principal, 0)).toBe(24_000_000);
    expect(r.schedule[11].endingBalance).toBe(0);

    const csv = buildScheduleCsv(r);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv.split('\r\n')).toHaveLength(13);
  });
});
