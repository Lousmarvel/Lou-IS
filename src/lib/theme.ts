import type { ThemeMode } from '../types';

const LAST_THEME_KEY = 'mindra_theme_last';
const GUEST_THEME_KEY = 'mindra_theme_guest';

function userThemeKey(userId: string): string {
  return `mindra_theme_user_${userId}`;
}

function readStorage(key: string): ThemeMode | null {
  try {
    const val = window.localStorage.getItem(key);
    return val === 'dark' || val === 'light' ? val : null;
  } catch {
    return null;
  }
}

function writeStorage(key: string, mode: ThemeMode): void {
  try {
    window.localStorage.setItem(key, mode);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function getInitialTheme(): ThemeMode {
  if (typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark') {
    return 'dark';
  }
  if (typeof window !== 'undefined') {
    return readStorage(LAST_THEME_KEY) ?? readStorage(GUEST_THEME_KEY) ?? 'light';
  }
  return 'light';
}

export function getGuestTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  return readStorage(GUEST_THEME_KEY) ?? readStorage(LAST_THEME_KEY) ?? 'light';
}

export function getStoredUserTheme(userId: string): ThemeMode | null {
  if (typeof window === 'undefined') return null;
  return readStorage(userThemeKey(userId));
}

export function applyTheme(
  mode: ThemeMode,
  options?: { userId?: string | null; saveGuest?: boolean }
): void {
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.dataset.theme = mode;
    root.classList.toggle('dark', mode === 'dark');

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', mode === 'dark' ? '#09051A' : '#FAFAF7');
    }
  }

  if (typeof window !== 'undefined') {
    writeStorage(LAST_THEME_KEY, mode);
    if (options?.userId) {
      writeStorage(userThemeKey(options.userId), mode);
    } else if (options?.saveGuest !== false) {
      writeStorage(GUEST_THEME_KEY, mode);
    }
  }
}
