import { describe, expect, it } from 'vitest';
import { TOOLS } from '../../../../registry/tools';
import type { FeatureSheetItem } from '../types';
import {
  buildMergedFeatureRows,
  computePendingFeatureUpdates,
  isFeatureRowDirty,
  moveFeatureOrder,
  normalizeOrderValue,
  renumberFeatureOrders,
  sortFeatureRowsByEffectiveOrder,
  type FeatureDraft,
} from './featuresAdminLogic';

const SAMPLE_TOOLS = TOOLS.slice(0, 4); // bang-gia, tinh-so-dien, tinh-tien-nuoc, lich-am-duong

describe('featuresAdminLogic', () => {
  it('hợp nhất TOOLS với dữ liệu tab Features, giữ cả slug thiếu trên Sheet và slug lạ chỉ có trên Sheet', () => {
    const sheetItems: FeatureSheetItem[] = [
      { row: 2, slug: 'tinh-so-dien', status: 'active', badge: 'Phổ biến', order: 1, notice: '' },
      { row: 3, slug: 'bang-gia', status: 'maintenance', badge: 'none', order: 2, notice: 'Đang cập nhật' },
      { row: 4, slug: 'custom-tool', status: 'hidden', badge: 'Beta', order: 50, notice: '' },
    ];

    const merged = buildMergedFeatureRows(sheetItems, SAMPLE_TOOLS);
    expect(merged.map((r) => r.slug)).toEqual([
      'tinh-so-dien',
      'bang-gia',
      'custom-tool',
      'tinh-tien-nuoc',
      'lich-am-duong',
    ]);

    const bg = merged.find((r) => r.slug === 'bang-gia')!;
    expect(bg.existsOnSheet).toBe(true);
    expect(bg.existsInCode).toBe(true);
    expect(bg.status).toBe('maintenance');
    expect(bg.badge).toBe('none');
    expect(bg.notice).toBe('Đang cập nhật');

    const water = merged.find((r) => r.slug === 'tinh-tien-nuoc')!;
    expect(water.existsOnSheet).toBe(false);
    expect(water.existsInCode).toBe(true);
    expect(water.status).toBe('active');

    const custom = merged.find((r) => r.slug === 'custom-tool')!;
    expect(custom.existsOnSheet).toBe(true);
    expect(custom.existsInCode).toBe(false);
  });

  it('tính chính xác pending updates và gắn createIfMissing cho công cụ chưa có trên Sheet', () => {
    const sheetItems: FeatureSheetItem[] = [
      { row: 2, slug: 'bang-gia', status: 'active', badge: 'Nổi bật', order: 1, notice: '' },
    ];
    const merged = buildMergedFeatureRows(sheetItems, SAMPLE_TOOLS.slice(0, 2));

    const drafts: Record<string, FeatureDraft> = {
      // Không đổi thực sự (chỉ khác khoảng trắng ở badge) -> bỏ qua
      'bang-gia': { status: 'active', badge: ' Nổi bật ', order: 1, notice: '  ' },
      // Công cụ chưa có trên Sheet được chỉnh ẩn -> tạo mới
      'tinh-so-dien': { status: 'hidden', badge: 'none', order: 2, notice: 'Tạm ẩn' },
    };

    expect(isFeatureRowDirty(merged[0], drafts['bang-gia'])).toBe(false);
    expect(isFeatureRowDirty(merged[1], drafts['tinh-so-dien'])).toBe(true);

    const pending = computePendingFeatureUpdates(merged, drafts);
    expect(pending).toEqual([
      {
        slug: 'tinh-so-dien',
        status: 'hidden',
        badge: 'none',
        order: 2,
        notice: 'Tạm ẩn',
        createIfMissing: true,
      },
    ]);
  });

  it('hoán đổi thứ tự gọn 2 dòng khi order phân biệt và chuẩn hóa 1..N khi bị trùng order', () => {
    const sheetItems: FeatureSheetItem[] = [
      { row: 2, slug: 'bang-gia', status: 'active', badge: '', order: 1, notice: '' },
      { row: 3, slug: 'tinh-so-dien', status: 'active', badge: '', order: 2, notice: '' },
      { row: 4, slug: 'tinh-tien-nuoc', status: 'active', badge: '', order: 14, notice: '' },
      { row: 5, slug: 'lich-am-duong', status: 'active', badge: '', order: 14, notice: '' },
    ];
    const merged = buildMergedFeatureRows(sheetItems, SAMPLE_TOOLS);

    // Case 1: order khác nhau (1 vs 2) -> chỉ chạm đúng 2 dòng
    const swappedDistinct = moveFeatureOrder(merged, {}, 'tinh-so-dien', 'up');
    expect(Object.keys(swappedDistinct).sort()).toEqual(['bang-gia', 'tinh-so-dien']);
    expect(swappedDistinct['tinh-so-dien'].order).toBe(1);
    expect(swappedDistinct['bang-gia'].order).toBe(2);

    // Case 2: order trùng nhau (14 vs 14) -> tự chuẩn hóa 1..4 và đổi vị trí chính xác
    const swappedDup = moveFeatureOrder(merged, {}, 'lich-am-duong', 'up');
    const orderedAfter = sortFeatureRowsByEffectiveOrder(merged, swappedDup);
    expect(orderedAfter.map((r) => r.slug)).toEqual([
      'bang-gia',
      'tinh-so-dien',
      'lich-am-duong',
      'tinh-tien-nuoc',
    ]);
    expect(swappedDup['lich-am-duong'].order).toBe(3);
    expect(swappedDup['tinh-tien-nuoc'].order).toBe(4);
  });

  it('đánh số lại 1..N gọn gàng và chuẩn hóa giá trị order an toàn', () => {
    const sheetItems: FeatureSheetItem[] = [
      { row: 2, slug: 'bang-gia', status: 'active', badge: '', order: 1, notice: '' },
      { row: 3, slug: 'tinh-so-dien', status: 'active', badge: '', order: 10, notice: '' },
      { row: 4, slug: 'tinh-tien-nuoc', status: 'active', badge: '', order: 10, notice: '' },
    ];
    const merged = buildMergedFeatureRows(sheetItems, SAMPLE_TOOLS.slice(0, 3));
    const renumbered = renumberFeatureOrders(merged, {});
    expect(renumbered['bang-gia']).toBeUndefined(); // đã là 1 -> không đánh dấu bẩn thừa
    expect(renumbered['tinh-so-dien'].order).toBe(2);
    expect(renumbered['tinh-tien-nuoc'].order).toBe(3);

    expect(normalizeOrderValue('')).toBeNull();
    expect(normalizeOrderValue('-5')).toBeNull();
    expect(normalizeOrderValue('abc')).toBeNull();
    expect(normalizeOrderValue(' 12.6 ')).toBe(13);
    expect(normalizeOrderValue(99999)).toBe(9999);
  });
});
