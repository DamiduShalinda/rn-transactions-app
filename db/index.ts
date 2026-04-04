import {
  and,
  asc,
  desc,
  eq,
  gte,
  lte,
  sql,
} from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';

import { defaultExpenseCategories } from '@/constants/budget';
import {
  budgetSettings,
  customCategories,
  type NewBudgetSettings,
  type NewCustomCategory,
  type NewTransaction,
  type PaymentStatus,
  type TransactionType,
  transactions,
} from '@/db/schema';
import { getMonthDateRange } from '@/lib/budget';

const expoDb = openDatabaseSync('transactions.db', {
  enableChangeListener: true,
});

export const db = drizzle(expoDb);

export type ExpenseInput = {
  title: string;
  amountCents: number;
  category: string;
  spentAt: Date;
  type?: TransactionType;
  paymentStatus?: PaymentStatus;
};

export type ExportPayload = {
  version: 2;
  exportedAt: string;
  budgetSettings: { monthlyBudgetCents: number; updatedAt: string } | null;
  categories: string[];
  transactions: {
    title: string;
    amountCents: number;
    type: TransactionType;
    paymentStatus: PaymentStatus;
    category: string;
    spentAt: string;
  }[];
};

type LegacyExportPayload = {
  version: 1;
  exportedAt: string;
  budgetSettings: { monthlyBudgetCents: number; updatedAt: string } | null;
  categories: string[];
  transactions: {
    title: string;
    amountCents: number;
    category: string;
    spentAt: string;
  }[];
};

export function recentExpensesQuery(limit = 5) {
  return db.select().from(transactions).orderBy(desc(transactions.spentAt)).limit(limit);
}

export function listRecentExpenses(limit = 20) {
  return recentExpensesQuery(limit);
}

export function expensesForMonthQuery(date = new Date()) {
  const { start, end } = getMonthDateRange(date);

  return db
    .select()
    .from(transactions)
    .where(and(gte(transactions.spentAt, start), lte(transactions.spentAt, end)))
    .orderBy(desc(transactions.spentAt));
}

export function listExpensesForMonth(date = new Date()) {
  return expensesForMonthQuery(date);
}

export function allExpensesQuery() {
  return db.select().from(transactions).orderBy(desc(transactions.spentAt));
}

export function monthlyBudgetQuery() {
  return db.select().from(budgetSettings).where(eq(budgetSettings.id, 1)).limit(1);
}

export function getMonthlyBudget() {
  return monthlyBudgetQuery();
}

export function customCategoriesQuery() {
  return db.select().from(customCategories).orderBy(asc(customCategories.name));
}

export function allCategoriesQuery() {
  return db
    .select({
      name: customCategories.name,
    })
    .from(customCategories)
    .orderBy(asc(customCategories.name));
}

export async function listAllCategories() {
  const custom = await customCategoriesQuery();
  return [...defaultExpenseCategories, ...custom.map((item) => item.name)];
}

export async function createExpense(input: ExpenseInput) {
  const values: NewTransaction = {
    title: input.title.trim(),
    amountCents: input.amountCents,
    type: input.type ?? 'expense',
    paymentStatus: input.type === 'loan' ? (input.paymentStatus ?? 'unpaid') : 'paid',
    category: input.category.trim(),
    spentAt: input.spentAt,
  };

  await db.insert(transactions).values(values);
}

export async function deleteExpense(id: number) {
  await db.delete(transactions).where(eq(transactions.id, id));
}

export async function toggleLoanPaymentStatus(id: number, nextStatus: PaymentStatus) {
  await db
    .update(transactions)
    .set({ paymentStatus: nextStatus })
    .where(and(eq(transactions.id, id), eq(transactions.type, 'loan')));
}

export async function setMonthlyBudget(amountCents: number) {
  const values: NewBudgetSettings = {
    id: 1,
    monthlyBudgetCents: amountCents,
    updatedAt: new Date(),
  };

  await db.insert(budgetSettings).values(values).onConflictDoUpdate({
    target: budgetSettings.id,
    set: {
      monthlyBudgetCents: amountCents,
      updatedAt: new Date(),
    },
  });
}

export async function createCustomCategory(name: string) {
  const trimmed = name.trim();

  if (!trimmed) {
    throw new Error('Category name cannot be empty.');
  }

  const existsInDefault = defaultExpenseCategories.some(
    (item) => item.toLowerCase() === trimmed.toLowerCase(),
  );

  if (existsInDefault) {
    return;
  }

  const existing = await db
    .select()
    .from(customCategories)
    .where(sql`lower(${customCategories.name}) = ${trimmed.toLowerCase()}`)
    .limit(1);

  if (existing.length > 0) {
    return;
  }

  const values: NewCustomCategory = {
    name: trimmed,
    createdAt: new Date(),
  };

  await db.insert(customCategories).values(values);
}

export async function deleteCustomCategory(id: number) {
  const [category] = await db.select().from(customCategories).where(eq(customCategories.id, id)).limit(1);

  if (!category) {
    return;
  }

  await db.delete(customCategories).where(eq(customCategories.id, id));

  await db
    .update(transactions)
    .set({ category: 'Other' })
    .where(eq(transactions.category, category.name));
}

export async function exportBudgetData(): Promise<ExportPayload> {
  const [budget] = await monthlyBudgetQuery();
  const custom = await customCategoriesQuery();
  const items = await allExpensesQuery();

  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    budgetSettings: budget
      ? {
          monthlyBudgetCents: budget.monthlyBudgetCents,
          updatedAt: budget.updatedAt.toISOString(),
        }
      : null,
    categories: [...defaultExpenseCategories, ...custom.map((item) => item.name)],
    transactions: items.map((item) => ({
      title: item.title,
      amountCents: item.amountCents,
      type: item.type,
      paymentStatus: item.paymentStatus,
      category: item.category,
      spentAt: item.spentAt.toISOString(),
    })),
  };
}

export async function resetBudgetData() {
  await db.delete(transactions);
  await db.delete(customCategories);
  await db.delete(budgetSettings);
}

export async function importBudgetData(payload: ExportPayload | LegacyExportPayload) {
  if (
    (payload.version !== 1 && payload.version !== 2) ||
    !Array.isArray(payload.transactions) ||
    !Array.isArray(payload.categories)
  ) {
    throw new Error('This file is not a valid Pocket Budget import.');
  }

  await resetBudgetData();

  if (payload.budgetSettings) {
    await setMonthlyBudget(payload.budgetSettings.monthlyBudgetCents);
  }

  const customOnly = payload.categories.filter(
    (name) => !defaultExpenseCategories.some((item) => item.toLowerCase() === name.toLowerCase()),
  );

  for (const category of customOnly) {
    await createCustomCategory(category);
  }

  if (payload.transactions.length > 0) {
    const importedTransactions: NewTransaction[] = payload.transactions.map((item) => ({
      title: item.title.trim(),
      amountCents: item.amountCents,
      type: 'type' in item && item.type === 'loan' ? 'loan' : 'expense',
      paymentStatus:
        'paymentStatus' in item && item.paymentStatus === 'unpaid' ? 'unpaid' : 'paid',
      category: item.category.trim() || 'Other',
      spentAt: new Date(item.spentAt),
    }));

    await db.insert(transactions).values(
      importedTransactions,
    );
  }
}
