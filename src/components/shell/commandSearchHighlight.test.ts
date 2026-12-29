import { describe, expect, it } from 'vitest';
import { toProductSlug } from '../../features/pricing/lib/pricingGroups';
import { findHighlightRange } from './CommandSearch';

describe('CommandSearch findHighlightRange (#6)', () => {
  it('highlights single-word queries', () => {
    const hit = findHighlightRange('Youtube Premium', 'youtube');
    expect(hit).not.toBeNull();
    expect(hit!.nfcText.slice(hit!.startPos, hit!.endPos)).toBe('Youtube');
  });

  it('highlights multi-word accented Vietnamese queries', () => {
    const title = 'Tính Số Điện (kWh ⇄ Tiền điện)';
    const hit = findHighlightRange(title, 'tiền điện');
    expect(hit).not.toBeNull();
    expect(hit!.nfcText.slice(hit!.startPos, hit!.endPos)).toBe('Tiền điện');
  });

  it('highlights multi-word unaccented queries against accented Vietnamese titles', () => {
    const title = 'Tính Số Điện (kWh ⇄ Tiền điện)';
    const hit = findHighlightRange(title, 'tien dien');
    expect(hit).not.toBeNull();
    expect(hit!.nfcText.slice(hit!.startPos, hit!.endPos)).toBe('Tiền điện');
  });

  it('highlights multi-word product names and handles extra spaces safely', () => {
    const hit = findHighlightRange('Youtube   Premium Family', 'youtube premium');
    expect(hit).not.toBeNull();
    expect(hit!.nfcText.slice(hit!.startPos, hit!.endPos)).toBe('Youtube   Premium');
  });

  it('does not crash on regex metacharacters', () => {
    expect(findHighlightRange('Tính Số Điện (kWh)', '([+*?.^$|\\')).toBeNull();
    const hit = findHighlightRange('Tính Số Điện (kWh)', '(kwh)');
    expect(hit).not.toBeNull();
    expect(hit!.nfcText.slice(hit!.startPos, hit!.endPos)).toBe('(kWh)');
  });
});

describe('shared toProductSlug (#14)', () => {
  it('strips currency symbols consistently', () => {
    expect(toProductSlug('Chat GPT Plus 20$ Chính Chủ')).toBe('chat-gpt-plus-20-chinh-chu');
    expect(toProductSlug('Plus $20 Pro')).toBe('plus-20-pro');
  });
});
