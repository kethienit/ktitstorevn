import { useCallback, useEffect, useSyncExternalStore } from 'react';

export type ThemeMode =
  | 'light'
  | 'dark'
  | 'cyber'
  | 'tet-light'
  | 'tet-dark'
  | 'noel-light'
  | 'noel-dark';

export type DefaultThemeSetting = 'system' | 'tet-auto' | 'noel-auto' | ThemeMode;

export interface ThemePolicyConfig {
  enableLight: boolean;
  enableDark: boolean;
  enableCyber: boolean;
  enableTet2027: boolean;
  enableNoel2026: boolean;
  defaultTheme: DefaultThemeSetting;
}

export const DEFAULT_THEME_POLICY: ThemePolicyConfig = {
  enableLight: true,
  enableDark: true,
  enableCyber: true,
  enableTet2027: true,
  enableNoel2026: false,
  defaultTheme: 'system',
};

export const ALL_THEME_MODES: readonly ThemeMode[] = [
  'light',
  'dark',
  'cyber',
  'tet-light',
  'tet-dark',
  'noel-light',
  'noel-dark',
] as const;

export function isValidThemeMode(value: string | null | undefined): value is ThemeMode {
  return (
    value === 'light' ||
    value === 'dark' ||
    value === 'cyber' ||
    value === 'tet-light' ||
    value === 'tet-dark' ||
    value === 'noel-light' ||
    value === 'noel-dark'
  );
}

export function isValidDefaultThemeSetting(
  value: string | null | undefined,
): value is DefaultThemeSetting {
  return (
    value === 'system' ||
    value === 'tet-auto' ||
    value === 'noel-auto' ||
    isValidThemeMode(value)
  );
}

/** Các chế độ dùng nền tối (bật class `dark` của Tailwind) */
export function isDarkTheme(mode: ThemeMode): boolean {
  return mode === 'dark' || mode === 'cyber' || mode === 'tet-dark' || mode === 'noel-dark';
}

/** Các chế độ lễ hội có hiệu ứng trang trí */
export function isFestiveTheme(mode: ThemeMode): boolean {
  return (
    mode === 'tet-light' ||
    mode === 'tet-dark' ||
    mode === 'noel-light' ||
    mode === 'noel-dark'
  );
}

/** Kiểm tra 1 chế độ theme có đang được bật hiển thị ngoài web khách hay không */
export function isThemeEnabled(mode: ThemeMode, policy: ThemePolicyConfig): boolean {
  switch (mode) {
    case 'light':
      return policy.enableLight;
    case 'dark':
      return policy.enableDark;
    case 'cyber':
      return policy.enableCyber;
    case 'tet-light':
    case 'tet-dark':
      return policy.enableTet2027;
    case 'noel-light':
    case 'noel-dark':
      return policy.enableNoel2026;
  }
}

/** Trả về danh sách các theme đang bật (luôn giữ tối thiểu ['light'] nếu tất cả đều tắt) */
export function getEnabledThemes(policy: ThemePolicyConfig): ThemeMode[] {
  const list = ALL_THEME_MODES.filter((mode) => isThemeEnabled(mode, policy));
  return list.length > 0 ? list : ['light'];
}

/** Quy đổi `theme_default` + các theme đang bật + thiết lập máy khách thành 1 ThemeMode hợp lệ */
export function resolvePreferredDefaultTheme(
  policy: ThemePolicyConfig,
  prefersDark: boolean,
): ThemeMode {
  const enabled = getEnabledThemes(policy);
  if (policy.defaultTheme === 'tet-auto') {
    const target: ThemeMode = prefersDark ? 'tet-dark' : 'tet-light';
    if (enabled.includes(target)) return target;
  } else if (policy.defaultTheme === 'noel-auto') {
    const target: ThemeMode = prefersDark ? 'noel-dark' : 'noel-light';
    if (enabled.includes(target)) return target;
  } else if (policy.defaultTheme !== 'system' && enabled.includes(policy.defaultTheme)) {
    return policy.defaultTheme;
  }
  if (prefersDark) {
    if (enabled.includes('dark')) return 'dark';
    const firstDark = enabled.find((m) => isDarkTheme(m));
    if (firstDark) return firstDark;
  } else {
    if (enabled.includes('light')) return 'light';
    const firstLight = enabled.find((m) => !isDarkTheme(m));
    if (firstLight) return firstLight;
  }
  return enabled[0];
}

export const THEME_STORAGE_KEY = 'tsd:theme';
export const APPLIED_DEFAULT_THEME_KEY = 'tsd:applied-default-theme';
const FESTIVE_EFFECTS_KEY = 'tsd:festive-effects';

function readInitialTheme(): ThemeMode {
  if (typeof document === 'undefined') return 'light';
  const root = document.documentElement;
  if (root.classList.contains('theme-noel-dark')) return 'noel-dark';
  if (root.classList.contains('theme-noel-light')) return 'noel-light';
  if (root.classList.contains('theme-tet-dark')) return 'tet-dark';
  if (root.classList.contains('theme-tet-light')) return 'tet-light';
  if (root.classList.contains('theme-cyber')) return 'cyber';
  if (root.classList.contains('dark')) return 'dark';
  return 'light';
}

function readInitialFestiveEffects(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const saved = localStorage.getItem(FESTIVE_EFFECTS_KEY);
    if (saved === '0' || saved === 'false') return false;
  } catch {
    /* bỏ qua khi không có localStorage */
  }
  return true;
}

let currentTheme: ThemeMode = readInitialTheme();
let currentFestiveEffects: boolean = readInitialFestiveEffects();

const themeListeners = new Set<() => void>();
const effectsListeners = new Set<() => void>();

function applyThemeToDom(mode: ThemeMode) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', isDarkTheme(mode));
  root.classList.toggle('theme-cyber', mode === 'cyber');
  root.classList.toggle('theme-tet-light', mode === 'tet-light');
  root.classList.toggle('theme-tet-dark', mode === 'tet-dark');
  root.classList.toggle('theme-noel-light', mode === 'noel-light');
  root.classList.toggle('theme-noel-dark', mode === 'noel-dark');
  root.dataset.theme = mode;
}

function setGlobalTheme(next: ThemeMode) {
  currentTheme = next;
  applyThemeToDom(next);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    /* bỏ qua khi không có localStorage */
  }
  themeListeners.forEach((fn) => fn());
}

function setGlobalFestiveEffects(next: boolean) {
  currentFestiveEffects = next;
  try {
    localStorage.setItem(FESTIVE_EFFECTS_KEY, next ? '1' : '0');
  } catch {
    /* bỏ qua khi không có localStorage */
  }
  effectsListeners.forEach((fn) => fn());
}

function subscribeTheme(listener: () => void) {
  themeListeners.add(listener);
  return () => themeListeners.delete(listener);
}

function getThemeSnapshot(): ThemeMode {
  return currentTheme;
}

function subscribeEffects(listener: () => void) {
  effectsListeners.add(listener);
  return () => effectsListeners.delete(listener);
}

function getEffectsSnapshot(): boolean {
  return currentFestiveEffects;
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getThemeSnapshot);
  const festiveEffects = useSyncExternalStore(
    subscribeEffects,
    getEffectsSnapshot,
    getEffectsSnapshot,
  );

  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  const setTheme = useCallback((next: ThemeMode) => {
    setGlobalTheme(next);
  }, []);

  const setFestiveEffects = useCallback((next: boolean) => {
    setGlobalFestiveEffects(next);
  }, []);

  const toggle = useCallback(() => {
    const idx = ALL_THEME_MODES.indexOf(currentTheme);
    const next = ALL_THEME_MODES[(idx + 1) % ALL_THEME_MODES.length];
    setGlobalTheme(next);
  }, []);

  return { theme, setTheme, toggle, festiveEffects, setFestiveEffects };
}
