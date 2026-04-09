import { useCallback } from 'react';

import { useAppPreferences } from '@/components/app-preferences-provider';
import { formatCurrency } from '@/lib/budget';

export function useCurrencyFormatter() {
  const { currencyCode } = useAppPreferences();

  const formatMoney = useCallback((amountCents: number) => formatCurrency(amountCents, currencyCode), [currencyCode]);

  return {
    currencyCode,
    formatMoney,
  };
}
