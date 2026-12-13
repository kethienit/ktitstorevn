import { useCallback, useEffect, useState } from 'react';
import type { CorpusMode } from '../data/wordBanks';

export interface TypingHistoryRecord {
  id: string;
  timestamp: number;
  configKey: string;
  corpus: CorpusMode;
  modeLabel: string;
  netWpm: number;
  rawWpm: number;
  accuracy: number;
}

interface StoredTypingData {
  bestByConfig: Record<string, number>;
  history: TypingHistoryRecord[];
}

const KEY = 'ktit:typing-records:v1';
const MAX_HISTORY = 10;

function load(): StoredTypingData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { bestByConfig: {}, history: [] };
    const parsed = JSON.parse(raw) as Partial<StoredTypingData>;
    return {
      bestByConfig: parsed.bestByConfig && typeof parsed.bestByConfig === 'object' ? parsed.bestByConfig : {},
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, MAX_HISTORY) : [],
    };
  } catch {
    return { bestByConfig: {}, history: [] };
  }
}

export function useTypingRecords() {
  const [data, setData] = useState<StoredTypingData>(load);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      /* bỏ qua */
    }
  }, [data]);

  const recordRun = useCallback(
    (entry: Omit<TypingHistoryRecord, 'id' | 'timestamp'>): { isNewBest: boolean; previousBest: number } => {
      const prevBest = data.bestByConfig[entry.configKey] ?? 0;
      const isNewBest = entry.netWpm > 0 && entry.netWpm > prevBest;
      setData((prev) => {
        const curBest = prev.bestByConfig[entry.configKey] ?? 0;
        const nextBest = entry.netWpm > curBest ? entry.netWpm : curBest;
        const item: TypingHistoryRecord = {
          ...entry,
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: Date.now(),
        };
        return {
          bestByConfig: { ...prev.bestByConfig, [entry.configKey]: nextBest },
          history: [item, ...prev.history].slice(0, MAX_HISTORY),
        };
      });
      return { isNewBest, previousBest: prevBest };
    },
    [data.bestByConfig],
  );

  const clearHistory = useCallback(() => {
    setData({ bestByConfig: {}, history: [] });
  }, []);

  return {
    bestByConfig: data.bestByConfig,
    history: data.history,
    recordRun,
    clearHistory,
  };
}
