export interface CurrencyInfo {
  code: string;
  nameVi: string;
  flag: string;
  symbol: string;
  /** Hiển thị trong nhóm tiền tệ phổ biến đầu danh sách */
  featured?: boolean;
  /** Số chữ số thập phân thông dụng khi hiển thị kết quả */
  decimals: number;
}

export const CURRENCIES: CurrencyInfo[] = [
  // 11 đồng tiền phổ biến nhất đưa lên đầu
  { code: 'VND', nameVi: 'Đồng Việt Nam', flag: '🇻🇳', symbol: '₫', featured: true, decimals: 0 },
  { code: 'USD', nameVi: 'Đô la Mỹ', flag: '🇺🇸', symbol: '$', featured: true, decimals: 2 },
  { code: 'EUR', nameVi: 'Euro', flag: '🇪🇺', symbol: '€', featured: true, decimals: 2 },
  { code: 'JPY', nameVi: 'Yên Nhật', flag: '🇯🇵', symbol: '¥', featured: true, decimals: 0 },
  { code: 'KRW', nameVi: 'Won Hàn Quốc', flag: '🇰🇷', symbol: '₩', featured: true, decimals: 0 },
  { code: 'GBP', nameVi: 'Bảng Anh', flag: '🇬🇧', symbol: '£', featured: true, decimals: 2 },
  { code: 'CNY', nameVi: 'Nhân dân tệ Trung Quốc', flag: '🇨🇳', symbol: '¥', featured: true, decimals: 2 },
  { code: 'AUD', nameVi: 'Đô la Úc', flag: '🇦🇺', symbol: 'A$', featured: true, decimals: 2 },
  { code: 'SGD', nameVi: 'Đô la Singapore', flag: '🇸🇬', symbol: 'S$', featured: true, decimals: 2 },
  { code: 'THB', nameVi: 'Baht Thái Lan', flag: '🇹🇭', symbol: '฿', featured: true, decimals: 2 },
  { code: 'TWD', nameVi: 'Đô la Đài Loan', flag: '🇹🇼', symbol: 'NT$', featured: true, decimals: 2 },

  // Các đồng tiền quốc tế khác
  { code: 'CAD', nameVi: 'Đô la Canada', flag: '🇨🇦', symbol: 'C$', decimals: 2 },
  { code: 'CHF', nameVi: 'Franc Thụy Sĩ', flag: '🇨🇭', symbol: 'CHF', decimals: 2 },
  { code: 'HKD', nameVi: 'Đô la Hồng Kông', flag: '🇭🇰', symbol: 'HK$', decimals: 2 },
  { code: 'MYR', nameVi: 'Ringgit Malaysia', flag: '🇲🇾', symbol: 'RM', decimals: 2 },
  { code: 'IDR', nameVi: 'Rupiah Indonesia', flag: '🇮🇩', symbol: 'Rp', decimals: 0 },
  { code: 'PHP', nameVi: 'Peso Philippines', flag: '🇵🇭', symbol: '₱', decimals: 2 },
  { code: 'INR', nameVi: 'Rupee Ấn Độ', flag: '🇮🇳', symbol: '₹', decimals: 2 },
  { code: 'NZD', nameVi: 'Đô la New Zealand', flag: '🇳🇿', symbol: 'NZ$', decimals: 2 },
  { code: 'RUB', nameVi: 'Rúp Nga', flag: '🇷🇺', symbol: '₽', decimals: 2 },
  { code: 'AED', nameVi: 'Dirham UAE', flag: '🇦🇪', symbol: 'AED', decimals: 2 },
  { code: 'SEK', nameVi: 'Krona Thụy Điển', flag: '🇸🇪', symbol: 'kr', decimals: 2 },
  { code: 'NOK', nameVi: 'Krone Na Uy', flag: '🇳🇴', symbol: 'kr', decimals: 2 },
  { code: 'LAK', nameVi: 'Kip Lào', flag: '🇱🇦', symbol: '₭', decimals: 0 },
  { code: 'KHR', nameVi: 'Riel Campuchia', flag: '🇰🇭', symbol: '៛', decimals: 0 },
];

export const COMPARE_CODES = ['VND', 'USD', 'EUR', 'JPY', 'KRW', 'CNY'] as const;

export const CURRENCY_MAP = new Map(CURRENCIES.map((c) => [c.code, c]));

/** Tỷ giá dự phòng (gốc 1 USD) dùng khi offline hoặc API tạm gián đoạn */
export const FALLBACK_USD_RATES: Record<string, number> = {
  USD: 1,
  VND: 25_450,
  EUR: 0.92,
  JPY: 153.5,
  KRW: 1_395,
  GBP: 0.79,
  CNY: 7.24,
  AUD: 1.54,
  SGD: 1.34,
  THB: 34.6,
  TWD: 32.4,
  CAD: 1.4,
  CHF: 0.88,
  HKD: 7.78,
  MYR: 4.46,
  IDR: 15_850,
  PHP: 58.6,
  INR: 84.4,
  NZD: 1.69,
  RUB: 98.5,
  AED: 3.67,
  SEK: 10.9,
  NOK: 11.05,
  LAK: 21_900,
  KHR: 4_060,
};

export function convertCurrency(
  amount: number,
  fromCode: string,
  toCode: string,
  rates: Record<string, number>,
): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  if (fromCode === toCode) return amount;
  const fromRate = rates[fromCode];
  const toRate = rates[toCode];
  if (!fromRate || !toRate) return 0;
  return (amount / fromRate) * toRate;
}

export function formatCurrencyValue(amount: number, code: string): string {
  const info = CURRENCY_MAP.get(code);
  const maxFrac = info ? info.decimals : 2;
  // Với số rất nhỏ (< 1) của tiền có 2 thập phân, mở rộng tối đa 4 chữ số để không bị làm tròn thành 0
  const digits = maxFrac > 0 && amount > 0 && amount < 0.1 ? 4 : maxFrac;
  return new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits,
  }).format(amount);
}
