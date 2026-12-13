export type UnitGroupId = 'volume' | 'weight' | 'count' | 'duration';

export interface UnitOption {
  id: string;
  label: string;
  /** Hệ số quy đổi về đơn vị cơ sở của nhóm (ml, g, 1 đơn vị, 1 tháng) */
  toBase: number;
}

export interface DisplayUnitOption {
  id: string;
  label: string;
  /** Nhân với giá / 1 đơn vị cơ sở để ra giá hiển thị (VD: 100 cho /100ml) */
  scale: number;
}

export interface UnitGroupMeta {
  id: UnitGroupId;
  label: string;
  shortLabel: string;
  units: UnitOption[];
  defaultUnitId: string;
  displayUnits: DisplayUnitOption[];
  defaultDisplayId: string;
}

export const UNIT_GROUPS: Record<UnitGroupId, UnitGroupMeta> = {
  volume: {
    id: 'volume',
    label: 'Thể tích (ml ⇄ lít)',
    shortLabel: 'Thể tích',
    units: [
      { id: 'ml', label: 'ml', toBase: 1 },
      { id: 'l', label: 'lít', toBase: 1000 },
    ],
    defaultUnitId: 'ml',
    displayUnits: [
      { id: '100ml', label: '/ 100ml', scale: 100 },
      { id: '1l', label: '/ 1 lít', scale: 1000 },
      { id: '1ml', label: '/ 1ml', scale: 1 },
    ],
    defaultDisplayId: '100ml',
  },
  weight: {
    id: 'weight',
    label: 'Khối lượng (g ⇄ kg)',
    shortLabel: 'Khối lượng',
    units: [
      { id: 'g', label: 'g', toBase: 1 },
      { id: 'lang', label: 'lạng', toBase: 100 },
      { id: 'kg', label: 'kg', toBase: 1000 },
    ],
    defaultUnitId: 'g',
    displayUnits: [
      { id: '100g', label: '/ 100g', scale: 100 },
      { id: '1kg', label: '/ 1 kg', scale: 1000 },
    ],
    defaultDisplayId: '100g',
  },
  count: {
    id: 'count',
    label: 'Số lượng (cái / gói / hộp)',
    shortLabel: 'Số lượng',
    units: [
      { id: 'cai', label: 'cái', toBase: 1 },
      { id: 'goi', label: 'gói', toBase: 1 },
      { id: 'vien', label: 'viên', toBase: 1 },
      { id: 'to', label: 'tờ', toBase: 1 },
      { id: 'cuon', label: 'cuộn', toBase: 1 },
      { id: 'hop', label: 'hộp', toBase: 1 },
    ],
    defaultUnitId: 'goi',
    displayUnits: [{ id: '1unit', label: '/ 1 đơn vị', scale: 1 }],
    defaultDisplayId: '1unit',
  },
  duration: {
    id: 'duration',
    label: 'Thời gian / Gói dịch vụ',
    shortLabel: 'Gói dịch vụ',
    units: [
      { id: 'day', label: 'ngày', toBase: 1 / 30 },
      { id: 'month', label: 'tháng', toBase: 1 },
      { id: 'year', label: 'năm', toBase: 12 },
    ],
    defaultUnitId: 'month',
    displayUnits: [
      { id: '1month', label: '/ 1 tháng', scale: 1 },
      { id: '1day', label: '/ 1 ngày', scale: 1 / 30 },
    ],
    defaultDisplayId: '1month',
  },
};

export interface CompareItemInput {
  id: string;
  name: string;
  priceText: string;
  qtyText: string;
  unitId: string;
  packCountText: string;
}

export interface RankedCompareItem {
  id: string;
  label: string;
  specText: string;
  price: number;
  totalBaseQty: number;
  unitPricePerBase: number;
  normalizedPrice: number;
  diffPercent: number;
  barPercent: number;
  isBest: boolean;
  isWorst: boolean;
}

export interface CompareSummary {
  ranked: RankedCompareItem[];
  best: RankedCompareItem;
  worst: RankedCompareItem;
  cheaperPercent: number;
  /** Số tiền tiết kiệm được khi mua cùng định lượng tham chiếu (mức lớn nhất trong bảng) */
  savingAmount: number;
  refBaseQty: number;
}

/**
 * Đọc giá nhập tắt thông minh kiểu Việt Nam:
 * "68k" -> 68000, "118,4k" -> 118400, "1,2tr" -> 1200000, "86.400đ" -> 86400
 */
export function parseShorthandPrice(raw: string): number {
  const s = raw
    .trim()
    .toLowerCase()
    .replace(/[đ₫\s]/g, '');
  if (!s || s.startsWith('-')) return 0;

  // Hỗ trợ hậu tố tr / triệu / m
  const trMatch = s.match(/^(\d+(?:[.,]\d+)?)(?:tr|trieu|triệu|m)$/);
  if (trMatch) {
    return Math.round(Number(trMatch[1].replace(',', '.')) * 1_000_000);
  }

  // Hỗ trợ hậu tố k / nghìn / ngàn
  const kMatch = s.match(/^(\d+(?:[.,]\d+)?)(?:k|nghin|ngàn|nghìn)$/);
  if (kMatch) {
    return Math.round(Number(kMatch[1].replace(',', '.')) * 1_000);
  }

  // Số thuần (có thể chứa dấu chấm/phẩy phân cách hàng nghìn VD: 86.400 hoặc 1.500.000)
  const digits = s.replace(/[^\d]/g, '');
  if (!digits) return 0;
  const n = Number(digits);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

export function parsePositiveDecimal(raw: string): number {
  const cleaned = raw.trim().replace(',', '.').replace(/[^\d.]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function rankCompareItems(
  items: CompareItemInput[],
  groupId: UnitGroupId,
  displayUnitId: string,
): CompareSummary | null {
  const group = UNIT_GROUPS[groupId];
  const display =
    group.displayUnits.find((d) => d.id === displayUnitId) ?? group.displayUnits[0];

  const valid: Array<{
    id: string;
    label: string;
    specText: string;
    price: number;
    totalBaseQty: number;
    unitPricePerBase: number;
    normalizedPrice: number;
  }> = [];

  items.forEach((item, idx) => {
    const price = parseShorthandPrice(item.priceText);
    const qty = parsePositiveDecimal(item.qtyText);
    const pack = Math.max(1, Math.floor(parsePositiveDecimal(item.packCountText) || 1));
    const unit = group.units.find((u) => u.id === item.unitId) ?? group.units[0];

    if (price <= 0 || qty <= 0) return;

    const totalBaseQty = qty * unit.toBase * pack;
    if (totalBaseQty <= 0) return;

    const unitPricePerBase = price / totalBaseQty;
    const normalizedPrice = unitPricePerBase * display.scale;
    const qtyStr = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(qty);
    const specText = pack > 1 ? `${pack} × ${qtyStr} ${unit.label}` : `${qtyStr} ${unit.label}`;
    const label = item.name.trim() || `Lựa chọn ${idx + 1} (${specText})`;

    valid.push({
      id: item.id,
      label,
      specText,
      price,
      totalBaseQty,
      unitPricePerBase,
      normalizedPrice,
    });
  });

  if (valid.length === 0) return null;

  valid.sort((a, b) => a.unitPricePerBase - b.unitPricePerBase);
  const minPrice = valid[0].unitPricePerBase;
  const maxPrice = valid[valid.length - 1].unitPricePerBase;
  const allEqual = Math.abs(maxPrice - minPrice) <= 1e-9;

  const ranked: RankedCompareItem[] = valid.map((v) => {
    const isBest = Math.abs(v.unitPricePerBase - minPrice) <= 1e-9;
    const isWorst = !allEqual && Math.abs(v.unitPricePerBase - maxPrice) <= 1e-9;
    const diffPercent = minPrice > 0 ? ((v.unitPricePerBase - minPrice) / minPrice) * 100 : 0;
    const barPercent = maxPrice > 0 ? (v.unitPricePerBase / maxPrice) * 100 : 100;
    return { ...v, diffPercent, barPercent, isBest, isWorst };
  });

  const best = ranked[0];
  const worst = ranked[ranked.length - 1];
  const cheaperPercent = maxPrice > 0 ? ((maxPrice - minPrice) / maxPrice) * 100 : 0;
  const refBaseQty = Math.max(...ranked.map((r) => r.totalBaseQty));
  const savingAmount = Math.round((worst.unitPricePerBase - best.unitPricePerBase) * refBaseQty);

  return { ranked, best, worst, cheaperPercent, savingAmount, refBaseQty };
}

/**
 * Tách nhiều dòng dán nhanh (VD: "150ml = 68k", "4x180ml = 32k", "1,2 lít = 150k") thành danh sách thẻ so sánh.
 */
export function parseQuickText(
  text: string,
  fallbackGroup: UnitGroupId,
): { group: UnitGroupId; items: CompareItemInput[] } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let detectedGroup: UnitGroupId = fallbackGroup;
  const parsed: CompareItemInput[] = [];

  lines.forEach((line, idx) => {
    // Tách vế trái (định lượng / tên) và vế phải (giá) bằng dấu =, :, hoặc -
    const sep = line.match(/^(.*?)\s*(?:=|:|\s-\s)\s*(.+)$/);
    if (!sep) return;
    const left = sep[1].trim();
    const right = sep[2].trim();
    const price = parseShorthandPrice(right);
    if (price <= 0) return;

    // Bắt dạng combo "4x180ml" hoặc đơn lẻ "600ml", "1,2 lít", "6 tháng"
    const m = left.match(/(?:(\d+)\s*[x×*]\s*)?(\d+(?:[.,]\d+)?)\s*(ml|lít|lit|l|kg|lạng|lang|g|gam|ngày|ngay|tháng|thang|năm|nam|cái|cai|gói|goi|viên|vien|tờ|to|cuộn|cuon|hộp|hop)?\b/i);
    if (!m) return;

    const pack = m[1] || '1';
    const qty = m[2];
    const uRaw = (m[3] || '').toLowerCase();

    let unitId = UNIT_GROUPS[detectedGroup].defaultUnitId;
    if (uRaw === 'ml') {
      detectedGroup = 'volume';
      unitId = 'ml';
    } else if (uRaw === 'l' || uRaw === 'lít' || uRaw === 'lit') {
      detectedGroup = 'volume';
      unitId = 'l';
    } else if (uRaw === 'g' || uRaw === 'gam') {
      detectedGroup = 'weight';
      unitId = 'g';
    } else if (uRaw === 'kg') {
      detectedGroup = 'weight';
      unitId = 'kg';
    } else if (uRaw === 'lạng' || uRaw === 'lang') {
      detectedGroup = 'weight';
      unitId = 'lang';
    } else if (uRaw === 'ngày' || uRaw === 'ngay') {
      detectedGroup = 'duration';
      unitId = 'day';
    } else if (uRaw === 'tháng' || uRaw === 'thang') {
      detectedGroup = 'duration';
      unitId = 'month';
    } else if (uRaw === 'năm' || uRaw === 'nam') {
      detectedGroup = 'duration';
      unitId = 'year';
    } else if (uRaw) {
      detectedGroup = 'count';
      const found = UNIT_GROUPS.count.units.find(
        (u) => u.id === uRaw || u.label.toLowerCase() === uRaw,
      );
      unitId = found ? found.id : 'cai';
    }

    parsed.push({
      id: `qp-${Date.now()}-${idx}`,
      name: '',
      priceText: right,
      qtyText: qty,
      unitId,
      packCountText: pack,
    });
  });

  return { group: detectedGroup, items: parsed };
}
