import { useCallback, useEffect, useState } from 'react';
import type { FormState } from '../types';

export interface HistoryEntry {
  id: string;
  timestamp: number;
  form: FormState;
  kwh: number;
  total: number;
}

const KEY = 'tsd:history:v1';
const MAX = 5;

/** Khóa so sánh để tránh lưu trùng */
export const formKey = (f: FormState) =>
  JSON.stringify([
    f.mode,
    f.mode === 'moneyToKwh' ? f.amountDigits : f.kwhDigits,
    f.mode === 'moneyToKwh' ? f.vatIncluded : null,
    f.vatPreset,
    f.vatPreset === 'custom' ? f.customVat : '',
    f.households,
    f.tariffId,
  ]);

function load(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function useHistory() {
  const [entries, setEntries] = useState<HistoryEntry[]>(load);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(entries));
    } catch {
      /* bỏ qua */
    }
  }, [entries]);

  const add = useCallback((form: FormState, kwh: number, total: number) => {
    setEntries((prev) => {
      const key = formKey(form);
      const rest = prev.filter((e) => formKey(e.form) !== key);
      const entry: HistoryEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: Date.now(),
        form,
        kwh,
        total,
      };
      return [entry, ...rest].slice(0, MAX);
    });
  }, []);

  const clear = useCallback(() => setEntries([]), []);

  return { entries, add, clear };
}
