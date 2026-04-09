import { createContext, PropsWithChildren, useContext, useMemo } from 'react';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { appPreferencesQuery, setCurrencyCodePreference, setTextScalePreference, setThemeModePreference } from '@/db';
import type { CurrencyCode, TextScale, ThemeMode } from '@/db/schema';

type AppPreferencesContextValue = {
  textScale: TextScale;
  currencyCode: CurrencyCode;
  themeMode: ThemeMode;
  setTextScale: (value: TextScale) => Promise<void>;
  setCurrencyCode: (value: CurrencyCode) => Promise<void>;
  setThemeMode: (value: ThemeMode) => Promise<void>;
};

const AppPreferencesContext = createContext<AppPreferencesContextValue | null>(null);

export function AppPreferencesProvider({ children }: PropsWithChildren) {
  const { data = [] } = useLiveQuery(appPreferencesQuery());
  const textScale = data[0]?.textScale ?? 'medium';
  const currencyCode = data[0]?.currencyCode ?? 'LKR';
  const themeMode = data[0]?.themeMode ?? 'system';

  const value = useMemo<AppPreferencesContextValue>(
    () => ({
      textScale,
      currencyCode,
      themeMode,
      setTextScale: setTextScalePreference,
      setCurrencyCode: setCurrencyCodePreference,
      setThemeMode: setThemeModePreference,
    }),
    [currencyCode, textScale, themeMode],
  );

  return (
    <AppPreferencesContext.Provider value={value}>
      {children}
    </AppPreferencesContext.Provider>
  );
}

export function useAppPreferences() {
  const value = useContext(AppPreferencesContext);

  if (!value) {
    throw new Error('useAppPreferences must be used within AppPreferencesProvider.');
  }

  return value;
}
