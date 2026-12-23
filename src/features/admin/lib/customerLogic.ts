import { SITE_CONFIG } from '../../../data/siteConfig';
import { formatInt } from '../../../lib/format';
import { removeVietnameseTones } from '../../vietqr/lib/vietqrPayload';
import {
  SERVICE_TABS,
  type CustomerBucket,
  type CustomerRecord,
  type DashboardStats,
  type FamilyGroup,
  type ServiceTabName,
  type TabStatBreakdown,
} from '../types';

export const EXPIRING_SOON_DAYS = 7;

/**
 * Danh sách 16 lựa chọn chuẩn theo Quy tắc xác thực dữ liệu (Data Validation) trên Google Sheet.
 * Giữ chính xác chữ hoa/thường: "1 tháng", ..., "1 năm", "2 năm", "Lifetime".
 */
export const SHEET_PLAN_OPTIONS = [
  '1 tháng',
  '2 tháng',
  '3 tháng',
  '4 tháng',
  '5 tháng',
  '6 tháng',
  '7 tháng',
  '8 tháng',
  '9 tháng',
  '10 tháng',
  '11 tháng',
  '1 năm',
  '15 tháng',
  '18 tháng',
  '2 năm',
  'Lifetime',
] as const;

export function isLifetimePlan(plan: string | undefined): boolean {
  return /^lifetime$/i.test((plan || '').trim());
}

/**
 * Quy đổi số tháng sang đúng nhãn xác thực dữ liệu trên Google Sheet:
 * 1 -> "1 tháng", 3 -> "3 tháng", 6 -> "6 tháng", 12 -> "1 năm", 24 -> "2 năm".
 */
export function formatPlanFromMonths(months: number): string {
  if (months === 12) return '1 năm';
  if (months === 24) return '2 năm';
  return `${months} tháng`;
}

/**
 * Phân tích nhãn thời hạn trên Sheet về số tháng tương ứng (trả về null nếu là Lifetime hoặc không xác định).
 */
export function parsePlanToMonths(plan: string | undefined): number | null {
  const s = (plan || '').trim().toLowerCase();
  if (!s || s === 'lifetime') return null;
  const yearMatch = s.match(/^(\d+)\s*năm$/);
  if (yearMatch) return Number(yearMatch[1]) * 12;
  const monthMatch = s.match(/^(\d+)\s*tháng$/);
  if (monthMatch) return Number(monthMatch[1]);
  return null;
}

/**
 * Chuẩn hóa chuỗi thời hạn bất kỳ (VD: "12 Tháng", "1 Tháng", "lifetime") về đúng giá trị dropdown trên Sheet.
 */
export function normalizeSheetPlan(raw: string | undefined): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (isLifetimePlan(trimmed)) return 'Lifetime';
  const months = parsePlanToMonths(trimmed);
  if (months !== null) {
    const formatted = formatPlanFromMonths(months);
    if ((SHEET_PLAN_OPTIONS as readonly string[]).includes(formatted)) {
      return formatted;
    }
  }
  const exact = SHEET_PLAN_OPTIONS.find((opt) => opt.toLowerCase() === trimmed.toLowerCase());
  return exact ?? trimmed;
}

/**
 * Loại bỏ các dòng banner tiêu đề lớn ở đầu mỗi tab Sheet khách hàng
 * (VD: "DANH SÁCH GIA HẠN YOUTUBE PREMIUM KTIT").
 */
export function sanitizeCustomerRecords(items: CustomerRecord[]): CustomerRecord[] {
  return items.filter((r) => {
    const combined = `${r.ownerMail} ${r.customer}`.trim();
    if (!combined) return false;
    if (/^(danh\s*sách\s*gia\s*hạn|bảng\s*quản\s*lý|stt$)/i.test(combined)) {
      return false;
    }
    return true;
  });
}

/**
 * Parse chuỗi ngày dd-mm-yyyy hoặc dd/mm/yyyy thành Date local (00:00:00).
 */
export function parseDdMmYyyy(raw: string | undefined): Date | null {
  if (!raw) return null;
  const m = raw.trim().match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (!m) return null;
  const d = Number(m[1]);
  const mo = Number(m[2]);
  const y = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) {
    return null;
  }
  return dt;
}

export function formatDdMmYyyy(date: Date): string {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = date.getFullYear();
  return `${d}-${m}-${y}`;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Tính số ngày còn lại đến ngày hết hạn (tính chính xác trên frontend, không ghi đè công thức Sheet).
 */
export function computeRemainingDays(
  expireDateStr: string | undefined,
  now: Date = new Date(),
): number | null {
  const exp = parseDdMmYyyy(expireDateStr);
  if (!exp) return null;
  const today = startOfDay(now);
  const diffMs = exp.getTime() - today.getTime();
  return Math.round(diffMs / 86_400_000);
}

function addCalendarMonths(base: Date, months: number): Date {
  const targetYear = base.getFullYear();
  const targetMonth = base.getMonth() + months;
  const day = base.getDate();
  const candidate = new Date(targetYear, targetMonth, 1);
  const maxDay = new Date(candidate.getFullYear(), candidate.getMonth() + 1, 0).getDate();
  return new Date(candidate.getFullYear(), candidate.getMonth(), Math.min(day, maxDay));
}

/**
 * Tính ngày mua mới và ngày hết hạn mới khi gia hạn +N tháng:
 * - Nếu còn hạn (>= 0 ngày): cộng tiếp vào ngày hết hạn hiện tại.
 * - Nếu đã hết hạn (< 0 ngày) hoặc chưa có ngày hết hạn: tính từ hôm nay.
 */
export function computeRenewalDates(
  currentExpireDate: string | undefined,
  months: number,
  now: Date = new Date(),
): { buyDate: string; expireDate: string } {
  const today = startOfDay(now);
  const remaining = computeRemainingDays(currentExpireDate, today);
  const currentExp = parseDdMmYyyy(currentExpireDate);

  const anchor =
    currentExp && remaining !== null && remaining >= 0 ? currentExp : today;

  const nextExp = addCalendarMonths(anchor, months);
  return {
    buyDate: formatDdMmYyyy(today),
    expireDate: formatDdMmYyyy(nextExp),
  };
}

/**
 * Tính ngày hết hạn dựa trên ô Ngày mua người dùng đang nhập:
 * - Nếu Ngày mua hợp lệ (dd-mm-yyyy): giữ nguyên Ngày mua đó và cộng thêm `months` tháng.
 * - Nếu Ngày mua trống hoặc sai định dạng: lấy hôm nay làm mốc.
 */
export function computeExpireDateFromBuyDate(
  buyDateStr: string | undefined,
  months: number,
  now: Date = new Date(),
): { buyDate: string; expireDate: string } {
  const parsedBuy = parseDdMmYyyy(buyDateStr);
  const anchor = parsedBuy ?? startOfDay(now);
  const nextExp = addCalendarMonths(anchor, months);
  return {
    buyDate: parsedBuy ? buyDateStr!.trim() : formatDdMmYyyy(anchor),
    expireDate: formatDdMmYyyy(nextExp),
  };
}

/**
 * Quy đổi số gọn trên Sheet (VD: 100 -> 100.000đ, 360 -> 360.000đ) sang VNĐ chuẩn.
 * Nếu số đã nhập dạng đầy đủ (>= 10.000) thì giữ nguyên.
 */
export function normalizePriceToVnd(rawPrice: number | null | undefined): number {
  if (rawPrice === null || rawPrice === undefined || !Number.isFinite(rawPrice) || rawPrice <= 0) {
    return 0;
  }
  return rawPrice < 10_000 ? Math.round(rawPrice * 1_000) : Math.round(rawPrice);
}

export function formatShortPriceVnd(rawPrice: number | null | undefined): string {
  const vnd = normalizePriceToVnd(rawPrice);
  if (vnd <= 0) return '—';
  return `${formatInt(vnd)} đ`;
}

/**
 * Kiểm tra khách đang hoạt động (không phải slot trống / Lifetime) có số ngày còn lại nằm trong đoạn đóng [minDays; maxDays].
 */
export function matchesRemainingDaysRange(
  record: CustomerRecord,
  minDays: number,
  maxDays: number,
  now: Date = new Date(),
): boolean {
  if (!record.customer.trim()) return false;
  if (isLifetimePlan(record.plan)) return false;
  const days = computeRemainingDays(record.expireDate, now);
  if (days === null) return false;
  return days >= minDays && days <= maxDays;
}

export function classifyCustomerBucket(
  record: CustomerRecord,
  now: Date = new Date(),
): CustomerBucket {
  if (!record.customer.trim()) return 'empty';
  if (isLifetimePlan(record.plan)) return 'active';
  const days = computeRemainingDays(record.expireDate, now);
  if (days === null) return 'active';
  if (days < 0) return 'expired';
  if (days <= EXPIRING_SOON_DAYS) return 'expiring';
  return 'active';
}

function emptyBreakdown(): TabStatBreakdown {
  return { active: 0, empty: 0, expiring: 0, expired: 0, revenueVnd: 0 };
}

export function computeDashboardStats(
  records: CustomerRecord[],
  now: Date = new Date(),
): DashboardStats {
  const byTab: Record<ServiceTabName, TabStatBreakdown> = {
    'YTB VN': emptyBreakdown(),
    'GG One': emptyBreakdown(),
    'Office 365': emptyBreakdown(),
  };

  for (const r of records) {
    const bucket = classifyCustomerBucket(r, now);
    const stat = byTab[r.tab];
    if (!stat) continue;

    if (bucket === 'empty') {
      stat.empty++;
    } else {
      if (bucket === 'expired') stat.expired++;
      else if (bucket === 'expiring') {
        stat.expiring++;
        stat.active++;
      } else {
        stat.active++;
      }
      stat.revenueVnd += normalizePriceToVnd(r.price);
    }
  }

  const total = emptyBreakdown();
  for (const tab of SERVICE_TABS) {
    total.active += byTab[tab].active;
    total.empty += byTab[tab].empty;
    total.expiring += byTab[tab].expiring;
    total.expired += byTab[tab].expired;
    total.revenueVnd += byTab[tab].revenueVnd;
  }

  return { ...total, byTab };
}

export function groupByFamily(records: CustomerRecord[]): FamilyGroup[] {
  const map = new Map<string, FamilyGroup>();

  for (const r of records) {
    let group = map.get(r.groupKey);
    if (!group) {
      group = {
        groupKey: r.groupKey,
        tab: r.tab,
        code: r.code,
        ownerMail: r.ownerMail,
        records: [],
        usedSlots: 0,
        emptySlots: 0,
        totalSlots: 0,
      };
      map.set(r.groupKey, group);
    }
    group.records.push(r);
    group.totalSlots++;
    if (r.customer.trim()) group.usedSlots++;
    else group.emptySlots++;
  }

  return Array.from(map.values());
}

/**
 * Trích xuất link Facebook / Zalo / URL có thể bấm mở từ cột Thông tin liên hệ.
 */
export function extractContactUrl(contact: string | undefined): string | null {
  if (!contact) return null;
  const trimmed = contact.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/https?:\/\/[^\s]+/i);
  if (urlMatch) return urlMatch[0];

  if (/^(www\.)?(fb\.com|facebook\.com|m\.me|zalo\.me|t\.me)\//i.test(trimmed)) {
    return `https://${trimmed.replace(/^www\./i, '')}`;
  }

  const phoneDigits = trimmed.replace(/[^\d]/g, '');
  if (/^0\d{9}$/.test(phoneDigits)) {
    return `https://zalo.me/${phoneDigits}`;
  }

  return null;
}

/**
 * Tạo link mã VietQR gia hạn điền sẵn ngân hàng, số tiền và nội dung chuyển khoản cho từng khách.
 */
export function buildRenewalQrLink(record: CustomerRecord, origin?: string): string {
  const nameSlug = removeVietnameseTones(SITE_CONFIG.payment.accountName)
    .toUpperCase()
    .replace(/\s+/g, '-');
  const params = new URLSearchParams({
    bank: SITE_CONFIG.payment.bankCode,
    account: SITE_CONFIG.payment.accountNo,
    name: nameSlug,
  });

  const amountVnd = normalizePriceToVnd(record.price);
  if (amountVnd > 0) {
    params.set('amount', String(amountVnd));
  }

  const serviceShort =
    record.tab === 'YTB VN' ? 'YTB' : record.tab === 'GG One' ? 'GGONE' : 'O365';
  const customerId = record.customer.split('@')[0] || record.customer;
  const memo = removeVietnameseTones(`GH ${serviceShort} ${customerId}`)
    .replace(/[^a-zA-Z0-9\s._-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 50);
  if (memo) {
    params.set('memo', memo);
  }

  const relative = `/tao-ma-vietqr?${params.toString()}`;
  const cleanOrigin = (origin ?? '').replace(/\/+$/, '');
  return cleanOrigin ? `${cleanOrigin}${relative}` : relative;
}

export const DEFAULT_RENEWAL_REMINDER_TEMPLATE = [
  'Chào bạn, mình nhắn từ {shop} nhắc gia hạn gói {dich_vu}:',
  '• Tài khoản: {khach_hang}',
  '• Trạng thái: {trang_thai}',
  '• Giá gia hạn tham khảo: {gia}',
  '• Link VietQR thanh toán nhanh: {link_qr}',
  'Bạn nhắn mình nếu muốn gia hạn tiếp để dùng không bị gián đoạn nhé!',
].join('\n');

export function buildRenewalReminderMessage(
  record: CustomerRecord,
  remainingDays: number | null,
  shopName = 'KTIT Store',
  qrUrl?: string,
  rawTemplate?: string,
): string {
  const serviceLabel =
    record.tab === 'YTB VN'
      ? 'YouTube Premium'
      : record.tab === 'GG One'
        ? `Google One${record.capacity ? ` (${record.capacity})` : ''}`
        : 'Microsoft Office 365';

  const statusText =
    remainingDays === null
      ? 'sắp đến hạn gia hạn'
      : remainingDays < 0
        ? `đã hết hạn ${Math.abs(remainingDays)} ngày (${record.expireDate})`
        : remainingDays === 0
          ? `sẽ hết hạn trong hôm nay (${record.expireDate})`
          : `còn ${remainingDays} ngày nữa là hết hạn (${record.expireDate})`;

  const priceStr = record.price ? formatShortPriceVnd(record.price) : '';
  const qrStr = (qrUrl ?? '').trim();

  const effectiveTemplate =
    rawTemplate && rawTemplate.trim().length > 0
      ? rawTemplate.replace(/\\n/g, '\n')
      : DEFAULT_RENEWAL_REMINDER_TEMPLATE;

  const vars: Record<string, string> = {
    shop: shopName,
    dich_vu: serviceLabel,
    service: serviceLabel,
    khach_hang: record.customer,
    customer: record.customer,
    trang_thai: statusText,
    status: statusText,
    ngay_het_han: record.expireDate || '',
    expire_date: record.expireDate || '',
    so_ngay: remainingDays !== null ? String(remainingDays) : '',
    days: remainingDays !== null ? String(remainingDays) : '',
    gia: priceStr,
    price: priceStr,
    goi: record.plan || '',
    plan: record.plan || '',
    link_qr: qrStr,
    qr_url: qrStr,
  };

  return effectiveTemplate
    .split('\n')
    .filter((line) => {
      if (!priceStr && /\{(gia|price)\}/i.test(line)) return false;
      if (!qrStr && /\{(link_qr|qr_url)\}/i.test(line)) return false;
      return true;
    })
    .map((line) =>
      line
        .replace(/\{([a-zA-Z0-9_]+)\}/g, (full, rawKey: string) => {
          const key = rawKey.toLowerCase();
          return Object.prototype.hasOwnProperty.call(vars, key) ? vars[key] : full;
        })
        .replace(/[ \t]+$/g, ''),
    )
    .join('\n')
    .trim();
}
