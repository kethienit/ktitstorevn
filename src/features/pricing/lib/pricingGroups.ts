import { PRODUCT_CATEGORIES, type DigitalProduct, type ProductCategoryId } from '../../../data/products';
import { removeVietnameseTones } from '../../vietqr/lib/vietqrPayload';

/**
 * Chuẩn hóa tên sản phẩm thành URL slug dùng chung giữa Bảng giá & hộp tìm kiếm Ctrl K.
 */
export function toProductSlug(name: string): string {
  return removeVietnameseTones(name)
    .toLowerCase()
    .replace(/[$€£¥]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export type BrandKind =
  | 'youtube'
  | 'netflix'
  | 'spotify'
  | 'chatgpt'
  | 'claude'
  | 'gemini'
  | 'googleone'
  | 'canva'
  | 'capcut'
  | 'icloud'
  | 'office'
  | 'duolingo'
  | 'elsa'
  | 'nordvpn'
  | 'hma'
  | 'vpn'
  | 'adobe'
  | 'cursor'
  | 'grok'
  | 'locket'
  | 'generic';

export interface BrandVisual {
  kind: BrandKind;
  shortText: string;
  accent: string;
  bgGradient: string;
}

export interface ServiceCardGroup {
  id: string;
  name: string;
  type: string;
  category: ProductCategoryId;
  brand: BrandVisual;
  variants: DigitalProduct[];
}

export function detectBrandVisual(name: string, category: ProductCategoryId): BrandVisual {
  const s = name.toLowerCase();

  if (/youtube/.test(s)) {
    return { kind: 'youtube', shortText: 'YT', accent: '#EF4444', bgGradient: 'from-red-500 to-rose-600' };
  }
  if (/netflix/.test(s)) {
    return { kind: 'netflix', shortText: 'N', accent: '#E50914', bgGradient: 'from-red-600 to-red-800' };
  }
  if (/spotify/.test(s)) {
    return { kind: 'spotify', shortText: 'SP', accent: '#1DB954', bgGradient: 'from-emerald-500 to-green-600' };
  }
  if (/chat\s*gpt|openai/.test(s)) {
    return { kind: 'chatgpt', shortText: 'AI', accent: '#10A37F', bgGradient: 'from-teal-500 to-emerald-600' };
  }
  if (/claude/.test(s)) {
    return { kind: 'claude', shortText: 'CL', accent: '#D97757', bgGradient: 'from-orange-500 to-amber-600' };
  }
  if (/google\s*one/.test(s)) {
    return { kind: 'googleone', shortText: 'G1', accent: '#2563EB', bgGradient: 'from-blue-500 via-indigo-500 to-emerald-500' };
  }
  if (/gemini/.test(s)) {
    return { kind: 'gemini', shortText: 'GM', accent: '#3B82F6', bgGradient: 'from-blue-500 to-violet-600' };
  }
  if (/canva/.test(s)) {
    return { kind: 'canva', shortText: 'Cv', accent: '#00C4CC', bgGradient: 'from-cyan-400 via-sky-500 to-violet-500' };
  }
  if (/cap\s*cut/.test(s)) {
    return { kind: 'capcut', shortText: 'CC', accent: '#38BDF8', bgGradient: 'from-slate-800 to-slate-950' };
  }
  if (/icloud/.test(s)) {
    return { kind: 'icloud', shortText: 'iC', accent: '#0EA5E9', bgGradient: 'from-sky-400 to-blue-600' };
  }
  if (/office|microsoft\s*365|one\s*drive|windows/.test(s)) {
    return { kind: 'office', shortText: 'M3', accent: '#EA580C', bgGradient: 'from-orange-500 to-red-500' };
  }
  if (/duolingo/.test(s)) {
    return { kind: 'duolingo', shortText: 'DL', accent: '#58CC02', bgGradient: 'from-lime-500 to-green-600' };
  }
  if (/elsa/.test(s)) {
    return { kind: 'elsa', shortText: 'EL', accent: '#06B6D4', bgGradient: 'from-cyan-500 to-blue-600' };
  }
  if (/nord/.test(s)) {
    return { kind: 'nordvpn', shortText: 'NV', accent: '#4687FF', bgGradient: 'from-blue-500 to-indigo-600' };
  }
  if (/\bhma\b|hidemyass/.test(s)) {
    return { kind: 'hma', shortText: 'HM', accent: '#F59E0B', bgGradient: 'from-amber-400 to-yellow-500' };
  }
  if (/vpn|surfshark|express/.test(s)) {
    return { kind: 'vpn', shortText: 'VN', accent: '#3B82F6', bgGradient: 'from-blue-600 to-indigo-700' };
  }
  if (/adobe|photoshop|lightroom/.test(s)) {
    return { kind: 'adobe', shortText: 'Ad', accent: '#EF4444', bgGradient: 'from-red-600 to-rose-700' };
  }
  if (/cursor/.test(s)) {
    return { kind: 'cursor', shortText: 'CR', accent: '#6366F1', bgGradient: 'from-indigo-500 to-slate-800' };
  }
  if (/locket/.test(s)) {
    return { kind: 'locket', shortText: 'LG', accent: '#F59E0B', bgGradient: 'from-amber-400 to-yellow-500' };
  }
  if (/grok/.test(s)) {
    return { kind: 'grok', shortText: 'GK', accent: '#94A3B8', bgGradient: 'from-zinc-700 to-zinc-900' };
  }

  const catAccent = PRODUCT_CATEGORIES[category]?.accent ?? '#2563EB';
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

  return {
    kind: 'generic',
    shortText: initials || 'KT',
    accent: catAccent,
    bgGradient: 'from-blue-600 to-indigo-600',
  };
}

/**
 * Chuẩn hóa nhãn thời hạn ngắn gọn hiển thị trên nút chọn (VD: "1 THÁNG" -> "1 Tháng", "12 + 1 THÁNG" -> "12+1 Tháng").
 */
export function formatDurationPill(raw: string): string {
  const cleaned = raw.trim().replace(/\s*\+\s*/g, '+').replace(/\s+/g, ' ');
  if (!cleaned) return 'Gói chuẩn';
  return cleaned
    .toLowerCase()
    .replace(/\btháng\b/g, 'Tháng')
    .replace(/\bnăm\b/g, 'Năm')
    .replace(/\bngày\b/g, 'Ngày')
    .replace(/\btuần\b/g, 'Tuần')
    .replace(/\bvĩnh viễn\b/g, 'Vĩnh viễn')
    .replace(/^./, (c) => c.toUpperCase());
}

/**
 * Gom các dòng cùng Tên sản phẩm + Loại hình nâng cấp thành 1 Thẻ Dịch Vụ Thông Minh.
 * Giữ nguyên thứ tự gốc trên Google Sheet.
 */
export function groupProductsIntoServiceCards(products: DigitalProduct[]): ServiceCardGroup[] {
  const map = new Map<string, ServiceCardGroup>();

  for (const p of products) {
    const key = `${p.name.trim().toLowerCase()}::${p.type.trim().toLowerCase()}`;
    const existing = map.get(key);
    if (existing) {
      existing.variants.push(p);
    } else {
      map.set(key, {
        id: `${p.stt}-${key}`,
        name: p.name.trim(),
        type: p.type.trim(),
        category: p.category,
        brand: detectBrandVisual(p.name, p.category),
        variants: [p],
      });
    }
  }

  return Array.from(map.values());
}

export interface PlanSavingsInfo {
  months: number;
  perMonth: number;
  savedPct: number;
  savedAmount: number;
}

/**
 * Tách số tháng từ chuỗi thời hạn (VD: "3 Tháng" -> 3, "1 Năm" -> 12, "6T" -> 6).
 * Trả về null với gói Vĩnh viễn, Ngày, Tuần hoặc không xác định.
 */
export function parseDurationMonths(duration: string): number | null {
  const s = duration.trim().toLowerCase();
  if (!s || /vĩnh\s*viễn|lifetime|trọn\s*đời|ngày|ngay|tuần|tuan/i.test(s)) {
    return null;
  }
  const yearMatch = s.match(/(\d+(?:[.,]\d+)?)\s*(?:năm|nam|y|yr|year|n\b)/i);
  if (yearMatch) {
    const years = Number(yearMatch[1].replace(',', '.'));
    if (Number.isFinite(years) && years > 0) return Math.round(years * 12);
  }
  const monthMatch = s.match(/(\d+)\s*(?:tháng|thang|mo|month|t\b)/i);
  if (monthMatch) {
    const months = Number(monthMatch[1]);
    if (Number.isFinite(months) && months > 0) return months;
  }
  return null;
}

/**
 * Tự tính giá quy đổi theo tháng (~Xđ/tháng) và % tiết kiệm so với gói có số tháng
 * nhỏ nhất ĐANG ĐƯỢC HIỂN THỊ trong cùng thẻ dịch vụ (bỏ qua các gói đã ẩn trên Sheet).
 * Chỉ trả về kết quả cho các gói từ 2 tháng trở lên (3T, 6T, 12T, 24T...).
 */
export function computePlanSavings(
  plan: DigitalProduct,
  variants: DigitalProduct[],
): PlanSavingsInfo | null {
  if (plan.price === null || plan.price <= 0) return null;
  const months = parseDurationMonths(plan.duration);
  if (!months || months <= 1) return null;

  const perMonth = Math.round(plan.price / months);

  const timedVariants = variants
    .map((v) => ({
      price: v.price,
      months: parseDurationMonths(v.duration),
    }))
    .filter(
      (item): item is { price: number; months: number } =>
        item.price !== null && item.price > 0 && item.months !== null && item.months >= 1,
    );

  let savedPct = 0;
  let savedAmount = 0;

  if (timedVariants.length > 0) {
    const minMonths = Math.min(...timedVariants.map((t) => t.months));
    if (months > minMonths) {
      const baseCandidates = timedVariants.filter((t) => t.months === minMonths);
      const basePerMonth = Math.min(...baseCandidates.map((t) => t.price / t.months));
      const expectedTotal = basePerMonth * months;
      if (expectedTotal > plan.price) {
        savedAmount = Math.round(expectedTotal - plan.price);
        savedPct = Math.round(((expectedTotal - plan.price) / expectedTotal) * 100);
      }
    }
  }

  return { months, perMonth, savedPct, savedAmount };
}
