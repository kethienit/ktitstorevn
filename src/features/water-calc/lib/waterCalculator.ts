export type WaterRegion = 'hcm' | 'hanoi' | 'custom';
export type WaterMode = 'm3ToMoney' | 'moneyToM3';
export type HouseholdPolicy = 'normal' | 'poor';

export interface WaterTierDef {
  /** Dung lượng bậc (m³); null = không giới hạn */
  capacity: number | null;
  /** Đơn giá nước sạch chưa gồm thuế & phí (đ/m³) */
  price: number;
}

export interface WaterTaxConfig {
  enabled: boolean;
  waterVatPercent: number;
  /** Phí thoát nước (TP.HCM 30%) hoặc Phí BVMT (Hà Nội 10%) */
  envFeePercent: number;
  /** VAT trên dịch vụ thoát nước (TP.HCM 8% hoặc 10%, Hà Nội 0%) */
  envVatPercent: number;
}

export interface WaterCalcInput {
  region: WaterRegion;
  mode: WaterMode;
  /** Số m³ (khi mode === 'm3ToMoney') hoặc số tiền VNĐ (khi mode === 'moneyToM3') */
  value: number;
  /** Chỉ dùng ở mode moneyToM3: số tiền nhập vào đã bao gồm thuế & phí hay chưa */
  taxIncluded: boolean;
  /** TP.HCM: số nhân khẩu (0..20); Hà Nội: số hộ dùng chung (1..50) */
  quotaUnits: number;
  policy: HouseholdPolicy;
  tax: WaterTaxConfig;
  /** Dành cho chế độ Tỉnh khác / Phòng trọ */
  customType: 'fixed' | 'tiered';
  fixedPrice: number;
  customTiers: WaterTierDef[];
}

export interface WaterTierRow {
  index: number;
  from: number;
  to: number | null;
  capacity: number | null;
  usedM3: number;
  unitPrice: number;
  baseAmount: number;
  sharePercent: number;
}

export interface WaterCalcResult {
  totalM3: number;
  baseWaterCost: number;
  waterVat: number;
  envFee: number;
  envVat: number;
  totalVat: number;
  totalPayment: number;
  avgPricePerM3: number;
  effectiveMultiplier: number;
  currentTier: number;
  totalTiers: number;
  isAtHighestTier: boolean;
  noQuotaWarning: boolean;
  tiers: WaterTierRow[];
}

const EPS = 1e-9;

export const DEFAULT_TAX_BY_REGION: Record<WaterRegion, WaterTaxConfig> = {
  hcm: { enabled: true, waterVatPercent: 5, envFeePercent: 30, envVatPercent: 8 },
  hanoi: { enabled: true, waterVatPercent: 5, envFeePercent: 10, envVatPercent: 0 },
  custom: { enabled: false, waterVatPercent: 5, envFeePercent: 10, envVatPercent: 0 },
};

export const DEFAULT_CUSTOM_TIERS: WaterTierDef[] = [
  { capacity: 10, price: 7_500 },
  { capacity: 10, price: 9_000 },
  { capacity: 10, price: 11_500 },
  { capacity: null, price: 14_000 },
];

export function getWaterTiers(input: Pick<WaterCalcInput, 'region' | 'quotaUnits' | 'policy' | 'customType' | 'fixedPrice' | 'customTiers'>): {
  tiers: WaterTierDef[];
  noQuotaWarning: boolean;
} {
  if (input.region === 'hcm') {
    const people = Math.max(0, Math.floor(input.quotaUnits));
    if (people === 0) {
      return { tiers: [{ capacity: null, price: 14_400 }], noQuotaWarning: true };
    }
    const tier1Price = input.policy === 'poor' ? 6_300 : 6_700;
    return {
      noQuotaWarning: false,
      tiers: [
        { capacity: 4 * people, price: tier1Price },
        { capacity: 2 * people, price: 12_900 },
        { capacity: null, price: 14_400 },
      ],
    };
  }

  if (input.region === 'hanoi') {
    const hh = Math.max(1, Math.floor(input.quotaUnits));
    const tier1Price = input.policy === 'poor' ? 5_973 : 8_500;
    return {
      noQuotaWarning: false,
      tiers: [
        { capacity: 10 * hh, price: tier1Price },
        { capacity: 10 * hh, price: 9_900 },
        { capacity: 10 * hh, price: 16_000 },
        { capacity: null, price: 27_000 },
      ],
    };
  }

  // Tỉnh thành khác / Phòng trọ
  if (input.customType === 'fixed') {
    return {
      noQuotaWarning: false,
      tiers: [{ capacity: null, price: Math.max(1, Math.round(input.fixedPrice || 0)) }],
    };
  }

  const sanitized = input.customTiers.map((t, i) => ({
    capacity: i === input.customTiers.length - 1 ? null : Math.max(1, Math.round(t.capacity ?? 10)),
    price: Math.max(1, Math.round(t.price || 1)),
  }));
  return { noQuotaWarning: false, tiers: sanitized };
}

export function getTaxMultiplier(tax: WaterTaxConfig): number {
  if (!tax.enabled) return 1;
  const wv = Math.max(0, tax.waterVatPercent) / 100;
  const ef = Math.max(0, tax.envFeePercent) / 100;
  const ev = Math.max(0, tax.envVatPercent) / 100;
  return 1 + wv + ef * (1 + ev);
}

export function calculateWater(input: WaterCalcInput): WaterCalcResult | null {
  if (!Number.isFinite(input.value) || input.value <= 0) return null;

  const { tiers: defs, noQuotaWarning } = getWaterTiers(input);
  const multiplier = getTaxMultiplier(input.tax);

  let remainingM3 = 0;
  let remainingBaseMoney = 0;

  if (input.mode === 'm3ToMoney') {
    remainingM3 = input.value;
  } else {
    remainingBaseMoney = input.taxIncluded ? input.value / multiplier : input.value;
  }

  let prevUpper = 0;
  const rawRows: Omit<WaterTierRow, 'sharePercent'>[] = defs.map((d, i) => {
    const from = i === 0 ? 0 : prevUpper + 1;
    const to = d.capacity === null ? null : prevUpper + d.capacity;
    if (to !== null) prevUpper = to;

    let usedM3 = 0;
    let baseAmount = 0;

    if (input.mode === 'm3ToMoney') {
      usedM3 = d.capacity === null ? remainingM3 : Math.min(remainingM3, d.capacity);
      remainingM3 = Math.max(0, remainingM3 - usedM3);
      baseAmount = usedM3 * d.price;
    } else if (remainingBaseMoney > EPS) {
      const fullCost = d.capacity === null ? Infinity : d.capacity * d.price;
      if (remainingBaseMoney >= fullCost) {
        usedM3 = d.capacity as number;
        baseAmount = fullCost;
        remainingBaseMoney -= fullCost;
      } else {
        baseAmount = remainingBaseMoney;
        usedM3 = baseAmount / d.price;
        remainingBaseMoney = 0;
      }
    }

    return {
      index: i + 1,
      from,
      to,
      capacity: d.capacity,
      usedM3,
      unitPrice: d.price,
      baseAmount,
    };
  });

  const totalM3 = rawRows.reduce((s, r) => s + r.usedM3, 0);
  const baseWaterCost = rawRows.reduce((s, r) => s + r.baseAmount, 0);

  const waterVat = input.tax.enabled ? (baseWaterCost * Math.max(0, input.tax.waterVatPercent)) / 100 : 0;
  const envFee = input.tax.enabled ? (baseWaterCost * Math.max(0, input.tax.envFeePercent)) / 100 : 0;
  const envVat = input.tax.enabled ? (envFee * Math.max(0, input.tax.envVatPercent)) / 100 : 0;
  const totalVat = waterVat + envVat;
  const totalPayment = baseWaterCost + totalVat + envFee;

  let currentTier = 0;
  const tiers: WaterTierRow[] = rawRows.map((r) => {
    if (r.usedM3 > EPS) currentTier = r.index;
    return {
      ...r,
      sharePercent: baseWaterCost > EPS ? (r.baseAmount / baseWaterCost) * 100 : 0,
    };
  });

  return {
    totalM3,
    baseWaterCost,
    waterVat,
    envFee,
    envVat,
    totalVat,
    totalPayment,
    avgPricePerM3: totalM3 > EPS ? totalPayment / totalM3 : 0,
    effectiveMultiplier: multiplier,
    currentTier,
    totalTiers: tiers.length,
    isAtHighestTier: tiers.length > 1 && currentTier === tiers.length,
    noQuotaWarning,
    tiers,
  };
}
