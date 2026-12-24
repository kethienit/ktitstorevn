import { describe, expect, it } from 'vitest';
import type { PricingSheetRow } from '../types';
import {
  computeDraftSavingsPreview,
  computeDraftUpdates,
  groupPricingSheetRows,
  parseEditablePrice,
} from './pricingAdminLogic';

function makeRow(overrides: Partial<PricingSheetRow>): PricingSheetRow {
  const rowNum = overrides.row ?? 8;
  return {
    row: rowNum,
    stt: overrides.stt ?? 1,
    name: overrides.name ?? 'Youtube Premium',
    type: overrides.type ?? 'Family',
    duration: overrides.duration ?? '1 THÁNG',
    price: overrides.price !== undefined ? overrides.price : 45000,
    priceText: overrides.priceText !== undefined ? overrides.priceText : '45000',
    warranty: overrides.warranty ?? 'FULL-TIME',
    note: overrides.note ?? 'Gửi Gmail',
    visible: overrides.visible ?? true,
    showSavings: overrides.showSavings ?? false,
    featured: overrides.featured ?? false,
    merges: overrides.merges ?? {
      name: [rowNum, rowNum],
      type: [rowNum, rowNum],
      note: [rowNum, rowNum],
      visible: [rowNum, rowNum],
    },
    rowHash: overrides.rowHash ?? `hash-${overrides.stt ?? 1}`,
  };
}

describe('parseEditablePrice', () => {
  it('parses formatted or plain VND numbers cleanly', () => {
    expect(parseEditablePrice('250.000')).toEqual({
      kind: 'number',
      num: 250000,
      comparable: '250000',
      preview: '250.000 đ',
    });
    expect(parseEditablePrice('45000')).toEqual({
      kind: 'number',
      num: 45000,
      comparable: '45000',
      preview: '45.000 đ',
    });
  });

  it('keeps contact text and empty values intact', () => {
    expect(parseEditablePrice('Liên hệ')).toEqual({
      kind: 'text',
      num: null,
      comparable: 'Liên hệ',
      preview: 'Liên hệ',
    });
    expect(parseEditablePrice('   ')).toEqual({
      kind: 'empty',
      num: null,
      comparable: '',
      preview: 'Chưa nhập giá',
    });
  });
});

describe('groupPricingSheetRows', () => {
  it('groups rows by name merge span and flags shared type/note spans', () => {
    const rows = [
      makeRow({
        row: 22,
        stt: 15,
        name: 'Google One 1TB',
        duration: '6 THÁNG',
        merges: { name: [22, 23], type: [22, 25], note: [22, 25], visible: [22, 23] },
      }),
      makeRow({
        row: 23,
        stt: 16,
        name: 'Google One 1TB',
        duration: '12 THÁNG',
        merges: { name: [22, 23], type: [22, 25], note: [22, 25], visible: [22, 23] },
      }),
      makeRow({
        row: 24,
        stt: 17,
        name: 'Google One 2TB',
        duration: '6 THÁNG',
        merges: { name: [24, 25], type: [22, 25], note: [22, 25], visible: [24, 25] },
      }),
      makeRow({
        row: 25,
        stt: 18,
        name: 'Google One 2TB',
        duration: '12 THÁNG',
        merges: { name: [24, 25], type: [22, 25], note: [22, 25], visible: [24, 25] },
      }),
    ];

    const groups = groupPricingSheetRows(rows);
    expect(groups).toHaveLength(2);
    expect(groups[0].variants).toHaveLength(2);
    expect(groups[0].sharedType).toBe(true);
    expect(groups[0].sharedNote).toBe(true);
    expect(groups[1].name).toBe('Google One 2TB');
  });
});

describe('computeDraftUpdates', () => {
  it('ignores equivalent formatting changes and returns only real diffs', () => {
    const rows = [
      makeRow({ stt: 1, row: 8, price: 45000, priceText: '45000' }),
      makeRow({ stt: 2, row: 9, price: 135000, priceText: '135000' }),
    ];

    const res = computeDraftUpdates(rows, {
      1: { priceText: '45.000' }, // same numeric value -> no-op
      2: { priceText: '140.000', showSavings: true },
    });

    expect(res.dirtyRowCount).toBe(1);
    expect(res.dirtyFieldCount).toBe(2);
    expect(res.updates[0]).toEqual({
      stt: 2,
      row: 9,
      expectedHash: 'hash-2',
      patch: { priceText: '140.000', showSavings: true },
    });
  });
});

describe('computeDraftSavingsPreview', () => {
  it('compares against lowest visible duration in the same product card', () => {
    const v6 = makeRow({ stt: 8, duration: '6 THÁNG', price: 450000, priceText: '450000' });
    const v12 = makeRow({ stt: 9, duration: '12 THÁNG', price: 650000, priceText: '650000' });

    const info = computeDraftSavingsPreview(v12, [v6, v12]);
    expect(info).toEqual({
      months: 12,
      perMonth: 54167,
      savedPct: 28,
      savedAmount: 250000,
    });
  });
});
