import { useCallback, useEffect, useState } from 'react';
import { SITE_CONFIG } from '../../../data/siteConfig';

export interface SavedBankAccount {
  id: string;
  bankCode: string;
  accountNo: string;
  accountName: string;
  label?: string;
}

const KEY = 'ktit:vietqr-accounts:v1';
const MAX_SAVED = 8;

const DEFAULT_SAMPLE: SavedBankAccount = {
  id: 'ktit-default-bidv',
  bankCode: SITE_CONFIG.payment.bankCode,
  accountNo: SITE_CONFIG.payment.accountNo,
  accountName: SITE_CONFIG.payment.accountName,
  label: 'Mẫu KTIT Store',
};

function load(): SavedBankAccount[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [DEFAULT_SAMPLE];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.slice(0, MAX_SAVED) : [DEFAULT_SAMPLE];
  } catch {
    return [DEFAULT_SAMPLE];
  }
}

export function useSavedAccounts() {
  const [accounts, setAccounts] = useState<SavedBankAccount[]>(load);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(accounts));
    } catch {
      /* bỏ qua */
    }
  }, [accounts]);

  const saveAccount = useCallback((acc: Omit<SavedBankAccount, 'id'>) => {
    setAccounts((prev) => {
      const exists = prev.find(
        (x) => x.bankCode === acc.bankCode && x.accountNo.toUpperCase() === acc.accountNo.toUpperCase(),
      );
      if (exists) {
        return [{ ...exists, accountName: acc.accountName, label: acc.label ?? exists.label }, ...prev.filter((x) => x.id !== exists.id)];
      }
      const next: SavedBankAccount = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        ...acc,
      };
      return [next, ...prev].slice(0, MAX_SAVED);
    });
  }, []);

  const removeAccount = useCallback((id: string) => {
    setAccounts((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const reorderAccounts = useCallback((fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return;
    setAccounts((prev) => {
      if (fromIndex >= prev.length || toIndex >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(fromIndex, 1);
      copy.splice(toIndex, 0, moved);
      return copy;
    });
  }, []);

  return { accounts, saveAccount, removeAccount, reorderAccounts };
}
