import { describe, expect, it } from 'vitest';
import { parseQuickText, parseShorthandPrice, rankCompareItems } from './priceCompare';

describe('priceCompare', () => {
  it('đọc đúng các kiểu nhập tắt giá tiền Việt Nam', () => {
    expect(parseShorthandPrice('68k')).toBe(68_000);
    expect(parseShorthandPrice('118,4k')).toBe(118_400);
    expect(parseShorthandPrice('118.4k')).toBe(118_400);
    expect(parseShorthandPrice('1,2tr')).toBe(1_200_000);
    expect(parseShorthandPrice('86400đ')).toBe(86_400);
    expect(parseShorthandPrice('1.500.000')).toBe(1_500_000);
    expect(parseShorthandPrice('-50k')).toBe(0);
  });

  it('xếp hạng chuẩn dung tích chai (150ml, 320ml, 600ml, 750ml) và tìm đúng phương án hời nhất', () => {
    const res = rankCompareItems(
      [
        { id: '1', name: 'Chai 150ml', priceText: '68k', qtyText: '150', unitId: 'ml', packCountText: '1' },
        { id: '2', name: 'Chai 320ml', priceText: '86400', qtyText: '320', unitId: 'ml', packCountText: '1' },
        { id: '3', name: 'Chai 600ml', priceText: '118,4k', qtyText: '600', unitId: 'ml', packCountText: '1' },
        { id: '4', name: 'Chai 750ml', priceText: '166,4k', qtyText: '750', unitId: 'ml', packCountText: '1' },
      ],
      'volume',
      '100ml',
    )!;

    expect(res.best.label).toContain('600ml');
    expect(Math.round(res.best.normalizedPrice)).toBe(19_733);
    expect(res.worst.label).toContain('150ml');
    expect(res.ranked[0].isBest).toBe(true);
    expect(res.ranked[3].isWorst).toBe(true);
  });

  it('hỗ trợ so sánh lẫn lộn ml vs lít kèm Combo/Lốc và xử lý hòa đơn giá', () => {
    const res = rankCompareItems(
      [
        { id: '1', name: 'Lốc 4x180ml', priceText: '32k', qtyText: '180', unitId: 'ml', packCountText: '4' },
        { id: '2', name: 'Hộp 1 lít', priceText: '38k', qtyText: '1', unitId: 'l', packCountText: '1' },
      ],
      'volume',
      '1l',
    )!;
    expect(res.best.id).toBe('2'); // 38k/lít < 44.444đ/lít

    // Trường hợp 2 lựa chọn bằng đơn giá -> cả hai cùng là "Hời nhất"
    const tie = rankCompareItems(
      [
        { id: 'a', name: 'A', priceText: '50k', qtyText: '500', unitId: 'g', packCountText: '1' },
        { id: 'b', name: 'B', priceText: '100k', qtyText: '1', unitId: 'kg', packCountText: '1' },
      ],
      'weight',
      '100g',
    )!;
    expect(tie.ranked[0].isBest).toBe(true);
    expect(tie.ranked[1].isBest).toBe(true);
    expect(tie.ranked[1].isWorst).toBe(false);
  });

  it('tách nhanh nhiều dòng từ văn bản (Quick Parse)', () => {
    const parsed = parseQuickText('150ml = 68k\n320ml = 86400đ\n600ml = 118,4k\n750ml = 166,4k', 'volume');
    expect(parsed.group).toBe('volume');
    expect(parsed.items).toHaveLength(4);
    expect(parsed.items[2]).toMatchObject({ qtyText: '600', unitId: 'ml', priceText: '118,4k' });
  });
});
