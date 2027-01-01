import { postAppsScript, sanitizeAppsScriptUrl } from '../../lib/adminApi';
import type { VaultAccountInput, VaultAccountRecord, VaultTabName } from '../types';

interface VaultListResponse {
  ok: boolean;
  code?: string;
  error?: string;
  items: VaultAccountRecord[];
  fetchedAt: number;
}

interface VaultMutationResponse {
  ok: boolean;
  code?: string;
  error?: string;
  row?: number;
}

let inFlightVaultKey: string | null = null;
let inFlightVaultPromise: Promise<{ items: VaultAccountRecord[]; fetchedAt: number }> | null = null;

export async function vaultListAccounts(
  apiUrl: string,
  token: string,
): Promise<{ items: VaultAccountRecord[]; fetchedAt: number }> {
  const key = `${sanitizeAppsScriptUrl(apiUrl)}::vault::${token}`;
  if (inFlightVaultPromise && inFlightVaultKey === key) {
    return inFlightVaultPromise;
  }

  inFlightVaultKey = key;
  inFlightVaultPromise = (async () => {
    try {
      const data = await postAppsScript<VaultListResponse>(apiUrl, {
        action: 'vaultList',
        token,
      });
      return {
        items: data.items ?? [],
        fetchedAt: data.fetchedAt ?? Date.now(),
      };
    } finally {
      inFlightVaultKey = null;
      inFlightVaultPromise = null;
    }
  })();

  return inFlightVaultPromise;
}

export async function vaultAddAccount(
  apiUrl: string,
  token: string,
  payload: VaultAccountInput,
): Promise<{ row?: number }> {
  const res = await postAppsScript<VaultMutationResponse>(apiUrl, {
    action: 'vaultAdd',
    token,
    ...payload,
  });
  return { row: res.row };
}

export async function vaultUpdateAccount(
  apiUrl: string,
  token: string,
  payload: VaultAccountInput & {
    row: number;
    expectedEmail?: string;
    expectedName?: string;
  },
): Promise<void> {
  await postAppsScript<VaultMutationResponse>(apiUrl, {
    action: 'vaultUpdate',
    token,
    ...payload,
  });
}

export async function vaultDeleteAccount(
  apiUrl: string,
  token: string,
  payload: {
    tab: VaultTabName;
    row: number;
    expectedEmail?: string;
    expectedName?: string;
  },
): Promise<void> {
  await postAppsScript<VaultMutationResponse>(apiUrl, {
    action: 'vaultDelete',
    token,
    ...payload,
  });
}
