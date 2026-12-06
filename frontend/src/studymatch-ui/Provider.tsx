import { useEffect,type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { appLanguage, LANGUAGES } from '../i18n/language';
import { ToastProvider } from './components/overlay/Toast';
import { ThemeProvider } from './themes/ThemeProvider';
import type { ThemeSettings } from './themes/themes';

export interface StudyMatchProviderProps {
  children: ReactNode;
  applyBodyClass?: boolean;
  maxToasts?: number;
  defaultTheme?: ThemeSettings;
}

export function StudyMatchProvider({ children, applyBodyClass = true, maxToasts = 3, defaultTheme }: StudyMatchProviderProps) {
  const { i18n } = useTranslation();
  useEffect(() => {
    document.documentElement.lang = (appLanguage(i18n.language) ?? LANGUAGES[0]).locale;
  }, [i18n.language]);
  useEffect(() => {
    if (!applyBodyClass) return;
    document.body.classList.add('sm-body');
    return () => document.body.classList.remove('sm-body');
  }, [applyBodyClass]);
  return <ThemeProvider defaultTheme={defaultTheme}><ToastProvider max={maxToasts}>{children}</ToastProvider></ThemeProvider>;
}
