export type TariffId = 'new5' | 'old6';
export type Mode = 'moneyToKwh' | 'kwhToMoney';
export type VatPreset = '8' | '10' | 'custom';

export interface Tier {
  /** Cận dưới (kWh) theo biểu giá gốc cho 1 hộ */
  from: number;
  /** Cận trên (kWh); null = không giới hạn */
  to: number | null;
  /** Đơn giá chưa VAT (đ/kWh) */
  price: number;
}

export interface Tariff {
  id: TariffId;
  name: string;
  shortName: string;
  decision: string;
  effective: string;
  tiers: Tier[];
}

export interface TierBreakdown {
  index: number;
  from: number;
  to: number | null;
  capacity: number | null;
  price: number;
  kwh: number;
  amount: number;
}

export interface CalcResult {
  kwh: number;
  preTax: number;
  vat: number;
  total: number;
  avgPrice: number;
  /** Bậc cao nhất có sử dụng (1-based), 0 nếu không dùng */
  currentTier: number;
  tiers: TierBreakdown[];
}

/** Trạng thái form – cũng là dữ liệu lưu trong lịch sử */
export interface FormState {
  mode: Mode;
  amountDigits: string;
  kwhDigits: string;
  vatIncluded: boolean;
  vatPreset: VatPreset;
  customVat: string;
  households: number;
  tariffId: TariffId;
}
