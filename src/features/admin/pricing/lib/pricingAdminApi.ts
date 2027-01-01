import { AdminApiError, postAppsScript } from '../../lib/adminApi';
import type {
  ConfigSheetItem,
  FeatureSheetItem,
  FeatureUpdatePayload,
  NewProductVariantInput,
  PricingBatchUpdateItem,
  PricingConflictItem,
  PricingLogEntry,
  PricingSheetRow,
} from '../types';

export interface PriceListResponse {
  ok: true;
  rows: PricingSheetRow[];
  logs: PricingLogEntry[];
  syncedAt: number;
}

export type PriceMutationResult =
  | {
      status: 'ok';
      updatedCount?: number;
      rows: PricingSheetRow[];
      logs: PricingLogEntry[];
      syncedAt: number;
    }
  | {
      status: 'conflict';
      message: string;
      conflicts: PricingConflictItem[];
      rows: PricingSheetRow[];
    };

interface RawConflictData {
  ok?: boolean;
  code?: string;
  error?: string;
  conflicts?: PricingConflictItem[];
  rows?: PricingSheetRow[];
}

function tryExtractConflict(err: unknown): PriceMutationResult | null {
  if (err instanceof AdminApiError && err.code === 'CONFLICT') {
    const data = (err.data ?? {}) as RawConflictData;
    return {
      status: 'conflict',
      message: err.message,
      conflicts: Array.isArray(data.conflicts) ? data.conflicts : [],
      rows: Array.isArray(data.rows) ? data.rows : [],
    };
  }
  return null;
}

export async function adminPriceList(apiUrl: string, token: string): Promise<PriceListResponse> {
  const res = await postAppsScript<PriceListResponse>(apiUrl, {
    action: 'priceList',
    token,
  });
  return {
    ok: true,
    rows: Array.isArray(res.rows) ? res.rows : [],
    logs: Array.isArray(res.logs) ? res.logs : [],
    syncedAt: typeof res.syncedAt === 'number' ? res.syncedAt : Date.now(),
  };
}

export async function adminPriceBatchUpdate(
  apiUrl: string,
  token: string,
  updates: PricingBatchUpdateItem[],
  force = false,
): Promise<PriceMutationResult> {
  try {
    const res = await postAppsScript<PriceListResponse & { updatedCount?: number }>(apiUrl, {
      action: 'priceBatchUpdate',
      token,
      updates,
      force,
    });
    return {
      status: 'ok',
      updatedCount: res.updatedCount ?? updates.length,
      rows: Array.isArray(res.rows) ? res.rows : [],
      logs: Array.isArray(res.logs) ? res.logs : [],
      syncedAt: typeof res.syncedAt === 'number' ? res.syncedAt : Date.now(),
    };
  } catch (err) {
    const conflict = tryExtractConflict(err);
    if (conflict) return conflict;
    throw err;
  }
}

export async function adminPriceAddVariant(
  apiUrl: string,
  token: string,
  payload: {
    stt: number;
    row: number;
    expectedHash: string;
    duration: string;
    priceText: string;
    warranty: string;
    showSavings: boolean;
  },
): Promise<PriceMutationResult> {
  try {
    const res = await postAppsScript<PriceListResponse>(apiUrl, {
      action: 'priceAddVariant',
      token,
      ...payload,
    });
    return {
      status: 'ok',
      rows: Array.isArray(res.rows) ? res.rows : [],
      logs: Array.isArray(res.logs) ? res.logs : [],
      syncedAt: typeof res.syncedAt === 'number' ? res.syncedAt : Date.now(),
    };
  } catch (err) {
    const conflict = tryExtractConflict(err);
    if (conflict) return conflict;
    throw err;
  }
}

export async function adminPriceDeleteVariant(
  apiUrl: string,
  token: string,
  payload: {
    stt: number;
    row: number;
    expectedHash: string;
  },
): Promise<PriceMutationResult> {
  try {
    const res = await postAppsScript<PriceListResponse>(apiUrl, {
      action: 'priceDeleteVariant',
      token,
      ...payload,
    });
    return {
      status: 'ok',
      rows: Array.isArray(res.rows) ? res.rows : [],
      logs: Array.isArray(res.logs) ? res.logs : [],
      syncedAt: typeof res.syncedAt === 'number' ? res.syncedAt : Date.now(),
    };
  } catch (err) {
    const conflict = tryExtractConflict(err);
    if (conflict) return conflict;
    throw err;
  }
}

export async function adminPriceAddProduct(
  apiUrl: string,
  token: string,
  payload: {
    name: string;
    type: string;
    note: string;
    visible: boolean;
    variants: NewProductVariantInput[];
  },
): Promise<PriceListResponse> {
  const res = await postAppsScript<PriceListResponse>(apiUrl, {
    action: 'priceAddProduct',
    token,
    ...payload,
  });
  return {
    ok: true,
    rows: Array.isArray(res.rows) ? res.rows : [],
    logs: Array.isArray(res.logs) ? res.logs : [],
    syncedAt: typeof res.syncedAt === 'number' ? res.syncedAt : Date.now(),
  };
}

export interface ConfigListResponse {
  ok: true;
  items: ConfigSheetItem[];
  features?: FeatureSheetItem[];
  syncedAt: number;
  updatedCount?: number;
}

export interface FeaturesListResponse {
  ok: true;
  items: FeatureSheetItem[];
  syncedAt: number;
  updatedCount?: number;
}

export async function adminConfigList(apiUrl: string, token: string): Promise<ConfigListResponse> {
  const res = await postAppsScript<ConfigListResponse>(apiUrl, {
    action: 'configList',
    token,
  });
  return {
    ok: true,
    items: Array.isArray(res.items) ? res.items : [],
    ...(Array.isArray(res.features) ? { features: res.features } : {}),
    syncedAt: typeof res.syncedAt === 'number' ? res.syncedAt : Date.now(),
  };
}

export async function adminConfigBatchUpdate(
  apiUrl: string,
  token: string,
  updates: Array<{ key: string; value: string }>,
): Promise<ConfigListResponse> {
  const res = await postAppsScript<ConfigListResponse>(apiUrl, {
    action: 'configBatchUpdate',
    token,
    updates,
  });
  return {
    ok: true,
    updatedCount: res.updatedCount ?? updates.length,
    items: Array.isArray(res.items) ? res.items : [],
    syncedAt: typeof res.syncedAt === 'number' ? res.syncedAt : Date.now(),
  };
}

export async function adminFeaturesList(
  apiUrl: string,
  token: string,
): Promise<FeaturesListResponse> {
  const res = await postAppsScript<FeaturesListResponse>(apiUrl, {
    action: 'featuresList',
    token,
  });
  return {
    ok: true,
    items: Array.isArray(res.items) ? res.items : [],
    syncedAt: typeof res.syncedAt === 'number' ? res.syncedAt : Date.now(),
  };
}

export async function adminFeaturesBatchUpdate(
  apiUrl: string,
  token: string,
  updates: FeatureUpdatePayload[],
): Promise<FeaturesListResponse> {
  const res = await postAppsScript<FeaturesListResponse>(apiUrl, {
    action: 'featuresBatchUpdate',
    token,
    updates,
  });
  return {
    ok: true,
    updatedCount: res.updatedCount ?? updates.length,
    items: Array.isArray(res.items) ? res.items : [],
    syncedAt: typeof res.syncedAt === 'number' ? res.syncedAt : Date.now(),
  };
}
