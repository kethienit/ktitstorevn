export type InterestMethod = 'flat' | 'annuity' | 'declining_principal';
export type RateUnit = 'month' | 'year';
export type FeeMode = 'percent' | 'vnd';

export interface InstallmentInput {
  /** Giá sản phẩm / tổng số tiền cần mua (VNĐ) */
  productPrice: number;
  /** Số tiền trả trước (VNĐ) */
  downPayment: number;
  /** Kỳ hạn vay / trả góp (tháng, >= 1) */
  months: number;
  /** Mức lãi suất nhập vào (>= 0) */
  ratePercent: number;
  /** Đơn vị lãi suất: %/tháng hoặc %/năm */
  rateUnit: RateUnit;
  /** Phương thức tính lãi */
  method: InterestMethod;
  /** Phí chuyển đổi / hồ sơ (1 lần) */
  conversionFeeValue: number;
  conversionFeeMode: FeeMode;
  /** Phí bảo hiểm khoản vay (1 lần) */
  insuranceFeeValue: number;
  insuranceFeeMode: FeeMode;
  /** Phí thu hộ hàng tháng (VNĐ/tháng) */
  collectionFeeMonthly: number;
}

export interface ScheduleRow {
  month: number;
  openingBalance: number;
  principal: number;
  interest: number;
  otherFee: number;
  totalPayment: number;
  endingBalance: number;
}

export interface InstallmentResult {
  productPrice: number;
  downPayment: number;
  loanAmount: number;
  months: number;
  monthlyRatePercent: number;
  annualRatePercent: number;
  conversionFee: number;
  insuranceFee: number;
  upfrontFees: number;
  totalCollectionFee: number;
  totalFees: number;
  totalInterest: number;
  /** Tổng tiền lãi + tất cả các loại phí chênh lệch so với mua trả thẳng */
  totalExtraCost: number;
  /** Tỷ lệ % đội giá so với giá gốc sản phẩm */
  extraCostPercent: number;
  /** Tổng số tiền khách thực sự bỏ ra (Trả trước + Gốc vay + Tổng lãi + Tổng phí) */
  grandTotal: number;
  firstMonthPayment: number;
  lastMonthPayment: number;
  /** Lãi suất thực tế quy đổi APR (%/năm) tính theo dòng tiền thực tế gồm cả phí */
  effectiveAprAnnual: number;
  /** Tổng tiền lãi nếu tính theo Lãi phẳng (để so sánh nhanh) */
  compareFlatInterest: number;
  /** Tổng tiền lãi nếu tính theo Dư nợ giảm dần trả đều PMT (để so sánh nhanh) */
  compareAnnuityInterest: number;
  schedule: ScheduleRow[];
}

function calcOneTimeFee(loanAmount: number, value: number, mode: FeeMode): number {
  if (!Number.isFinite(value) || value <= 0 || loanAmount <= 0) return 0;
  return mode === 'percent' ? Math.round((loanAmount * value) / 100) : Math.round(value);
}

/**
 * Tìm lãi suất thực tế hàng tháng (IRR) bằng phương pháp chia đôi (Bisection)
 * thỏa mãn: sum(payment_k / (1 + i)^k) = netReceived, sau đó quy đổi APR = 12 * i * 100.
 */
export function estimateAnnualApr(netReceived: number, monthlyPayments: number[]): number {
  if (netReceived <= 0 || monthlyPayments.length === 0) return 0;
  const totalOutflow = monthlyPayments.reduce((s, v) => s + v, 0);
  if (totalOutflow <= netReceived + 1e-6) return 0;

  const npv = (r: number) => {
    let pv = 0;
    let factor = 1 + r;
    for (let k = 0; k < monthlyPayments.length; k++) {
      pv += monthlyPayments[k] / factor;
      factor *= 1 + r;
    }
    return pv - netReceived;
  };

  let low = 0;
  let high = 10; // tối đa 1000%/tháng
  if (npv(high) > 0) return high * 12 * 100;

  for (let iter = 0; iter < 64; iter++) {
    const mid = (low + high) / 2;
    if (npv(mid) > 0) low = mid;
    else high = mid;
  }
  return ((low + high) / 2) * 12 * 100;
}

function buildSchedule(
  loanAmount: number,
  months: number,
  monthlyRate: number,
  method: InterestMethod,
  collectionFeeMonthly: number,
): ScheduleRow[] {
  const rows: ScheduleRow[] = [];
  if (loanAmount <= 0 || months <= 0) return rows;

  let balance = Math.round(loanAmount);
  const fee = Math.max(0, Math.round(collectionFeeMonthly));

  // Tính PMT cho chế độ dư nợ giảm dần trả đều (xử lý an toàn r === 0)
  const pmtRaw =
    method === 'annuity'
      ? monthlyRate === 0
        ? balance / months
        : (balance * monthlyRate * Math.pow(1 + monthlyRate, months)) /
          (Math.pow(1 + monthlyRate, months) - 1)
      : 0;
  const pmtRounded = Math.round(pmtRaw);
  const flatInterest = Math.round(balance * monthlyRate);
  const basePrincipal = Math.round(balance / months);

  for (let m = 1; m <= months; m++) {
    const opening = balance;
    const isLast = m === months;
    let interest = 0;
    let principal = 0;

    if (method === 'flat') {
      interest = flatInterest;
      principal = isLast ? opening : Math.min(opening, basePrincipal);
    } else if (method === 'annuity') {
      interest = Math.round(opening * monthlyRate);
      if (isLast) {
        principal = opening;
      } else {
        const rawP = monthlyRate === 0 ? basePrincipal : pmtRounded - interest;
        principal = Math.max(0, Math.min(opening, rawP));
      }
    } else {
      // declining_principal: gốc cố định, lãi tính trên dư nợ đầu kỳ
      interest = Math.round(opening * monthlyRate);
      principal = isLast ? opening : Math.min(opening, basePrincipal);
    }

    const ending = opening - principal;
    balance = ending;

    rows.push({
      month: m,
      openingBalance: opening,
      principal,
      interest,
      otherFee: fee,
      totalPayment: principal + interest + fee,
      endingBalance: ending,
    });
  }

  return rows;
}

export function calculateInstallment(input: InstallmentInput): InstallmentResult | null {
  const productPrice = Math.max(0, Math.round(input.productPrice));
  const months = Math.max(1, Math.min(360, Math.floor(input.months) || 1));
  if (productPrice <= 0) return null;

  const downPayment = Math.min(productPrice, Math.max(0, Math.round(input.downPayment)));
  const loanAmount = productPrice - downPayment;
  const ratePercent = Math.max(0, Number.isFinite(input.ratePercent) ? input.ratePercent : 0);
  const monthlyRatePercent = input.rateUnit === 'month' ? ratePercent : ratePercent / 12;
  const annualRatePercent = input.rateUnit === 'year' ? ratePercent : ratePercent * 12;
  const monthlyRate = monthlyRatePercent / 100;

  const conversionFee = calcOneTimeFee(loanAmount, input.conversionFeeValue, input.conversionFeeMode);
  const insuranceFee = calcOneTimeFee(loanAmount, input.insuranceFeeValue, input.insuranceFeeMode);
  const upfrontFees = conversionFee + insuranceFee;
  const collectionFeeMonthly = Math.max(0, Math.round(input.collectionFeeMonthly || 0));

  const schedule = buildSchedule(loanAmount, months, monthlyRate, input.method, collectionFeeMonthly);

  const totalInterest = schedule.reduce((s, r) => s + r.interest, 0);
  const totalCollectionFee = schedule.reduce((s, r) => s + r.otherFee, 0);
  const totalFees = upfrontFees + totalCollectionFee;
  const totalExtraCost = totalInterest + totalFees;
  const grandTotal = downPayment + loanAmount + totalExtraCost;
  const extraCostPercent = productPrice > 0 ? (totalExtraCost / productPrice) * 100 : 0;

  const firstMonthPayment = schedule[0]?.totalPayment ?? 0;
  const lastMonthPayment = schedule[schedule.length - 1]?.totalPayment ?? 0;

  const effectiveAprAnnual =
    loanAmount > upfrontFees
      ? estimateAnnualApr(
          loanAmount - upfrontFees,
          schedule.map((r) => r.totalPayment),
        )
      : 0;

  // Tính nhanh so sánh tổng lãi giữa Lãi phẳng và Dư nợ giảm dần (PMT)
  const compareFlatInterest =
    input.method === 'flat'
      ? totalInterest
      : buildSchedule(loanAmount, months, monthlyRate, 'flat', 0).reduce((s, r) => s + r.interest, 0);

  const compareAnnuityInterest =
    input.method === 'annuity'
      ? totalInterest
      : buildSchedule(loanAmount, months, monthlyRate, 'annuity', 0).reduce((s, r) => s + r.interest, 0);

  return {
    productPrice,
    downPayment,
    loanAmount,
    months,
    monthlyRatePercent,
    annualRatePercent,
    conversionFee,
    insuranceFee,
    upfrontFees,
    totalCollectionFee,
    totalFees,
    totalInterest,
    totalExtraCost,
    extraCostPercent,
    grandTotal,
    firstMonthPayment,
    lastMonthPayment,
    effectiveAprAnnual,
    compareFlatInterest,
    compareAnnuityInterest,
    schedule,
  };
}

/** Xuất lịch trả nợ ra chuỗi CSV có UTF-8 BOM để mở trực tiếp trên Excel không lỗi font */
export function buildScheduleCsv(result: InstallmentResult): string {
  const header = [
    'Kỳ (Tháng)',
    'Dư nợ đầu kỳ (VNĐ)',
    'Tiền gốc (VNĐ)',
    'Tiền lãi (VNĐ)',
    'Phí khác (VNĐ)',
    'Tổng phải đóng (VNĐ)',
    'Dư nợ cuối kỳ (VNĐ)',
  ];
  const lines = [
    header.join(','),
    ...result.schedule.map((r) =>
      [r.month, r.openingBalance, r.principal, r.interest, r.otherFee, r.totalPayment, r.endingBalance].join(','),
    ),
  ];
  return `\uFEFF${lines.join('\r\n')}`;
}
