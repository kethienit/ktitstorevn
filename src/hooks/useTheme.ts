import { useCallback, useEffect, useSyncExternalStore } from 'react';

export type ThemeMode = 'light' | 'dark' | 'cyber';

const KEY = 'tsd:theme';

function readInitialTheme(): ThemeMode {
  if (typeof document === 'undefined') return 'light';
  const root = document.documentElement;
  if (root.classList.contains('theme-cyber')) return 'cyber';
  if (root.classList.contains('dark')) return 'dark';
  return 'light';
}

let currentTheme: ThemeMode = readInitialTheme();
const listeners = new Set<() => void>();

function applyThemeToDom(mode: ThemeMode) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', mode === 'dark' || mode === 'cyber');
  root.classList.toggle('theme-cyber', mode === 'cyber');
}

function setGlobalTheme(next: ThemeMode) {
  currentTheme = next;
  applyThemeToDom(next);
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* bỏ qua khi không có localStorage */
  }
  listeners.forEach((fn) => fn());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): ThemeMode {
  return currentTheme;
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  const setTheme = useCallback((next: ThemeMode) => {
    setGlobalTheme(next);
  }, []);

  const toggle = useCallback(() => {
    const next: ThemeMode =
      currentTheme === 'light' ? 'dark' : currentTheme === 'dark' ? 'cyber' : 'light';
    setGlobalTheme(next);
  }, []);

  return { theme, setTheme, toggle };
}
