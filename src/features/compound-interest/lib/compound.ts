export type ContributionFreq = 'monthly' | 'yearly';
export type ContributionTiming = 'end' | 'start';
export type CompoundingFreq = 'monthly' | 'quarterly' | 'semiannual' | 'yearly';
export type DepositPayoutMode = 'end' | 'monthly' | 'rollover';

export interface CompoundInput {
  initialPrincipal: number;
  contribution: number;
  contributionFreq: ContributionFreq;
  contributionTiming: ContributionTiming;
  annualRatePercent: number;
  years: number;
  compounding: CompoundingFreq;
  inflationPercent: number;
}

export interface GrowthRow {
  period: number;
  label: string;
  periodContribution: number;
  periodInterest: number;
  totalPrincipal: number;
  totalContributed: number;
  totalInterest: number;
  endingBalance: number;
  realEndingBalance: number;
}

export interface SavingsResult {
  initialPrincipal: number;
  totalAddedContribution: number;
  totalInvested: number;
  totalInterest: number;
  finalBalance: number;
  profitPercent: number;
  inflationPercent: number;
  realValue: number;
  monthlyPayout?: number;
  rows: GrowthRow[];
}

const COMPOUNDING_STEP_MONTHS: Record<CompoundingFreq, number> = {
  monthly: 1,
  quarterly: 3,
  semiannual: 6,
  yearly: 12,
};

/**
 * Tính lãi kép & tích lũy dài hạn (mô phỏng chuẩn từng tháng, hỗ trợ mọi chu kỳ ghép lãi,
 * góp đầu kỳ/cuối kỳ, lãi suất 0%, gốc 0đ và quy đổi sức mua thực sau lạm phát).
 */
export function calculateCompound(input: CompoundInput): SavingsResult | null {
  const initialPrincipal = Math.max(0, Math.round(input.initialPrincipal || 0));
  const contribution = Math.max(0, Math.round(input.contribution || 0));
  const years = Math.max(1, Math.min(50, Math.floor(input.years) || 1));
  const annualRate = Math.max(0, Number.isFinite(input.annualRatePercent) ? input.annualRatePercent : 0) / 100;
  const inflationPercent = Math.max(0, Number.isFinite(input.inflationPercent) ? input.inflationPercent : 0);
  const inflationRate = inflationPercent / 100;

  if (initialPrincipal <= 0 && contribution <= 0) return null;

  const stepMonths = COMPOUNDING_STEP_MONTHS[input.compounding];
  const monthlyRate = annualRate / 12;

  let balance = initialPrincipal;
  let accrued = 0;
  let totalAdded = 0;
  let totalInterest = 0;
  const rows: GrowthRow[] = [];

  for (let y = 1; y <= years; y++) {
    let yearContrib = 0;
    let yearInterest = 0;

    for (let m = 1; m <= 12; m++) {
      const shouldContribStart =
        contribution > 0 &&
        input.contributionTiming === 'start' &&
        (input.contributionFreq === 'monthly' || m === 1);

      const shouldContribEnd =
        contribution > 0 &&
        input.contributionTiming === 'end' &&
        (input.contributionFreq === 'monthly' || m === 12);

      if (shouldContribStart) {
        balance += contribution;
        yearContrib += contribution;
        totalAdded += contribution;
      }

      // Lãi phát sinh trong tháng trên số dư đang sinh lời
      accrued += balance * monthlyRate;
      if (m % stepMonths === 0) {
        balance += accrued;
        yearInterest += accrued;
        totalInterest += accrued;
        accrued = 0;
      }

      if (shouldContribEnd) {
        balance += contribution;
        yearContrib += contribution;
        totalAdded += contribution;
      }
    }

    const ending = Math.round(balance);
    const realEnding =
      inflationRate > 0 ? Math.round(ending / Math.pow(1 + inflationRate, y)) : ending;

    rows.push({
      period: y,
      label: `Năm ${y}`,
      periodContribution: Math.round(yearContrib),
      periodInterest: Math.round(yearInterest),
      totalPrincipal: initialPrincipal + Math.round(totalAdded),
      totalContributed: Math.round(totalAdded),
      totalInterest: Math.round(totalInterest),
      endingBalance: ending,
      realEndingBalance: realEnding,
    });
  }

  const finalBalance = Math.round(balance);
  const totalInvested = initialPrincipal + Math.round(totalAdded);
  const roundedInterest = Math.max(0, finalBalance - totalInvested);
  const profitPercent = totalInvested > 0 ? (roundedInterest / totalInvested) * 100 : 0;
  const realValue =
    inflationRate > 0 ? Math.round(finalBalance / Math.pow(1 + inflationRate, years)) : finalBalance;

  return {
    initialPrincipal,
    totalAddedContribution: Math.round(totalAdded),
    totalInvested,
    totalInterest: roundedInterest,
    finalBalance,
    profitPercent,
    inflationPercent,
    realValue,
    rows,
  };
}

export interface TermDepositInput {
  principal: number;
  termMonths: number;
  annualRatePercent: number;
  payoutMode: DepositPayoutMode;
  rolloverCount: number;
}

/**
 * Tính gửi tiết kiệm ngân hàng có kỳ hạn (cuối kỳ / hàng tháng / tự động tái tục gốc + lãi).
 */
export function calculateTermDeposit(input: TermDepositInput): SavingsResult | null {
  const principal = Math.max(0, Math.round(input.principal || 0));
  if (principal <= 0) return null;

  const termMonths = Math.max(1, Math.min(120, Math.floor(input.termMonths) || 1));
  const rate = Math.max(0, Number.isFinite(input.annualRatePercent) ? input.annualRatePercent : 0) / 100;
  const rows: GrowthRow[] = [];

  if (input.payoutMode === 'end') {
    const interest = Math.round(principal * rate * (termMonths / 12));
    const finalBalance = principal + interest;
    rows.push({
      period: 1,
      label: `Kỳ hạn ${termMonths} tháng`,
      periodContribution: 0,
      periodInterest: interest,
      totalPrincipal: principal,
      totalContributed: 0,
      totalInterest: interest,
      endingBalance: finalBalance,
      realEndingBalance: finalBalance,
    });
    return {
      initialPrincipal: principal,
      totalAddedContribution: 0,
      totalInvested: principal,
      totalInterest: interest,
      finalBalance,
      profitPercent: (interest / principal) * 100,
      inflationPercent: 0,
      realValue: finalBalance,
      rows,
    };
  }

  if (input.payoutMode === 'monthly') {
    const monthlyPayout = Math.round((principal * rate) / 12);
    let cumInterest = 0;
    for (let m = 1; m <= termMonths; m++) {
      cumInterest += monthlyPayout;
      rows.push({
        period: m,
        label: `Tháng ${m}`,
        periodContribution: 0,
        periodInterest: monthlyPayout,
        totalPrincipal: principal,
        totalContributed: 0,
        totalInterest: cumInterest,
        endingBalance: principal + cumInterest,
        realEndingBalance: principal + cumInterest,
      });
    }
    const finalBalance = principal + cumInterest;
    return {
      initialPrincipal: principal,
      totalAddedContribution: 0,
      totalInvested: principal,
      totalInterest: cumInterest,
      finalBalance,
      profitPercent: (cumInterest / principal) * 100,
      inflationPercent: 0,
      realValue: finalBalance,
      monthlyPayout,
      rows,
    };
  }

  // rollover: tự động tái tục gốc + lãi qua N kỳ
  const cycles = Math.max(1, Math.min(50, Math.floor(input.rolloverCount) || 1));
  let balance = principal;
  let totalInterest = 0;

  for (let k = 1; k <= cycles; k++) {
    const periodInterest = Math.round(balance * rate * (termMonths / 12));
    balance += periodInterest;
    totalInterest += periodInterest;
    rows.push({
      period: k,
      label: `Kỳ ${k} (${k * termMonths}T)`,
      periodContribution: 0,
      periodInterest,
      totalPrincipal: principal,
      totalContributed: 0,
      totalInterest,
      endingBalance: balance,
      realEndingBalance: balance,
    });
  }

  return {
    initialPrincipal: principal,
    totalAddedContribution: 0,
    totalInvested: principal,
    totalInterest,
    finalBalance: balance,
    profitPercent: (totalInterest / principal) * 100,
    inflationPercent: 0,
    realValue: balance,
    rows,
  };
}

/** Rút gọn số tiền lớn kiểu "~1,25 tỷ đồng" hoặc "~85,4 triệu đồng" */
export function formatShortVietnameseMoney(amount: number): string {
  const abs = Math.abs(amount);
  const fmt = (val: number, maxFrac = 2) =>
    new Intl.NumberFormat('vi-VN', { maximumFractionDigits: maxFrac }).format(val);
  if (abs >= 1_000_000_000_000) return `~${fmt(amount / 1_000_000_000_000)} nghìn tỷ đồng`;
  if (abs >= 1_000_000_000) return `~${fmt(amount / 1_000_000_000)} tỷ đồng`;
  if (abs >= 1_000_000) return `~${fmt(amount / 1_000_000, 1)} triệu đồng`;
  if (abs >= 1_000) return `~${fmt(amount / 1_000, 0)} nghìn đồng`;
  return `${fmt(amount, 0)} đồng`;
}

/** Xuất bảng tăng trưởng ra chuỗi CSV (UTF-8 BOM mở trực tiếp trên Excel) */
export function buildSavingsCsv(result: SavingsResult): string {
  const header = [
    'Năm / Kỳ',
    'Vốn góp trong kỳ (VNĐ)',
    'Lãi sinh ra trong kỳ (VNĐ)',
    'Tổng vốn đã góp (VNĐ)',
    'Tổng lãi tích lũy (VNĐ)',
    'Tổng số dư cuối kỳ (VNĐ)',
  ];
  const lines = [
    header.join(','),
    ...result.rows.map((r) =>
      [r.label, r.periodContribution, r.periodInterest, r.totalPrincipal, r.totalInterest, r.endingBalance].join(','),
    ),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}
