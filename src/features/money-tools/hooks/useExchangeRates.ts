import { useCallback, useEffect, useState } from 'react';
import { FALLBACK_USD_RATES } from '../data/currencies';

const API_URL = 'https://open.er-api.com/v6/latest/USD';
const CACHE_KEY = 'ktit:fx-rates:v1';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 giờ

interface CachedRates {
  rates: Record<string, number>;
  fetchedAt: number;
}

export interface ExchangeRatesState {
  rates: Record<string, number>;
  source: 'fallback' | 'cache' | 'live';
  updatedAt: number | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

function readCache(): CachedRates | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedRates;
    if (parsed && parsed.rates && typeof parsed.fetchedAt === 'number' && parsed.rates.VND) {
      return parsed;
    }
  } catch {
    /* bỏ qua */
  }
  return null;
}

export function useExchangeRates(): ExchangeRatesState {
  const [rates, setRates] = useState<Record<string, number>>(() => readCache()?.rates ?? FALLBACK_USD_RATES);
  const [source, setSource] = useState<'fallback' | 'cache' | 'live'>(() => (readCache() ? 'cache' : 'fallback'));
  const [updatedAt, setUpdatedAt] = useState<number | null>(() => readCache()?.fetchedAt ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchLive = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(API_URL, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { result?: string; rates?: Record<string, number> };
      if (json.result !== 'success' || !json.rates?.VND) {
        throw new Error('Dữ liệu tỷ giá không hợp lệ');
      }
      const now = Date.now();
      const merged = { ...FALLBACK_USD_RATES, ...json.rates };
      setRates(merged);
      setSource('live');
      setUpdatedAt(now);
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({ rates: merged, fetchedAt: now }));
      } catch {
        /* bỏ qua */
      }
    } catch {
      setError('Không thể kết nối máy chủ tỷ giá');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const cached = readCache();
    const isFresh = cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS;
    if (!isFresh) {
      void fetchLive();
    }
  }, [fetchLive]);

  const refresh = useCallback(() => {
    void fetchLive();
  }, [fetchLive]);

  return { rates, source, updatedAt, loading, error, refresh };
}
