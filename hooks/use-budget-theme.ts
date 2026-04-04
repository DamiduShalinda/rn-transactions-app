import { useMemo } from 'react';

import { budgetPalettes } from '@/constants/budget';
import { useColorScheme } from '@/hooks/use-color-scheme';

export function useBudgetTheme() {
  const colorScheme = useColorScheme() ?? 'light';

  return useMemo(() => {
    const colors = colorScheme === 'dark' ? budgetPalettes.dark : budgetPalettes.light;

    return {
      colorScheme,
      colors,
      isDark: colorScheme === 'dark',
    };
  }, [colorScheme]);
}
