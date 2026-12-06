import { useCallback, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { ThemeContext } from './ThemeContext';
import { artFilter, buildTheme, DEFAULT_THEME, logoBox, readThemeSettings, THEME_STORAGE_KEY, type ThemeSettings } from './themes';

export interface ThemeProviderProps {
  children: ReactNode;
  defaultTheme?: ThemeSettings;
  storageKey?: string;
}

function readSaved(storageKey: string, fallback: ThemeSettings): ThemeSettings {
  try {
    const saved = window.localStorage.getItem(storageKey);
    return saved === null ? fallback : readThemeSettings(saved);
  } catch {
    return fallback;
  }
}

function save(storageKey: string, settings: ThemeSettings) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(settings));
  } catch {
    // Storage can be blocked; the theme still applies for this session.
  }
}

export function ThemeProvider({ children, defaultTheme = DEFAULT_THEME, storageKey = THEME_STORAGE_KEY }: ThemeProviderProps) {
  const [theme, setThemeState] = useState<ThemeSettings>(() => readSaved(storageKey, defaultTheme));

  const setTheme = useCallback((change: Partial<ThemeSettings>) => {
    setThemeState((current) => {
      const next = readThemeSettings(JSON.stringify({ ...current, ...change }));
      save(storageKey, next);
      return next;
    });
  }, [storageKey]);

  const resetTheme = useCallback(() => {
    setThemeState(DEFAULT_THEME);
    save(storageKey, DEFAULT_THEME);
  }, [storageKey]);

  // every colour token on :root, before the browser paints
  useLayoutEffect(() => {
    const root = document.documentElement;
    const palette = buildTheme(theme);
    Object.entries(palette).forEach(([token, value]) => root.style.setProperty(token, value));
    root.style.setProperty('--sm-art-filter', artFilter(theme));
    root.style.setProperty('--sm-logo-box', logoBox(theme.mode));
    root.style.setProperty('color-scheme', theme.mode);
    root.setAttribute('data-sm-mode', theme.mode);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', palette['--sm-canvas']);
  }, [theme]);

  // the same theme in every tab of this browser
  useEffect(() => {
    const synchronize = (event: StorageEvent) => {
      if (event.key !== storageKey && event.key !== null) return;
      setThemeState(event.newValue === null ? defaultTheme : readThemeSettings(event.newValue));
    };
    window.addEventListener('storage', synchronize);
    return () => window.removeEventListener('storage', synchronize);
  }, [defaultTheme, storageKey]);

  const value = useMemo(() => ({ theme, setTheme, resetTheme }), [theme, setTheme, resetTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
