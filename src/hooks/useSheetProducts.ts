import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { FALLBACK_NOTICE, FALLBACK_PRODUCTS, type DigitalProduct } from '../data/products';
import { SITE_CONFIG } from '../data/siteConfig';
import { fetchGoogleSheetPricing } from '../lib/googleSheetPricing';
import { getCurrentPricingSheetUrl } from './useRemoteConfig';

const CACHE_KEY = 'ktit:sheet-pricing:v4';

export interface SheetStoreState {
  products: DigitalProduct[];
  notice: string;
  source: 'fallback' | 'cache' | 'live';
  syncing: boolean;
  lastSyncedAt: number | null;
  error: string | null;
}

function loadInitialState(): SheetStoreState {
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          products?: DigitalProduct[];
          notice?: string;
          timestamp?: number;
        };
        if (Array.isArray(parsed.products) && parsed.products.length > 0) {
          return {
            products: parsed.products,
            notice: parsed.notice || FALLBACK_NOTICE,
            source: 'cache',
            syncing: false,
            lastSyncedAt: parsed.timestamp ?? null,
            error: null,
          };
        }
      }
    } catch {
      /* bỏ qua lỗi đọc cache */
    }
  }

  return {
    products: FALLBACK_PRODUCTS,
    notice: FALLBACK_NOTICE,
    source: 'fallback',
    syncing: false,
    lastSyncedAt: null,
    error: null,
  };
}

let state: SheetStoreState = loadInitialState();
const listeners = new Set<() => void>();
let inflight: Promise<void> | null = null;
let initialized = false;

function emit() {
  listeners.forEach((fn) => fn());
}

function setState(patch: Partial<SheetStoreState>) {
  state = { ...state, ...patch };
  emit();
}

export function clearSheetProductsCache(): void {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(CACHE_KEY);
    } catch {
      /* bỏ qua */
    }
  }
  initialized = false;
}

export async function refreshSheetPricing(): Promise<void> {
  const sheetUrl = getCurrentPricingSheetUrl();
  if (!sheetUrl) return;
  if (inflight) return inflight;

  setState({ syncing: true, error: null });
  inflight = fetchGoogleSheetPricing(sheetUrl)
    .then((payload) => {
      const now = Date.now();
      setState({
        products: payload.products,
        notice: payload.notice,
        source: 'live',
        syncing: false,
        lastSyncedAt: now,
        error: null,
      });
      try {
        localStorage.setItem(
          CACHE_KEY,
          JSON.stringify({
            products: payload.products,
            notice: payload.notice,
            timestamp: now,
          }),
        );
      } catch {
        /* bỏ qua nếu đầy bộ nhớ */
      }
    })
    .catch((err: unknown) => {
      setState({
        syncing: false,
        error: err instanceof Error ? err.message : 'Không thể kết nối tới Google Sheet.',
      });
    })
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return state;
}

export function useSheetProducts() {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    if (!initialized) {
      initialized = true;
      void refreshSheetPricing();
    }

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshSheetPricing();
      }
    }, SITE_CONFIG.pricingRefreshIntervalMs);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        const age = state.lastSyncedAt ? Date.now() - state.lastSyncedAt : Infinity;
        if (age > 20_000) void refreshSheetPricing();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const refresh = useCallback(() => {
    void refreshSheetPricing();
  }, []);

  return { ...snap, refresh };
}
