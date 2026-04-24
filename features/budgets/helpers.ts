import type { BudgetStatus } from '@/db/schema';

export function getBudgetStatus(spentCents: number, limitCents: number): BudgetStatus {
  if (limitCents <= 0) {
    return 'safe';
  }

  const ratio = spentCents / limitCents;
  if (ratio >= 1) {
    return 'over_budget';
  }
  if (ratio >= 0.8) {
    return 'near_limit';
  }
  return 'safe';
}

export function getBudgetStatusLabel(status: BudgetStatus) {
  if (status === 'near_limit') {
    return 'Near limit';
  }
  if (status === 'over_budget') {
    return 'Over budget';
  }
  return 'Safe';
}
