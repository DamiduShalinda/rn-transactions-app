import type { CurrencyCode } from '@/db/schema';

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

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return 0;
  }

  return Math.round(parsed * 100);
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

export function toDate(value: Date | number) {
  return value instanceof Date ? value : new Date(value);
}
