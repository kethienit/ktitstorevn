import { describe, expect, it } from 'vitest';
import { FALLBACK_PRODUCTS } from '../../../data/products';
import {
  detectBrandVisual,
  formatDurationPill,
  groupProductsIntoServiceCards,
} from './pricingGroups';

describe('Pricing Smart Service Card Grouping', () => {
  it('groups products by (name + type) cleanly while separating Individual vs Family', () => {
    const groups = groupProductsIntoServiceCards(FALLBACK_PRODUCTS);
    const ytFamily = groups.find(
      (g) => g.name.toLowerCase().includes('youtube') && g.type.toLowerCase() === 'family',
    );
    const ytInd = groups.find(
      (g) => g.name.toLowerCase().includes('youtube') && g.type.toLowerCase().includes('cá nhân'),
    );

    expect(ytFamily).toBeDefined();
    expect(ytInd).toBeDefined();
    expect(ytFamily!.variants.length).toBeGreaterThanOrEqual(4);
    expect(ytInd!.variants.length).toBeGreaterThanOrEqual(2);
    expect(ytFamily!.brand.kind).toBe('youtube');
  });

  it('detects accurate brand visuals for popular digital services', () => {
    expect(detectBrandVisual('Netflix 4k Private Slot', 'entertainment').kind).toBe('netflix');
    expect(detectBrandVisual('Spotify Premium Add Family', 'entertainment').kind).toBe('spotify');
    expect(detectBrandVisual('Chat GPT Pro 200$', 'ai').kind).toBe('chatgpt');
    expect(detectBrandVisual('Claude AI 20$', 'ai').kind).toBe('claude');
    expect(detectBrandVisual('Canva Pro', 'design').kind).toBe('canva');
    expect(detectBrandVisual('Dung lượng Google One chính chủ 2TB', 'cloud-office').kind).toBe('googleone');
  });

  it('formats duration pill labels cleanly in Vietnamese', () => {
    expect(formatDurationPill('1 THÁNG')).toBe('1 Tháng');
    expect(formatDurationPill('12 + 1 THÁNG')).toBe('12+1 Tháng');
    expect(formatDurationPill('1 NĂM')).toBe('1 Năm');
  });
});
