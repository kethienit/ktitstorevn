import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { SITE_CONFIG } from '../data/siteConfig';
import { clearPublicDataClientCache } from '../lib/publicDataApi';
import {
  fetchRemoteConfigFromSheet,
  mergeSiteConfig,
  mergeToolsWithRemoteConfig,
  type RemoteConfigMap,
  type RemoteFeatureOverride,
} from '../lib/remoteConfig';
import { TOOLS } from '../registry/tools';

const CACHE_KEY = 'ktit:remote-config:v5';

interface RemoteStoreState {
  features: Record<string, RemoteFeatureOverride>;
  config: RemoteConfigMap;
  source: 'fallback' | 'cache' | 'live';
  syncing: boolean;
  lastSyncedAt: number | null;
  error: string | null;
}

function loadInitialState(): RemoteStoreState {
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          features?: Record<string, RemoteFeatureOverride>;
          config?: RemoteConfigMap;
          timestamp?: number;
        };
        if (parsed && typeof parsed === 'object') {
          return {
            features: parsed.features ?? {},
            config: parsed.config ?? {},
            source: 'cache',
            syncing: false,
            lastSyncedAt: parsed.timestamp ?? null,
            error: null,
          };
        }
      }
    } catch {
      // ignore corrupted cache
    }
  }

  return {
    features: {},
    config: {},
    source: 'fallback',
    syncing: false,
    lastSyncedAt: null,
    error: null,
  };
}

let state: RemoteStoreState = loadInitialState();
const listeners = new Set<() => void>();
let inflight: Promise<void> | null = null;
let initialized = false;

function emit() {
  listeners.forEach((fn) => fn());
}

function setState(patch: Partial<RemoteStoreState>) {
  state = { ...state, ...patch };
  emit();
}

export async function refreshRemoteConfig(force = false): Promise<void> {
  if (!SITE_CONFIG.remoteConfigSheetUrl) return;
  if (inflight) return inflight;

  if (!force && state.lastSyncedAt) {
    const age = Date.now() - state.lastSyncedAt;
    if (age < SITE_CONFIG.remoteConfigTtlMs && state.source === 'live') {
      return;
    }
  }

  setState({ syncing: true, error: null });
  if (force) {
    clearPublicDataClientCache();
  }
  inflight = fetchRemoteConfigFromSheet(SITE_CONFIG.remoteConfigSheetUrl, force)
    .then((payload) => {
      const now = Date.now();
      setState({
        features: payload.features,
        config: payload.config,
        source: 'live',
        syncing: false,
        lastSyncedAt: now,
        error: null,
      });
      try {
        localStorage.setItem(
          CACHE_KEY,
          JSON.stringify({
            features: payload.features,
            config: payload.config,
            timestamp: now,
          }),
        );
      } catch {
        // ignore quota errors
      }
    })
    .catch((err: unknown) => {
      setState({
        syncing: false,
        error: err instanceof Error ? err.message : 'Không thể tải cấu hình từ Google Sheet.',
      });
    })
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

export function getCurrentPricingSheetUrl(): string {
  return mergeSiteConfig(SITE_CONFIG, state.config).pricingSheetUrl;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return state;
}

export function useRemoteConfig() {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    if (!initialized) {
      initialized = true;
      const params =
        typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      const forceFromUrl = params?.get('refresh_config') === '1';
      void refreshRemoteConfig(forceFromUrl || snap.source !== 'live');
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        const age = state.lastSyncedAt ? Date.now() - state.lastSyncedAt : Infinity;
        if (age >= SITE_CONFIG.remoteConfigTtlMs) {
          void refreshRemoteConfig(true);
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [snap.source]);

  const mergedTools = useMemo(
    () => mergeToolsWithRemoteConfig(TOOLS, snap.features, snap.config),
    [snap.features, snap.config],
  );

  const siteConfig = useMemo(
    () => mergeSiteConfig(SITE_CONFIG, snap.config),
    [snap.config],
  );

  const refresh = useCallback(() => {
    void refreshRemoteConfig(true);
  }, []);

  return {
    ...mergedTools,
    siteConfig,
    source: snap.source,
    syncing: snap.syncing,
    lastSyncedAt: snap.lastSyncedAt,
    error: snap.error,
    refresh,
  };
}
