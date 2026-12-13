import { describe, expect, it } from 'vitest';
import {
  buildSavingsCsv,
  calculateCompound,
  calculateTermDeposit,
  formatShortVietnameseMoney,
  type CompoundInput,
} from './compound';

const BASE: CompoundInput = {
  initialPrincipal: 100_000_000,
  contribution: 0,
  contributionFreq: 'monthly',
  contributionTiming: 'end',
  annualRatePercent: 10,
  years: 5,
  compounding: 'yearly',
  inflationPercent: 0,
};

describe('calculateCompound', () => {
  it('1. Lãi suất 0% không chia cho 0 và lãi = 0', () => {
    const r = calculateCompound({
      ...BASE,
      initialPrincipal: 10_000_000,
      contribution: 1_000_000,
      annualRatePercent: 0,
      years: 3,
      compounding: 'monthly',
    })!;
    expect(r.totalInvested).toBe(10_000_000 + 36_000_000);
    expect(r.totalInterest).toBe(0);
    expect(r.finalBalance).toBe(46_000_000);
  });

  it('2. Vốn ban đầu 0đ, chỉ góp định kỳ hàng tháng (đầu kỳ > cuối kỳ)', () => {
    const end = calculateCompound({
      ...BASE,
      initialPrincipal: 0,
      contribution: 2_000_000,
      contributionFreq: 'monthly',
      contributionTiming: 'end',
      annualRatePercent: 8,
      years: 5,
      compounding: 'monthly',
    })!;
    const start = calculateCompound({
      ...BASE,
      initialPrincipal: 0,
      contribution: 2_000_000,
      contributionFreq: 'monthly',
      contributionTiming: 'start',
      annualRatePercent: 8,
      years: 5,
      compounding: 'monthly',
    })!;
    expect(end.totalInvested).toBe(120_000_000);
    expect(end.totalInterest).toBeGreaterThan(20_000_000);
    expect(start.finalBalance).toBeGreaterThan(end.finalBalance);
  });

  it('3. Không góp thêm (chỉ gửi 1 cục): ghép lãi hàng tháng > hàng năm và khớp công thức (1+r/n)^(nt)', () => {
    const yearly = calculateCompound({ ...BASE, compounding: 'yearly' })!;
    const monthly = calculateCompound({ ...BASE, compounding: 'monthly' })!;

    expect(yearly.finalBalance).toBe(Math.round(100_000_000 * Math.pow(1.1, 5)));
    expect(monthly.finalBalance).toBe(Math.round(100_000_000 * Math.pow(1 + 0.1 / 12, 60)));
    expect(monthly.finalBalance).toBeGreaterThan(yearly.finalBalance);
  });

  it('4. Quy đổi sức mua thực sau lạm phát chính xác', () => {
    const r = calculateCompound({
      ...BASE,
      initialPrincipal: 100_000_000,
      annualRatePercent: 10,
      years: 10,
      compounding: 'yearly',
      inflationPercent: 4,
    })!;
    const expectedReal = Math.round(r.finalBalance / Math.pow(1.04, 10));
    expect(r.realValue).toBe(expectedReal);
    expect(r.realValue).toBeLessThan(r.finalBalance);
  });
});

describe('calculateTermDeposit', () => {
  it('5. Gửi tiết kiệm cuối kỳ, hàng tháng và tự động tái tục gốc + lãi', () => {
    const end = calculateTermDeposit({
      principal: 100_000_000,
      termMonths: 6,
      annualRatePercent: 6,
      payoutMode: 'end',
      rolloverCount: 1,
    })!;
    expect(end.totalInterest).toBe(3_000_000);
    expect(end.finalBalance).toBe(103_000_000);

    const monthly = calculateTermDeposit({
      principal: 120_000_000,
      termMonths: 12,
      annualRatePercent: 6,
      payoutMode: 'monthly',
      rolloverCount: 1,
    })!;
    expect(monthly.monthlyPayout).toBe(600_000);
    expect(monthly.totalInterest).toBe(7_200_000);

    const rollover = calculateTermDeposit({
      principal: 100_000_000,
      termMonths: 6,
      annualRatePercent: 6,
      payoutMode: 'rollover',
      rolloverCount: 3,
    })!;
    // Kỳ 1: 103tr -> Kỳ 2: 106,09tr -> Kỳ 3: 109,272,700đ
    expect(rollover.rows).toHaveLength(3);
    expect(rollover.finalBalance).toBe(109_272_700);
    expect(buildSavingsCsv(rollover).startsWith('\uFEFF')).toBe(true);
  });

  it('format rút gọn tiền Việt dễ đọc', () => {
    expect(formatShortVietnameseMoney(1_250_000_000)).toBe('~1,25 tỷ đồng');
    expect(formatShortVietnameseMoney(85_400_000)).toBe('~85,4 triệu đồng');
  });
});
