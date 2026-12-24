import { classifyProductCategory } from '../../../../data/products';
import { formatInt } from '../../../../lib/format';
import {
  detectBrandVisual,
  parseDurationMonths,
  type PlanSavingsInfo,
} from '../../../pricing/lib/pricingGroups';
import type {
  PricingBatchUpdateItem,
  PricingProductGroup,
  PricingRowPatch,
  PricingSheetRow,
} from '../types';

export interface ParsedEditablePrice {
  kind: 'empty' | 'number' | 'text';
  num: number | null;
  comparable: string;
  preview: string;
}

/**
 * Chuẩn hóa ô giá người dùng nhập trong Admin Panel:
 * - "250000" / "250.000" / "250 000" -> number 250000, preview "250.000 đ"
 * - "Liên hệ" / "Liên hệ tư vấn" -> text, preview nguyên văn
 * - "" -> empty, preview "Chưa nhập giá"
 */
export function parseEditablePrice(raw: string): ParsedEditablePrice {
  const s = raw.trim();
  if (!s) {
    return { kind: 'empty', num: null, comparable: '', preview: 'Chưa nhập giá' };
  }
  if (/liên hệ|lien he|inbox|báo giá|bao gia/i.test(s)) {
    return { kind: 'text', num: null, comparable: s, preview: s };
  }
  if (/^[\d.,\s]+$/.test(s)) {
    const digits = s.replace(/[^\d]/g, '');
    if (digits.length > 0) {
      const n = Math.round(Number(digits));
      if (Number.isFinite(n) && n > 0) {
        return {
          kind: 'number',
          num: n,
          comparable: String(n),
          preview: `${formatInt(n)} đ`,
        };
      }
    }
  }
  return { kind: 'text', num: null, comparable: s, preview: s };
}

/**
 * Gom danh sách dòng từ tab `Bảng Giá` thành từng cụm sản phẩm 1:1 theo vùng gộp cột Tên (B).
 */
export function groupPricingSheetRows(rows: PricingSheetRow[]): PricingProductGroup[] {
  const groups: PricingProductGroup[] = [];
  const map = new Map<string, PricingProductGroup>();

  for (const r of rows) {
    const nameSpan = r.merges.name;
    const key = `${nameSpan[0]}-${nameSpan[1]}`;
    const existing = map.get(key);
    if (existing) {
      existing.variants.push(r);
      continue;
    }

    const category = classifyProductCategory(r.name);
    const brand = detectBrandVisual(r.name, category);
    const sharedType = r.merges.type[0] < nameSpan[0] || r.merges.type[1] > nameSpan[1];
    const sharedNote = r.merges.note[0] < nameSpan[0] || r.merges.note[1] > nameSpan[1];

    const group: PricingProductGroup = {
      id: key,
      name: r.name,
      type: r.type,
      note: r.note,
      visible: r.visible,
      category,
      brand,
      nameSpan,
      typeSpan: r.merges.type,
      noteSpan: r.merges.note,
      visibleSpan: r.merges.visible,
      sharedType,
      sharedNote,
      variants: [r],
    };
    map.set(key, group);
    groups.push(group);
  }

  return groups;
}

/**
 * Trộn giá trị gốc của 1 dòng với bản nháp người dùng đang sửa.
 */
export function resolveDraftRow(
  row: PricingSheetRow,
  draft?: PricingRowPatch,
): PricingSheetRow {
  if (!draft) return row;
  const priceText = draft.priceText !== undefined ? draft.priceText : row.priceText;
  const parsedPrice = parseEditablePrice(priceText);
  return {
    ...row,
    name: draft.name !== undefined ? draft.name : row.name,
    type: draft.type !== undefined ? draft.type : row.type,
    duration: draft.duration !== undefined ? draft.duration : row.duration,
    priceText,
    price: parsedPrice.num,
    warranty: draft.warranty !== undefined ? draft.warranty : row.warranty,
    note: draft.note !== undefined ? draft.note : row.note,
    visible: draft.visible !== undefined ? draft.visible : row.visible,
    showSavings: draft.showSavings !== undefined ? draft.showSavings : row.showSavings,
    featured: draft.featured !== undefined ? draft.featured : row.featured,
  };
}

/**
 * Lọc ra đúng các thay đổi thực sự khác với dữ liệu đang có trên Google Sheet.
 */
export function computeDraftUpdates(
  rows: PricingSheetRow[],
  drafts: Record<number, PricingRowPatch>,
): {
  updates: PricingBatchUpdateItem[];
  dirtyRowCount: number;
  dirtyFieldCount: number;
} {
  const updates: PricingBatchUpdateItem[] = [];
  let dirtyFieldCount = 0;

  for (const row of rows) {
    const rawDraft = drafts[row.stt];
    if (!rawDraft) continue;

    const cleanPatch: PricingRowPatch = {};

    if (rawDraft.name !== undefined && rawDraft.name.trim() !== row.name.trim()) {
      cleanPatch.name = rawDraft.name.trim();
      dirtyFieldCount++;
    }
    if (rawDraft.type !== undefined && rawDraft.type.trim() !== row.type.trim()) {
      cleanPatch.type = rawDraft.type.trim();
      dirtyFieldCount++;
    }
    if (rawDraft.duration !== undefined && rawDraft.duration.trim() !== row.duration.trim()) {
      cleanPatch.duration = rawDraft.duration.trim();
      dirtyFieldCount++;
    }
    if (rawDraft.priceText !== undefined) {
      const oldComp = row.price !== null ? String(row.price) : row.priceText.trim();
      const newComp = parseEditablePrice(rawDraft.priceText).comparable;
      if (newComp !== oldComp) {
        cleanPatch.priceText = rawDraft.priceText.trim();
        dirtyFieldCount++;
      }
    }
    if (rawDraft.warranty !== undefined && rawDraft.warranty.trim() !== row.warranty.trim()) {
      cleanPatch.warranty = rawDraft.warranty.trim();
      dirtyFieldCount++;
    }
    if (rawDraft.note !== undefined && rawDraft.note.trim() !== row.note.trim()) {
      cleanPatch.note = rawDraft.note.trim();
      dirtyFieldCount++;
    }
    if (rawDraft.visible !== undefined && rawDraft.visible !== row.visible) {
      cleanPatch.visible = rawDraft.visible;
      dirtyFieldCount++;
    }
    if (rawDraft.showSavings !== undefined && rawDraft.showSavings !== row.showSavings) {
      cleanPatch.showSavings = rawDraft.showSavings;
      dirtyFieldCount++;
    }
    if (rawDraft.featured !== undefined && rawDraft.featured !== row.featured) {
      cleanPatch.featured = rawDraft.featured;
      dirtyFieldCount++;
    }

    if (Object.keys(cleanPatch).length > 0) {
      updates.push({
        stt: row.stt,
        row: row.row,
        expectedHash: row.rowHash,
        patch: cleanPatch,
      });
    }
  }

  return {
    updates,
    dirtyRowCount: updates.length,
    dirtyFieldCount,
  };
}

/**
 * Xem trước ~Xđ/tháng & Tiết kiệm X% trực tiếp trên bản nháp (đồng bộ 100% logic với /bang-gia).
 */
export function computeDraftSavingsPreview(
  target: PricingSheetRow,
  groupVariants: PricingSheetRow[],
): PlanSavingsInfo | null {
  if (target.price === null || target.price <= 0) return null;
  const months = parseDurationMonths(target.duration);
  if (months === null || months <= 1) return null;

  const perMonth = Math.round(target.price / months);

  let baselineMonths: number | null = null;
  let baselinePerMonth: number | null = null;

  for (const v of groupVariants) {
    if (v.price === null || v.price <= 0) continue;
    const m = parseDurationMonths(v.duration);
    if (m === null || m < 1) continue;
    const pm = v.price / m;
    if (baselineMonths === null || m < baselineMonths) {
      baselineMonths = m;
      baselinePerMonth = pm;
    } else if (m === baselineMonths && baselinePerMonth !== null && pm < baselinePerMonth) {
      baselinePerMonth = pm;
    }
  }

  let savedPct = 0;
  let savedAmount = 0;
  if (baselineMonths !== null && baselinePerMonth !== null && months > baselineMonths) {
    const expectedTotal = Math.round(baselinePerMonth * months);
    const diff = expectedTotal - target.price;
    const rawPct = Math.round((1 - target.price / months / baselinePerMonth) * 100);
    if (diff > 0 && rawPct >= 2 && rawPct < 90) {
      savedPct = rawPct;
      savedAmount = diff;
    }
  }

  return { months, perMonth, savedPct, savedAmount };
}
