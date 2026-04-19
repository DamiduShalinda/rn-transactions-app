import type { CurrencyCode, Transaction, TransactionScope } from '@/db/schema';

export function isBudgetRelevantTransaction(transaction: Pick<Transaction, 'type' | 'paymentStatus'>) {
  return transaction.type === 'expense' || transaction.paymentStatus === 'paid';
}

export function getBudgetRelevantExpenses(expenses: Transaction[]) {
  return expenses.filter(isBudgetRelevantTransaction);
}

export function getTransactionsByScope(expenses: Transaction[], scope: TransactionScope | 'all') {
  if (scope === 'all') {
    return expenses;
  }

  return expenses.filter((expense) => expense.scope === scope);
}

export function getScopedTotal(expenses: Transaction[], scope: TransactionScope | 'all') {
  return getTransactionsByScope(expenses, scope).reduce((sum, expense) => sum + expense.amountCents, 0);
}

export function getSharedExposureTotal(expenses: Transaction[]) {
  return expenses
    .filter((expense) => expense.scope === 'shared' || expense.settlementStatus === 'open' || expense.settlementStatus === 'partial')
    .reduce((sum, expense) => sum + expense.amountCents, 0);
}

export function getUnpaidExposureTotal(expenses: Transaction[]) {
  return expenses
    .filter((expense) => expense.paymentStatus === 'unpaid' || expense.settlementStatus === 'open' || expense.settlementStatus === 'partial')
    .reduce((sum, expense) => sum + expense.amountCents, 0);
}

export function formatCurrency(amountCents: number, currencyCode: CurrencyCode = 'LKR') {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currencyCode,
    maximumFractionDigits: 2,
  }).format(amountCents / 100);
}

export function parseCurrencyInput(value: string) {
  const normalized = value.replace(/[^0-9.]/g, '');

  if (!normalized) {
    return 0;
  }

  return Math.round(Number(normalized) * 100);
}

export function formatInputFromCents(amountCents: number) {
  if (!amountCents) {
    return '';
  }

  return (amountCents / 100).toFixed(2);
}

export function formatShortDate(date: Date) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatLongDate(date: Date) {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

export function formatTime(date: Date) {
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function getMonthDateRange(date = new Date()) {
  const start = new Date(date.getFullYear(), date.getMonth(), 1);
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);

  return { start, end };
}

export function getSpentThisMonth(expenses: Transaction[]) {
  return getBudgetRelevantExpenses(expenses).reduce((sum, expense) => sum + expense.amountCents, 0);
}

export function getRemainingBudget(monthlyBudgetCents: number, spentCents: number) {
  return monthlyBudgetCents - spentCents;
}

export function groupExpensesByDay(expenses: Transaction[], order: 'Newest' | 'Oldest' = 'Newest') {
  const groups = new Map<string, { title: string; data: Transaction[] }>();

  for (const expense of expenses) {
    const spentAt = toDate(expense.spentAt);
    const key = spentAt.toISOString().slice(0, 10);

    if (!groups.has(key)) {
      groups.set(key, {
        title: formatLongDate(spentAt),
        data: [],
      });
    }

    groups.get(key)?.data.push(expense);
  }

  return Array.from(groups.entries())
    .sort((a, b) => {
      if (order === 'Newest') {
        return a[0] < b[0] ? 1 : -1;
      }

      return a[0] > b[0] ? 1 : -1;
    })
    .map(([, section]) => section);
}

export function toDate(value: Date | number) {
  return value instanceof Date ? value : new Date(value);
}
