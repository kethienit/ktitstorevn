import type { RemoteFeatureStatus } from '../../../../lib/remoteConfig';
import type { ToolCategoryId, ToolDefinition } from '../../../../registry/tools';
import type { FeatureSheetItem, FeatureUpdatePayload } from '../types';

export const FEATURE_BADGE_PRESETS = ['Nổi bật', 'Phổ biến', 'Mới'] as const;

export const FEATURE_STATUS_OPTIONS: Array<{
  value: RemoteFeatureStatus;
  label: string;
  shortLabel: string;
  badgeClass: string;
}> = [
  {
    value: 'active',
    label: 'Hiển thị (Đang bật)',
    shortLabel: 'Đang bật',
    badgeClass:
      'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-400/40 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  {
    value: 'hidden',
    label: 'Đang ẩn',
    shortLabel: 'Đang ẩn',
    badgeClass:
      'border-slate-300 bg-slate-100 text-slate-600 dark:border-white/15 dark:bg-white/10 dark:text-zinc-300',
  },
  {
    value: 'maintenance',
    label: 'Bảo trì',
    shortLabel: 'Bảo trì',
    badgeClass:
      'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-400/40 dark:bg-amber-500/15 dark:text-amber-300',
  },
  {
    value: 'coming_soon',
    label: 'Sắp ra mắt',
    shortLabel: 'Sắp ra mắt',
    badgeClass:
      'border-violet-300 bg-violet-50 text-violet-700 dark:border-violet-400/40 dark:bg-violet-500/15 dark:text-violet-300',
  },
];

export interface FeatureDraft {
  status: RemoteFeatureStatus;
  badge: string;
  order: number | null;
  notice: string;
}

export interface FeatureMergedRow {
  row: number | null;
  slug: string;
  title: string;
  shortTitle: string;
  category: ToolCategoryId | null;
  accent: string;
  defaultBadge?: string;
  status: RemoteFeatureStatus;
  badge: string;
  order: number | null;
  notice: string;
  existsOnSheet: boolean;
  existsInCode: boolean;
  baseIndex: number;
}

function defaultRemoteStatus(tool: ToolDefinition): RemoteFeatureStatus {
  return tool.status === 'ready' ? 'active' : 'coming_soon';
}

export function normalizeOrderValue(raw: string | number | null | undefined): number | null {
  if (raw === '' || raw === null || raw === undefined) return null;
  const num = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.min(9999, Math.round(num));
}

export function buildMergedFeatureRows(
  sheetItems: readonly FeatureSheetItem[],
  tools: readonly ToolDefinition[],
): FeatureMergedRow[] {
  const sheetBySlug = new Map<string, FeatureSheetItem>();
  for (const item of sheetItems) {
    const slug = item.slug.trim().toLowerCase();
    if (slug && !sheetBySlug.has(slug)) {
      sheetBySlug.set(slug, item);
    }
  }

  const seenSlugs = new Set<string>();
  const rows: FeatureMergedRow[] = [];

  tools.forEach((tool, idx) => {
    const slug = tool.slug.trim().toLowerCase();
    seenSlugs.add(slug);
    const sheetRow = sheetBySlug.get(slug);
    rows.push({
      row: sheetRow?.row ?? null,
      slug,
      title: tool.title,
      shortTitle: tool.shortTitle,
      category: tool.category,
      accent: tool.accent,
      defaultBadge: tool.badge,
      status: sheetRow?.status ?? defaultRemoteStatus(tool),
      badge: sheetRow?.badge ?? '',
      order: sheetRow?.order ?? null,
      notice: sheetRow?.notice ?? '',
      existsOnSheet: Boolean(sheetRow),
      existsInCode: true,
      baseIndex: idx,
    });
  });

  // Giữ cả các dòng chỉ có trên Sheet (nếu admin tự thêm slug mới)
  sheetItems.forEach((sheetRow, idx) => {
    const slug = sheetRow.slug.trim().toLowerCase();
    if (!slug || seenSlugs.has(slug)) return;
    seenSlugs.add(slug);
    rows.push({
      row: sheetRow.row,
      slug,
      title: slug,
      shortTitle: slug,
      category: null,
      accent: '#64748B',
      defaultBadge: undefined,
      status: sheetRow.status,
      badge: sheetRow.badge,
      order: sheetRow.order,
      notice: sheetRow.notice,
      existsOnSheet: true,
      existsInCode: false,
      baseIndex: tools.length + idx,
    });
  });

  rows.sort((a, b) => {
    const ordA = a.order ?? 1000 + a.baseIndex;
    const ordB = b.order ?? 1000 + b.baseIndex;
    if (ordA !== ordB) return ordA - ordB;
    const rowA = a.row ?? 9999;
    const rowB = b.row ?? 9999;
    if (rowA !== rowB) return rowA - rowB;
    return a.baseIndex - b.baseIndex;
  });

  return rows;
}

export function getEffectiveFeatureDraft(
  base: FeatureMergedRow,
  drafts: Record<string, FeatureDraft>,
): FeatureDraft {
  const d = drafts[base.slug];
  if (d) return d;
  return {
    status: base.status,
    badge: base.badge,
    order: base.order,
    notice: base.notice,
  };
}

export function isFeatureRowDirty(
  base: FeatureMergedRow,
  draft: FeatureDraft | undefined,
): boolean {
  if (!draft) return false;
  return (
    draft.status !== base.status ||
    draft.badge.trim() !== base.badge.trim() ||
    draft.order !== base.order ||
    draft.notice.trim() !== base.notice.trim()
  );
}

export function computePendingFeatureUpdates(
  baseRows: readonly FeatureMergedRow[],
  drafts: Record<string, FeatureDraft>,
): FeatureUpdatePayload[] {
  const out: FeatureUpdatePayload[] = [];
  for (const base of baseRows) {
    const draft = drafts[base.slug];
    if (!draft || !isFeatureRowDirty(base, draft)) continue;
    out.push({
      slug: base.slug,
      status: draft.status,
      badge: draft.badge.trim(),
      order: draft.order,
      notice: draft.notice.trim(),
      ...(!base.existsOnSheet ? { createIfMissing: true } : {}),
    });
  }
  return out;
}

/**
 * Sắp xếp danh sách hiển thị theo thứ tự hiệu lực (ưu tiên order mới nhất khi bấm ↑/↓).
 */
export function sortFeatureRowsByEffectiveOrder(
  baseRows: readonly FeatureMergedRow[],
  drafts: Record<string, FeatureDraft>,
): FeatureMergedRow[] {
  const indexed = baseRows.map((row, idx) => {
    const eff = getEffectiveFeatureDraft(row, drafts);
    return {
      row,
      effOrder: eff.order ?? 1000 + idx,
      idx,
    };
  });
  indexed.sort((a, b) => (a.effOrder !== b.effOrder ? a.effOrder - b.effOrder : a.idx - b.idx));
  return indexed.map((x) => x.row);
}

/**
 * Di chuyển 1 công cụ lên/xuống 1 bậc trong danh sách hiện hành.
 * - Nếu 2 mục kề nhau có `order` phân biệt: chỉ hoán đổi `order` của đúng 2 mục đó (diff gọn nhất).
 * - Nếu có trùng `order` (VD: cả 2 đều 14) hoặc thiếu `order`: chuẩn hóa lại 1..N rồi hoán đổi để luôn đổi vị trí rõ ràng.
 */
export function moveFeatureOrder(
  baseRows: readonly FeatureMergedRow[],
  drafts: Record<string, FeatureDraft>,
  slug: string,
  direction: 'up' | 'down',
): Record<string, FeatureDraft> {
  const ordered = sortFeatureRowsByEffectiveOrder(baseRows, drafts);
  const idx = ordered.findIndex((r) => r.slug === slug);
  if (idx === -1) return drafts;
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= ordered.length) return drafts;

  const curRow = ordered[idx];
  const neighborRow = ordered[swapIdx];
  const curDraft = getEffectiveFeatureDraft(curRow, drafts);
  const neighborDraft = getEffectiveFeatureDraft(neighborRow, drafts);

  if (
    curDraft.order !== null &&
    neighborDraft.order !== null &&
    curDraft.order !== neighborDraft.order
  ) {
    return {
      ...drafts,
      [curRow.slug]: { ...curDraft, order: neighborDraft.order },
      [neighborRow.slug]: { ...neighborDraft, order: curDraft.order },
    };
  }

  // Chuẩn hóa 1..N sau khi đổi chỗ
  const nextList = [...ordered];
  nextList[idx] = neighborRow;
  nextList[swapIdx] = curRow;

  const nextDrafts: Record<string, FeatureDraft> = { ...drafts };
  nextList.forEach((item, pos) => {
    const eff = getEffectiveFeatureDraft(item, drafts);
    const targetOrder = pos + 1;
    if (eff.order !== targetOrder || nextDrafts[item.slug]) {
      nextDrafts[item.slug] = { ...eff, order: targetOrder };
    }
  });
  return nextDrafts;
}

/**
 * Đánh số lại toàn bộ thứ tự 1 -> N gọn gàng (loại bỏ số trùng / khoảng trống).
 */
export function renumberFeatureOrders(
  baseRows: readonly FeatureMergedRow[],
  drafts: Record<string, FeatureDraft>,
): Record<string, FeatureDraft> {
  const ordered = sortFeatureRowsByEffectiveOrder(baseRows, drafts);
  const nextDrafts: Record<string, FeatureDraft> = { ...drafts };
  ordered.forEach((item, pos) => {
    const eff = getEffectiveFeatureDraft(item, drafts);
    const targetOrder = pos + 1;
    if (eff.order !== targetOrder) {
      nextDrafts[item.slug] = { ...eff, order: targetOrder };
    }
  });
  return nextDrafts;
}
