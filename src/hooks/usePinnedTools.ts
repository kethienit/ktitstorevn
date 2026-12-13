import { useCallback, useEffect, useState } from 'react';

const PIN_KEY = 'ktit:pinned:v1';
const RECENT_KEY = 'ktit:recent:v1';

function readList(key: string, fallback: string[] = []): string[] {
  try {
    const raw = localStorage.getItem(key);
    const arr = raw ? JSON.parse(raw) : fallback;
    return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : fallback;
  } catch {
    return fallback;
  }
}

export function usePinnedTools() {
  const [pinned, setPinned] = useState<string[]>(() => readList(PIN_KEY, ['bang-gia', 'tinh-so-dien']));
  const [recent, setRecent] = useState<string[]>(() => readList(RECENT_KEY));

  useEffect(() => {
    try {
      localStorage.setItem(PIN_KEY, JSON.stringify(pinned));
    } catch {
      /* bỏ qua */
    }
  }, [pinned]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(recent));
    } catch {
      /* bỏ qua */
    }
  }, [recent]);

  const togglePin = useCallback((slug: string) => {
    setPinned((prev) => (prev.includes(slug) ? prev.filter((s) => s !== slug) : [slug, ...prev]));
  }, []);

  const markVisited = useCallback((slug: string) => {
    setRecent((prev) => [slug, ...prev.filter((s) => s !== slug)].slice(0, 6));
  }, []);

  const isPinned = useCallback((slug: string) => pinned.includes(slug), [pinned]);

  return { pinned, recent, togglePin, markVisited, isPinned };
}
