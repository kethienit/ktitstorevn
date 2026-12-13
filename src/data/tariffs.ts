import type { Tariff, TariffId } from '../types';

export const TARIFFS: Record<TariffId, Tariff> = {
  new5: {
    id: 'new5',
    name: 'Biểu giá 5 bậc mới',
    shortName: '5 bậc mới',
    decision: 'QĐ 2892/QĐ-BCT',
    effective: 'Áp dụng từ 01/11/2026',
    tiers: [
      { from: 0, to: 100, price: 1901 },
      { from: 101, to: 200, price: 2289 },
      { from: 201, to: 400, price: 2894 },
      { from: 401, to: 700, price: 3456 },
      { from: 701, to: null, price: 3844 },
    ],
  },
  old6: {
    id: 'old6',
    name: 'Biểu giá 6 bậc cũ',
    shortName: '6 bậc cũ',
    decision: 'QĐ 1279/QĐ-BCT',
    effective: 'Biểu giá trước đây',
    tiers: [
      { from: 0, to: 50, price: 1984 },
      { from: 51, to: 100, price: 2050 },
      { from: 101, to: 200, price: 2380 },
      { from: 201, to: 300, price: 2998 },
      { from: 301, to: 400, price: 3350 },
      { from: 401, to: null, price: 3460 },
    ],
  },
};

/** Thang màu "nhiệt": bậc càng cao càng nóng */
export const TIER_COLORS = ['#38BDF8', '#3B82F6', '#8B5CF6', '#F59E0B', '#F97316', '#EF4444'];

export const tierColor = (index: number) => TIER_COLORS[Math.min(index - 1, TIER_COLORS.length - 1)];
