import type { CalcResult, Mode, Tariff, TierBreakdown } from '../types';

const EPS = 1e-9;

export type TierBound = Omit<TierBreakdown, 'kwh' | 'amount'>;

/** Tính khoảng kWh của từng bậc, định mức nhân theo số hộ dùng chung */
export function getTierBounds(tariff: Tariff, households = 1): TierBound[] {
  const n = Math.max(1, Math.floor(households));
  let prevUpper = 0;
  return tariff.tiers.map((t, i) => {
    const upper = t.to === null ? null : t.to * n;
    const bound: TierBound = {
      index: i + 1,
      from: i === 0 ? 0 : prevUpper + 1,
      to: upper,
      capacity: upper === null ? null : upper - prevUpper,
      price: t.price,
    };
    if (upper !== null) prevUpper = upper;
    return bound;
  });
}

function summarize(tiers: TierBreakdown[], vatRatePercent: number): CalcResult {
  const kwh = tiers.reduce((s, t) => s + t.kwh, 0);
  const preTax = tiers.reduce((s, t) => s + t.amount, 0);
  const vat = (preTax * vatRatePercent) / 100;
  let currentTier = 0;
  tiers.forEach((t) => {
    if (t.kwh > EPS) currentTier = t.index;
  });
  return {
    kwh,
    preTax,
    vat,
    total: preTax + vat,
    avgPrice: kwh > EPS ? preTax / kwh : 0,
    currentTier,
    tiers,
  };
}

/** Tính thuận: kWh -> tiền */
export function calcCostFromKwh(kwh: number, tariff: Tariff, households: number, vatRatePercent: number): CalcResult {
  let remaining = Math.max(0, kwh);
  const tiers = getTierBounds(tariff, households).map((b) => {
    const used = b.capacity === null ? remaining : Math.min(remaining, b.capacity);
    remaining -= used;
    return { ...b, kwh: used, amount: used * b.price };
  });
  return summarize(tiers, vatRatePercent);
}

/**
 * Tính ngược: tiền trước thuế -> kWh.
 * Hàm chi phí tuyến tính từng đoạn & đơn điệu tăng nên nghịch đảo chính xác:
 * lấp đầy lần lượt từng bậc cho tới khi hết tiền.
 */
export function calcKwhFromCost(preTax: number, tariff: Tariff, households: number, vatRatePercent: number): CalcResult {
  let remaining = Math.max(0, preTax);
  const tiers = getTierBounds(tariff, households).map((b) => {
    if (remaining <= EPS) return { ...b, kwh: 0, amount: 0 };
    const fullCost = b.capacity === null ? Infinity : b.capacity * b.price;
    if (remaining >= fullCost) {
      remaining -= fullCost;
      return { ...b, kwh: b.capacity as number, amount: fullCost };
    }
    const amount = remaining;
    remaining = 0;
    return { ...b, kwh: amount / b.price, amount };
  });
  return summarize(tiers, vatRatePercent);
}

export interface CalcInput {
  mode: Mode;
  value: number;
  vatIncluded: boolean;
  vatRatePercent: number;
  households: number;
  tariff: Tariff;
}

export function calculate(input: CalcInput): CalcResult | null {
  const { mode, value, vatIncluded, vatRatePercent, households, tariff } = input;
  if (!Number.isFinite(value) || value <= 0) return null;
  if (mode === 'kwhToMoney') return calcCostFromKwh(value, tariff, households, vatRatePercent);
  const preTax = vatIncluded ? value / (1 + vatRatePercent / 100) : value;
  return calcKwhFromCost(preTax, tariff, households, vatRatePercent);
}
