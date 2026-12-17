import { describe, expect, it } from 'vitest';
import { classifyProductCategory, FALLBACK_PRODUCTS, PRODUCT_CATEGORIES } from './products';
import { READY_TOOLS, TOOLS } from '../registry/tools';

describe('KTIT Store pricing & tool registry', () => {
  it('dữ liệu dự phòng có đầy đủ cấu trúc hợp lệ', () => {
    expect(FALLBACK_PRODUCTS.length).toBeGreaterThanOrEqual(16);
    for (const p of FALLBACK_PRODUCTS) {
      expect(PRODUCT_CATEGORIES[p.category]).toBeDefined();
      expect(p.name.length).toBeGreaterThan(0);
      expect(p.type.length).toBeGreaterThan(0);
      expect(p.duration.length).toBeGreaterThan(0);
      expect(p.warranty.length).toBeGreaterThan(0);
    }
  });

  it('phân nhóm tự động chính xác cho toàn bộ dải sản phẩm trên Google Sheet', () => {
    expect(classifyProductCategory('Youtube Premium Individual')).toBe('entertainment');
    expect(classifyProductCategory('Netflix 4k Private Slot')).toBe('entertainment');
    expect(classifyProductCategory('Chat GPT Pro 200$ Chính Chủ')).toBe('ai');
    expect(classifyProductCategory('Claude AI 20$ Chính Chủ')).toBe('ai');
    expect(classifyProductCategory('Gemini AI Pro')).toBe('ai');
    expect(classifyProductCategory('Canva Pro')).toBe('design');
    expect(classifyProductCategory('Capcut Pro')).toBe('design');
    expect(classifyProductCategory('Dung lượng Google One chính chủ 2TB')).toBe('cloud-office');
    expect(classifyProductCategory('Office Microsoft 365 + 1Tb One Drive')).toBe('cloud-office');
    expect(classifyProductCategory('Icloud+ 2TB')).toBe('cloud-office');
    expect(classifyProductCategory('Elsa Premium')).toBe('education');
    expect(classifyProductCategory('Duolingo Super Family')).toBe('education');
    expect(classifyProductCategory('NORD VPN cấp sẵn')).toBe('vpn');
  });

  it('danh bạ công cụ có slug duy nhất và có các tính năng đang hoạt động', () => {
    const slugs = TOOLS.map((t) => t.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(READY_TOOLS.map((t) => t.slug)).toEqual([
      'bang-gia',
      'tinh-so-dien',
      'tinh-tien-nuoc',
      'lich-am-duong',
      'mo-phong-mach-dien',
      'tao-ma-vietqr',
      'doc-so-tien-ngoai-te',
      'tinh-tra-gop',
      'tinh-lai-kep',
      'tao-ma-qr',
      'so-sanh-gia',
      'kiem-tra-go-phim',
      'lay-ma-mau',
      'drive-gallery',
    ]);
  });
});
