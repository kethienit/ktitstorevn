import type { ProductCategoryId } from '../../../data/products';
import type { RemoteFeatureStatus } from '../../../lib/remoteConfig';
import type { BrandVisual } from '../../pricing/lib/pricingGroups';

export interface PricingMergeSpans {
  name: [number, number];
  type: [number, number];
  note: [number, number];
  visible: [number, number];
}

export interface PricingSheetRow {
  row: number;
  stt: number;
  name: string;
  type: string;
  duration: string;
  price: number | null;
  priceText: string;
  warranty: string;
  note: string;
  visible: boolean;
  showSavings: boolean;
  featured: boolean;
  merges: PricingMergeSpans;
  rowHash: string;
}

export interface PricingRowPatch {
  name?: string;
  type?: string;
  duration?: string;
  priceText?: string;
  warranty?: string;
  note?: string;
  visible?: boolean;
  showSavings?: boolean;
  featured?: boolean;
}

export interface PricingBatchUpdateItem {
  stt: number;
  row: number;
  expectedHash: string;
  patch: PricingRowPatch;
}

export interface PricingConflictItem {
  stt: number;
  row: number;
  reason: 'HASH_MISMATCH' | 'ROW_NOT_FOUND';
  sheetRow: PricingSheetRow | null;
  attemptedPatch: PricingRowPatch;
}

export interface PricingLogEntry {
  time: string;
  user: string;
  action: string;
  stt: string;
  product: string;
  field: string;
  oldValue: string;
  newValue: string;
}

export interface PricingProductGroup {
  /** Khóa duy nhất theo vùng ô gộp cột Tên trên Sheet (VD: "22-23") */
  id: string;
  name: string;
  type: string;
  note: string;
  visible: boolean;
  category: ProductCategoryId;
  brand: BrandVisual;
  nameSpan: [number, number];
  typeSpan: [number, number];
  noteSpan: [number, number];
  visibleSpan: [number, number];
  /** Cột Loại đang gộp chung với sản phẩm khác liền kề trên Sheet */
  sharedType: boolean;
  /** Cột Ghi chú đang gộp chung với sản phẩm khác liền kề trên Sheet */
  sharedNote: boolean;
  variants: PricingSheetRow[];
}

export interface NewProductVariantInput {
  duration: string;
  priceText: string;
  warranty: string;
  showSavings: boolean;
  featured?: boolean;
}

export interface ConfigSheetItem {
  row: number;
  key: string;
  value: string;
  isBoolean: boolean;
  description: string;
}

export interface FeatureSheetItem {
  row: number | null;
  slug: string;
  status: RemoteFeatureStatus;
  badge: string;
  order: number | null;
  notice: string;
}

export interface FeatureUpdatePayload {
  slug: string;
  status: RemoteFeatureStatus;
  badge: string;
  order: number | null;
  notice: string;
  createIfMissing?: boolean;
}
