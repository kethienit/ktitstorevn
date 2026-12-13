export interface AmountSuggestionChip {
  label: string;
  value: number;
}

export const MIN_SUGGESTED_AMOUNT = 10_000;
export const MAX_SUGGESTED_AMOUNT = 500_000_000;
export const MAX_DYNAMIC_SUGGESTIONS = 5;

const DEFAULT_AMOUNTS = [50_000, 100_000, 200_000, 500_000, 1_000_000] as const;
const POWERS_OF_TEN = [10, 100, 1_000, 10_000, 100_000, 1_000_000, 10_000_000, 100_000_000] as const;

/**
 * Định dạng nhãn chip số tiền ngắn gọn kiểu tiếng Việt:
 * - <= 0 -> "0k"
 * - < 1.000.000 -> chia 1.000 + "k" (VD: 30.000 -> "30k", 12.500 -> "12,5k")
 * - 1.000.000 -> "1 triệu"
 * - > 1.000.000 -> chia 1.000.000 + "tr" (VD: 3.500.000 -> "3,5tr", 30.000.000 -> "30tr")
 */
export function formatAmountChip(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0k';

  if (value < 1_000_000) {
    const k = Number((value / 1_000).toFixed(3));
    return `${String(k).replace('.', ',')}k`;
  }

  if (value === 1_000_000) {
    return '1 triệu';
  }

  const m = Number((value / 1_000_000).toFixed(3));
  return `${String(m).replace('.', ',')}tr`;
}

/**
 * Sinh danh sách chip đề xuất số tiền thông minh cho VietQR.
 * Luôn giữ nút `0k` (value = 0) ở đầu để reset nhanh về QR tĩnh.
 */
export function getAmountSuggestions(
  rawAmount: string | number,
  maxDynamic = MAX_DYNAMIC_SUGGESTIONS,
): AmountSuggestionChip[] {
  const digits =
    typeof rawAmount === 'number'
      ? Number.isFinite(rawAmount) && rawAmount > 0
        ? String(Math.floor(rawAmount))
        : ''
      : rawAmount.replace(/\D/g, '');

  const n = digits ? Number(digits) : 0;
  const zeroChip: AmountSuggestionChip = { label: '0k', value: 0 };

  if (!Number.isFinite(n) || n <= 0) {
    return [
      zeroChip,
      ...DEFAULT_AMOUNTS.map((v) => ({ label: formatAmountChip(v), value: v })),
    ];
  }

  const dynamicValues: number[] = [];
  for (const mult of POWERS_OF_TEN) {
    const candidate = n * mult;
    if (candidate > MAX_SUGGESTED_AMOUNT) break;
    if (candidate >= MIN_SUGGESTED_AMOUNT && candidate !== n && candidate % 1_000 === 0) {
      dynamicValues.push(candidate);
      if (dynamicValues.length >= maxDynamic) break;
    }
  }

  const chosen =
    dynamicValues.length > 0
      ? dynamicValues
      : DEFAULT_AMOUNTS.filter((v) => v !== n);

  return [
    zeroChip,
    ...chosen.map((v) => ({ label: formatAmountChip(v), value: v })),
  ];
}
