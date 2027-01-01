import type { RemoteConfigMap, RemoteFeatureOverride } from './remoteConfig';

export const SERVER_PROXY_SENTINEL = 'server-proxy';

export interface PublicPricingRow {
  stt: number;
  name: string;
  type: string;
  duration: string;
  price: string | number | null;
  priceText?: string;
  warranty: string;
  note: string;
  showSavings?: boolean;
  featured?: boolean;
}

export interface PublicDataPayload {
  ok: boolean;
  pricing: {
    products: PublicPricingRow[];
    notice?: string;
  };
  features: Record<string, RemoteFeatureOverride>;
  config: RemoteConfigMap;
  syncedAt?: number;
  serverProxyReady?: boolean;
}

const CLIENT_TTL_MS = 15_000;

let cachedPayload: PublicDataPayload | null = null;
let cachedAt = 0;
let inflight: Promise<PublicDataPayload | null> | null = null;

/**
 * Tải gói dữ liệu công khai từ Vercel Edge Cache (`/api/public-data`).
 * - Gom các lời gọi đồng thời (useRemoteConfig + useSheetProducts) thành đúng 1 HTTP request.
 * - Trả về `null` nếu môi trường chưa cấu hình `APPS_SCRIPT_URL` (để Frontend tự fallback sang `gviz/tq`).
 */
export async function fetchPublicData(options?: {
  force?: boolean;
  signal?: AbortSignal;
}): Promise<PublicDataPayload | null> {
  const force = Boolean(options?.force);
  if (!force && cachedPayload && Date.now() - cachedAt < CLIENT_TTL_MS) {
    return cachedPayload;
  }

  if (!force && inflight) {
    return inflight;
  }

  const req = (async (): Promise<PublicDataPayload | null> => {
    try {
      const url = force ? '/api/public-data?nocache=1' : '/api/public-data';
      const res = await fetch(url, {
        method: 'GET',
        cache: force ? 'no-store' : 'default',
        signal: options?.signal,
      });
      if (!res.ok) {
        return null;
      }
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        return null;
      }
      const data = (await res.json()) as PublicDataPayload;
      if (!data || !data.ok || !data.pricing || !Array.isArray(data.pricing.products)) {
        return null;
      }
      cachedPayload = data;
      cachedAt = Date.now();
      return data;
    } catch {
      return null;
    }
  })();

  if (!force) {
    inflight = req;
    void req.finally(() => {
      if (inflight === req) {
        inflight = null;
      }
    });
  }
  return req;
}

export function clearPublicDataClientCache(): void {
  cachedPayload = null;
  cachedAt = 0;
}
