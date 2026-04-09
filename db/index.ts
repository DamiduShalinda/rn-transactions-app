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
  appPreferences,
  type AppPreferences,
  budgetSettings,
  type CurrencyCode,
  customCategories,
  type NewAppPreferences,
  type NewBudgetSettings,
  type NewCustomCategory,
  type NewTransaction,
  type PaymentStatus,
  type TextScale,
  type ThemeMode,
  type TransactionType,
  transactions,
} from '@/db/schema';
import { getMonthDateRange } from '@/lib/budget';

const expoDb = openDatabaseSync('transactions.db', {
  enableChangeListener: true,
});

function columnExists(table: string, column: string) {
  const rows = expoDb.getAllSync<{ name: string }>(`PRAGMA table_info(${table})`);
  return rows.some((row) => row.name === column);
}

function ensureDatabaseSchema() {
  expoDb.execSync(`
    CREATE TABLE IF NOT EXISTS transactions (
      id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
      title text NOT NULL,
      amount_cents integer NOT NULL,
      type text NOT NULL DEFAULT 'expense',
      payment_status text NOT NULL DEFAULT 'paid',
      category text NOT NULL,
      spent_at integer DEFAULT (unixepoch() * 1000) NOT NULL
    );

    CREATE TABLE IF NOT EXISTS budget_settings (
      id integer PRIMARY KEY NOT NULL,
      monthly_budget_cents integer NOT NULL,
      updated_at integer DEFAULT (unixepoch() * 1000) NOT NULL
    );

    CREATE TABLE IF NOT EXISTS custom_categories (
      id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
      name text NOT NULL UNIQUE,
      created_at integer DEFAULT (unixepoch() * 1000) NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_preferences (
      id integer PRIMARY KEY NOT NULL,
      text_scale text NOT NULL DEFAULT 'medium',
      currency_code text NOT NULL DEFAULT 'LKR',
      theme_mode text NOT NULL DEFAULT 'system',
      updated_at integer DEFAULT (unixepoch() * 1000) NOT NULL
    );
  `);

  if (!columnExists('transactions', 'type')) {
    expoDb.execSync(`ALTER TABLE transactions ADD COLUMN type text NOT NULL DEFAULT 'expense';`);
  }

  if (!columnExists('transactions', 'payment_status')) {
    expoDb.execSync(`ALTER TABLE transactions ADD COLUMN payment_status text NOT NULL DEFAULT 'paid';`);
  }

  if (!columnExists('app_preferences', 'text_scale')) {
    expoDb.execSync(`ALTER TABLE app_preferences ADD COLUMN text_scale text NOT NULL DEFAULT 'medium';`);
  }

  if (!columnExists('app_preferences', 'currency_code')) {
    expoDb.execSync(`ALTER TABLE app_preferences ADD COLUMN currency_code text NOT NULL DEFAULT 'LKR';`);
  }

  if (!columnExists('app_preferences', 'theme_mode')) {
    expoDb.execSync(`ALTER TABLE app_preferences ADD COLUMN theme_mode text NOT NULL DEFAULT 'system';`);
  }
}

ensureDatabaseSchema();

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
  version: 3;
  exportedAt: string;
  budgetSettings: { monthlyBudgetCents: number; updatedAt: string } | null;
  appPreferences: { textScale: TextScale; currencyCode: CurrencyCode; themeMode: ThemeMode; updatedAt: string } | null;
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
  version: 1 | 2;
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

export function appPreferencesQuery() {
  return db.select().from(appPreferences).where(eq(appPreferences.id, 1)).limit(1);
}

export function getMonthlyBudget() {
  return monthlyBudgetQuery();
}

export function getAppPreferences() {
  return appPreferencesQuery();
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

export async function setTextScalePreference(textScale: TextScale) {
  const values: NewAppPreferences = {
    id: 1,
    textScale,
    currencyCode: 'LKR',
    themeMode: 'system',
    updatedAt: new Date(),
  };

  await db.insert(appPreferences).values(values).onConflictDoUpdate({
    target: appPreferences.id,
    set: {
      textScale,
      updatedAt: new Date(),
    },
  });
}

export async function setCurrencyCodePreference(currencyCode: CurrencyCode) {
  const values: NewAppPreferences = {
    id: 1,
    textScale: 'medium',
    currencyCode,
    themeMode: 'system',
    updatedAt: new Date(),
  };

  await db.insert(appPreferences).values(values).onConflictDoUpdate({
    target: appPreferences.id,
    set: {
      currencyCode,
      updatedAt: new Date(),
    },
  });
}

export async function setThemeModePreference(themeMode: ThemeMode) {
  const values: NewAppPreferences = {
    id: 1,
    textScale: 'medium',
    currencyCode: 'LKR',
    themeMode,
    updatedAt: new Date(),
  };

  await db.insert(appPreferences).values(values).onConflictDoUpdate({
    target: appPreferences.id,
    set: {
      themeMode,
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
  const [preferences] = await appPreferencesQuery();
  const custom = await customCategoriesQuery();
  const items = await allExpensesQuery();

  return {
    version: 3,
    exportedAt: new Date().toISOString(),
    budgetSettings: budget
      ? {
          monthlyBudgetCents: budget.monthlyBudgetCents,
          updatedAt: budget.updatedAt.toISOString(),
        }
      : null,
    appPreferences: preferences
      ? {
          textScale: preferences.textScale,
          currencyCode: preferences.currencyCode,
          themeMode: preferences.themeMode,
          updatedAt: preferences.updatedAt.toISOString(),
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
  await db.delete(appPreferences);
}

export async function importBudgetData(payload: ExportPayload | LegacyExportPayload) {
  if (
    (payload.version !== 1 && payload.version !== 2 && payload.version !== 3) ||
    !Array.isArray(payload.transactions) ||
    !Array.isArray(payload.categories)
  ) {
    throw new Error('This file is not a valid Pocket Budget import.');
  }

  await resetBudgetData();

  if (payload.budgetSettings) {
    await setMonthlyBudget(payload.budgetSettings.monthlyBudgetCents);
  }

  if ('appPreferences' in payload && payload.appPreferences) {
    await db.insert(appPreferences).values({
      id: 1,
      textScale: payload.appPreferences.textScale,
      currencyCode: payload.appPreferences.currencyCode ?? 'LKR',
      themeMode: payload.appPreferences.themeMode ?? 'system',
      updatedAt: new Date(payload.appPreferences.updatedAt),
    }).onConflictDoUpdate({
      target: appPreferences.id,
      set: {
        textScale: payload.appPreferences.textScale,
        currencyCode: payload.appPreferences.currencyCode ?? 'LKR',
        themeMode: payload.appPreferences.themeMode ?? 'system',
        updatedAt: new Date(payload.appPreferences.updatedAt),
      },
    });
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
