import type { ExpenseFilterInput } from '@/db';

type ActivityExpense = {
  id: string;
  title: string;
  amountCents: number;
  spentAt: Date | number;
  spaceId: string;
  categoryId: string;
  categoryName?: string | null;
  categoryIcon?: string | null;
  categoryColor?: string | null;
  paymentStatus: 'paid' | 'unpaid';
  expenseType: 'personal' | 'shared';
  merchant: string | null;
};

type Allocation = {
  expenseId: string;
  budgetId: string;
};

export function filterExpenses(
  expenses: ActivityExpense[],
  allocations: Allocation[],
  filters: ExpenseFilterInput,
) {
  const query = filters.search?.trim().toLowerCase();

  return expenses.filter((expense) => {
    const spentAt = new Date(expense.spentAt).getTime();

    if (filters.quick && filters.quick !== 'all') {
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - 6);
      weekStart.setHours(0, 0, 0, 0);
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

      if (filters.quick === 'today' && spentAt < todayStart) {
        return false;
      }
      if (filters.quick === 'week' && spentAt < weekStart.getTime()) {
        return false;
      }
      if (filters.quick === 'month' && spentAt < monthStart) {
        return false;
      }
    }

    if (typeof filters.dateFrom === 'number' && spentAt < filters.dateFrom) {
      return false;
    }
    if (typeof filters.dateTo === 'number' && spentAt > filters.dateTo) {
      return false;
    }

    if (filters.paymentStatus && filters.paymentStatus !== 'all' && expense.paymentStatus !== filters.paymentStatus) {
      return false;
    }

    if (filters.type && filters.type !== 'all' && expense.expenseType !== filters.type) {
      return false;
    }

    if (filters.groupIds?.length && !filters.groupIds.includes(expense.spaceId)) {
      return false;
    }

    if (filters.categoryIds?.length && !filters.categoryIds.includes(expense.categoryId)) {
      return false;
    }

    if (filters.budgetIds?.length) {
      const linkedBudgetIds = allocations
        .filter((allocation) => allocation.expenseId === expense.id)
        .map((allocation) => allocation.budgetId);
      if (!linkedBudgetIds.some((budgetId) => filters.budgetIds?.includes(budgetId))) {
        return false;
      }
    }

    if (query) {
      const title = expense.title.toLowerCase();
      const merchant = (expense.merchant ?? '').toLowerCase();
      if (!title.includes(query) && !merchant.includes(query)) {
        return false;
      }
    }

    return true;
  });
}

export function groupByDate<T extends { spentAt: Date | number }>(items: T[]) {
  const map = new Map<string, T[]>();

  for (const item of items) {
    const date = new Date(item.spentAt);
    const key = date.toISOString().slice(0, 10);
    const group = map.get(key) ?? [];
    group.push(item);
    map.set(key, group);
  }

  return Array.from(map.entries())
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([key, data]) => ({
      key,
      title: new Intl.DateTimeFormat('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }).format(new Date(`${key}T00:00:00`)),
      data,
    }));
}
