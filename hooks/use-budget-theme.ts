import { useMemo } from 'react';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import { budgetPalettes } from '@/constants/budget';
import { appPreferencesQuery } from '@/db';
import { useColorScheme } from '@/hooks/use-color-scheme';

export function useBudgetTheme() {
  const systemColorScheme = useColorScheme() ?? 'light';
  const { data = [] } = useLiveQuery(appPreferencesQuery());
  const themeMode = data[0]?.themeMode ?? 'system';
  const colorScheme = themeMode === 'system' ? systemColorScheme : themeMode;

  return useMemo(() => {
    const colors = colorScheme === 'dark' ? budgetPalettes.dark : budgetPalettes.light;

    return {
      colorScheme,
      colors,
      isDark: colorScheme === 'dark',
    };
  }, [colorScheme]);
}
