import { describe, expect, it } from 'vitest';
import type { CustomerRecord } from '../types';
import {
  buildRenewalQrLink,
  buildRenewalReminderMessage,
  classifyCustomerBucket,
  computeDashboardStats,
  computeExpireDateFromBuyDate,
  computeRemainingDays,
  computeRenewalDates,
  extractContactUrl,
  formatDdMmYyyy,
  formatPlanFromMonths,
  groupByFamily,
  isLifetimePlan,
  matchesRemainingDaysRange,
  normalizePriceToVnd,
  normalizeSheetPlan,
  parseDdMmYyyy,
  parsePlanToMonths,
  SHEET_PLAN_OPTIONS,
} from './customerLogic';

const NOW = new Date(2026, 11, 14); // 14-12-2026

function makeRec(patch: Partial<CustomerRecord>): CustomerRecord {
  return {
    tab: 'YTB VN',
    row: 2,
    groupKey: 'YTB VN:2',
    code: '',
    ownerMail: 'KTIT VN 01',
    customer: 'khach@gmail.com',
    capacity: '',
    plan: '12 Tháng',
    buyDate: '14-12-2025',
    expireDate: '20-12-2026',
    contact: '0862391429',
    price: 360,
    status: true,
    ...patch,
  };
}

describe('Admin CRM Customer Logic', () => {
  it('parses and formats dd-mm-yyyy dates accurately', () => {
    const dt = parseDdMmYyyy('14-12-2026')!;
    expect(dt.getFullYear()).toBe(2026);
    expect(dt.getMonth()).toBe(11);
    expect(dt.getDate()).toBe(14);
    expect(formatDdMmYyyy(dt)).toBe('14-12-2026');
    expect(parseDdMmYyyy('31-02-2026')).toBeNull();
  });

  it('computes remaining days and renewal dates cleanly (active vs expired)', () => {
    expect(computeRemainingDays('20-12-2026', NOW)).toBe(6);
    expect(computeRemainingDays('10-12-2026', NOW)).toBe(-4);

    // Active customer: extends from current expire date (20-12-2026 + 3 months -> 20-03-2027)
    const activeRenew = computeRenewalDates('20-12-2026', 3, NOW);
    expect(activeRenew).toEqual({ buyDate: '14-12-2026', expireDate: '20-03-2027' });

    // Expired customer: starts from today (14-12-2026 + 1 month -> 14-01-2027)
    const expiredRenew = computeRenewalDates('10-12-2026', 1, NOW);
    expect(expiredRenew).toEqual({ buyDate: '14-12-2026', expireDate: '14-01-2027' });

    // Custom buy date preserved when picking 12T / 6T
    expect(computeExpireDateFromBuyDate('01-11-2026', 12, NOW)).toEqual({
      buyDate: '01-11-2026',
      expireDate: '01-11-2027',
    });
    expect(computeExpireDateFromBuyDate('', 6, NOW)).toEqual({
      buyDate: '14-12-2026',
      expireDate: '14-06-2027',
    });
  });

  it('normalizes shorthand thousand prices (100 -> 100.000, 360 -> 360.000) and full VND', () => {
    expect(normalizePriceToVnd(100)).toBe(100_000);
    expect(normalizePriceToVnd(360)).toBe(360_000);
    expect(normalizePriceToVnd(450_000)).toBe(450_000);
    expect(normalizePriceToVnd(null)).toBe(0);
  });

  it('aggregates dashboard stats & groups Family slots accurately across 3 tabs', () => {
    const records: CustomerRecord[] = [
      makeRec({ tab: 'YTB VN', row: 2, expireDate: '18-12-2026', price: 100 }), // expiring (4 days)
      makeRec({ tab: 'YTB VN', row: 3, customer: '', expireDate: '', price: null }), // empty slot
      makeRec({ tab: 'GG One', row: 2, groupKey: 'GG One:2', expireDate: '01-12-2026', price: 360 }), // expired
      makeRec({ tab: 'Office 365', row: 2, groupKey: 'Office 365:2', expireDate: '14-06-2027', price: 250 }), // active
    ];

    expect(classifyCustomerBucket(records[0], NOW)).toBe('expiring');
    expect(classifyCustomerBucket(records[1], NOW)).toBe('empty');
    expect(classifyCustomerBucket(records[2], NOW)).toBe('expired');
    expect(classifyCustomerBucket(records[3], NOW)).toBe('active');

    const stats = computeDashboardStats(records, NOW);
    expect(stats.active).toBe(2); // 1 expiring + 1 normal active
    expect(stats.expiring).toBe(1);
    expect(stats.expired).toBe(1);
    expect(stats.empty).toBe(1);
    expect(stats.revenueVnd).toBe(710_000);

    const groups = groupByFamily(records.filter((r) => r.tab === 'YTB VN'));
    expect(groups).toHaveLength(1);
    expect(groups[0].usedSlots).toBe(1);
    expect(groups[0].emptySlots).toBe(1);
    expect(groups[0].totalSlots).toBe(2);
  });

  it('extracts clickable Zalo/Facebook URLs and formats renewal reminder messages', () => {
    expect(extractContactUrl('0862391429')).toBe('https://zalo.me/0862391429');
    expect(extractContactUrl('https://facebook.com/user123')).toBe('https://facebook.com/user123');
    expect(extractContactUrl('fb.com/test')).toBe('https://fb.com/test');

    const msg = buildRenewalReminderMessage(makeRec({ price: 360 }), 5, 'KTIT Store');
    expect(msg).toContain('KTIT Store');
    expect(msg).toContain('khach@gmail.com');
    expect(msg).toContain('360.000 đ');
  });

  it('maps months and plans to exact Google Sheet Data Validation strings & handles Lifetime', () => {
    expect(SHEET_PLAN_OPTIONS).toHaveLength(16);
    expect(formatPlanFromMonths(1)).toBe('1 tháng');
    expect(formatPlanFromMonths(3)).toBe('3 tháng');
    expect(formatPlanFromMonths(6)).toBe('6 tháng');
    expect(formatPlanFromMonths(12)).toBe('1 năm');
    expect(formatPlanFromMonths(24)).toBe('2 năm');

    expect(parsePlanToMonths('1 năm')).toBe(12);
    expect(parsePlanToMonths('2 năm')).toBe(24);
    expect(parsePlanToMonths('6 tháng')).toBe(6);
    expect(parsePlanToMonths('Lifetime')).toBeNull();

    expect(normalizeSheetPlan('12 Tháng')).toBe('1 năm');
    expect(normalizeSheetPlan('3 Tháng')).toBe('3 tháng');
    expect(normalizeSheetPlan('lifetime')).toBe('Lifetime');
    expect(isLifetimePlan('Lifetime')).toBe(true);

    // Lifetime customer always classifies as active regardless of expireDate
    expect(classifyCustomerBucket(makeRec({ plan: 'Lifetime', expireDate: '' }), NOW)).toBe('active');
    expect(classifyCustomerBucket(makeRec({ plan: 'Lifetime', expireDate: '01-01-2020' }), NOW)).toBe('active');
  });

  it('filters customers accurately by closed intervals [0;10] and [10;20] and builds VietQR renewal links', () => {
    const dNeg = makeRec({ expireDate: '13-12-2026' }); // -1 day
    const d0 = makeRec({ expireDate: '14-12-2026' }); // 0 days
    const d10 = makeRec({ expireDate: '24-12-2026' }); // 10 days (in both [0;10] and [10;20])
    const d15 = makeRec({ expireDate: '29-12-2026' }); // 15 days
    const d20 = makeRec({ expireDate: '03-01-2027' }); // 20 days
    const d21 = makeRec({ expireDate: '04-01-2027' }); // 21 days
    const lifetime = makeRec({ plan: 'Lifetime', expireDate: '20-12-2026' });

    expect(matchesRemainingDaysRange(dNeg, 0, 10, NOW)).toBe(false);
    expect(matchesRemainingDaysRange(d0, 0, 10, NOW)).toBe(true);
    expect(matchesRemainingDaysRange(d10, 0, 10, NOW)).toBe(true);
    expect(matchesRemainingDaysRange(d10, 10, 20, NOW)).toBe(true);
    expect(matchesRemainingDaysRange(d15, 0, 10, NOW)).toBe(false);
    expect(matchesRemainingDaysRange(d15, 10, 20, NOW)).toBe(true);
    expect(matchesRemainingDaysRange(d20, 10, 20, NOW)).toBe(true);
    expect(matchesRemainingDaysRange(d21, 10, 20, NOW)).toBe(false);
    expect(matchesRemainingDaysRange(lifetime, 0, 10, NOW)).toBe(false);

    const qrUrl = buildRenewalQrLink(makeRec({ customer: 'an@gmail.com', price: 360 }), 'https://ktit.vn');
    expect(qrUrl).toContain('https://ktit.vn/tao-ma-vietqr?');
    expect(qrUrl).toContain('amount=360000');
    expect(qrUrl).toContain('memo=GH+YTB+an');

    const msgWithQr = buildRenewalReminderMessage(makeRec({ price: 360 }), 3, 'KTIT Store', qrUrl);
    expect(msgWithQr).toContain(qrUrl);

    const customMsg = buildRenewalReminderMessage(
      makeRec({ customer: 'minh@gmail.com', price: 360 }),
      5,
      'KTIT Store',
      '',
      'Xin chào {khach_hang} ({dich_vu}) - còn {so_ngay} ngày\nQR: {link_qr}\nGiá: {gia}',
    );
    expect(customMsg).toContain('Xin chào minh@gmail.com (YouTube Premium) - còn 5 ngày');
    expect(customMsg).toContain('Giá: 360.000 đ');
    expect(customMsg).not.toContain('QR:');
  });
});
