import { useCallback, useEffect, useState } from 'react';
import type { HouseholdPolicy, WaterMode, WaterRegion } from '../lib/waterCalculator';

export interface WaterHistoryEntry {
  id: string;
  timestamp: number;
  region: WaterRegion;
  mode: WaterMode;
  valueDigits: string;
  quotaUnits: number;
  policy: HouseholdPolicy;
  totalM3: number;
  totalPayment: number;
}

const KEY = 'ktit:water-history:v1';
const MAX = 5;

function load(): WaterHistoryEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function useWaterHistory() {
  const [entries, setEntries] = useState<WaterHistoryEntry[]>(load);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(entries));
    } catch {
      /* bỏ qua */
    }
  }, [entries]);

  const add = useCallback((item: Omit<WaterHistoryEntry, 'id' | 'timestamp'>) => {
    setEntries((prev) => {
      const sig = `${item.region}|${item.mode}|${item.valueDigits}|${item.quotaUnits}|${item.policy}`;
      const rest = prev.filter(
        (e) => `${e.region}|${e.mode}|${e.valueDigits}|${e.quotaUnits}|${e.policy}` !== sig,
      );
      return [{ ...item, id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, timestamp: Date.now() }, ...rest].slice(
        0,
        MAX,
      );
    });
  }, []);

  const clear = useCallback(() => setEntries([]), []);

  return { entries, add, clear };
}
