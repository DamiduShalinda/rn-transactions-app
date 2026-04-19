import { sql } from 'drizzle-orm';
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const textScaleValues = ['smaller', 'small', 'medium', 'large', 'larger'] as const;
export const currencyCodeValues = ['LKR', 'USD', 'EUR', 'GBP', 'INR'] as const;
export const themeModeValues = ['system', 'light', 'dark'] as const;
export const transactionScopeValues = ['mine', 'hers', 'shared'] as const;
export const settlementStatusValues = ['none', 'open', 'partial', 'settled'] as const;
export const personKindValues = ['self', 'partner'] as const;
export const shareModeValues = ['equal', 'custom'] as const;

export type TextScale = (typeof textScaleValues)[number];
export type CurrencyCode = (typeof currencyCodeValues)[number];
export type ThemeMode = (typeof themeModeValues)[number];
export type TransactionScope = (typeof transactionScopeValues)[number];
export type SettlementStatus = (typeof settlementStatusValues)[number];
export type PersonKind = (typeof personKindValues)[number];
export type ShareMode = (typeof shareModeValues)[number];
export type TransactionType = 'expense' | 'loan';
export type PaymentStatus = 'paid' | 'unpaid';

export const people = sqliteTable('people', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  kind: text('kind', { enum: personKindValues }).notNull(),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
});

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
  scope: text('scope', { enum: transactionScopeValues }).notNull().default('mine'),
  ownerPersonId: text('owner_person_id'),
  createdByPersonId: text('created_by_person_id'),
  recordedForPersonId: text('recorded_for_person_id'),
  settlementStatus: text('settlement_status', { enum: settlementStatusValues }).notNull().default('none'),
  parentTransactionId: integer('parent_transaction_id'),
  notes: text('notes'),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }),
});

export const loanRepayments = sqliteTable('loan_repayments', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  transactionId: integer('transaction_id').notNull(),
  payerPersonId: text('payer_person_id').notNull(),
  receiverPersonId: text('receiver_person_id'),
  amountCents: integer('amount_cents').notNull(),
  paidAt: integer('paid_at', { mode: 'timestamp_ms' }).notNull(),
  createdByPersonId: text('created_by_person_id').notNull(),
  note: text('note'),
});

export const transactionContributions = sqliteTable('transaction_contributions', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  transactionId: integer('transaction_id').notNull(),
  personId: text('person_id').notNull(),
  amountCents: integer('amount_cents').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
});

export const transactionShares = sqliteTable('transaction_shares', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  transactionId: integer('transaction_id').notNull(),
  personId: text('person_id').notNull(),
  amountCents: integer('amount_cents').notNull(),
  shareMode: text('share_mode', { enum: shareModeValues }).notNull().default('custom'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
});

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

export type Person = typeof people.$inferSelect;
export type NewPerson = typeof people.$inferInsert;
export type Transaction = typeof transactions.$inferSelect;
export type NewTransaction = typeof transactions.$inferInsert;
export type LoanRepayment = typeof loanRepayments.$inferSelect;
export type NewLoanRepayment = typeof loanRepayments.$inferInsert;
export type TransactionContribution = typeof transactionContributions.$inferSelect;
export type NewTransactionContribution = typeof transactionContributions.$inferInsert;
export type TransactionShare = typeof transactionShares.$inferSelect;
export type NewTransactionShare = typeof transactionShares.$inferInsert;
export type BudgetSettings = typeof budgetSettings.$inferSelect;
export type NewBudgetSettings = typeof budgetSettings.$inferInsert;
export type AppPreferences = typeof appPreferences.$inferSelect;
export type NewAppPreferences = typeof appPreferences.$inferInsert;
export type CustomCategory = typeof customCategories.$inferSelect;
export type NewCustomCategory = typeof customCategories.$inferInsert;
