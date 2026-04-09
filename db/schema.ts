import { sql } from 'drizzle-orm';
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const textScaleValues = ['smaller', 'small', 'medium', 'large', 'larger'] as const;
export const currencyCodeValues = ['LKR', 'USD', 'EUR', 'GBP', 'INR'] as const;
export const themeModeValues = ['system', 'light', 'dark'] as const;
export type TextScale = (typeof textScaleValues)[number];
export type CurrencyCode = (typeof currencyCodeValues)[number];
export type ThemeMode = (typeof themeModeValues)[number];

export const transactions = sqliteTable('transactions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  amountCents: integer('amount_cents').notNull(),
  type: text('type', { enum: ['expense', 'loan'] }).notNull().default('expense'),
  paymentStatus: text('payment_status', { enum: ['paid', 'unpaid'] }).notNull().default('paid'),
  category: text('category').notNull(),
  spentAt: integer('spent_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export type TransactionType = 'expense' | 'loan';
export type PaymentStatus = 'paid' | 'unpaid';

export const budgetSettings = sqliteTable('budget_settings', {
  id: integer('id').primaryKey(),
  monthlyBudgetCents: integer('monthly_budget_cents').notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export const appPreferences = sqliteTable('app_preferences', {
  id: integer('id').primaryKey(),
  textScale: text('text_scale', { enum: textScaleValues }).notNull().default('medium'),
  currencyCode: text('currency_code', { enum: currencyCodeValues }).notNull().default('LKR'),
  themeMode: text('theme_mode', { enum: themeModeValues }).notNull().default('system'),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export const customCategories = sqliteTable('custom_categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull().unique(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export type Transaction = typeof transactions.$inferSelect;
export type NewTransaction = typeof transactions.$inferInsert;
export type BudgetSettings = typeof budgetSettings.$inferSelect;
export type NewBudgetSettings = typeof budgetSettings.$inferInsert;
export type AppPreferences = typeof appPreferences.$inferSelect;
export type NewAppPreferences = typeof appPreferences.$inferInsert;
export type CustomCategory = typeof customCategories.$inferSelect;
export type NewCustomCategory = typeof customCategories.$inferInsert;
