import { sql } from 'drizzle-orm';
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const textScaleValues = ['smaller', 'small', 'medium', 'large', 'larger'] as const;
export const currencyCodeValues = ['LKR', 'USD', 'EUR', 'GBP', 'INR'] as const;
export const themeModeValues = ['system', 'light', 'dark'] as const;

export const spaceTypeValues = ['personal', 'trip', 'home', 'couple', 'friends', 'event'] as const;
export const memberRoleValues = ['owner', 'member'] as const;
export const expenseTypeValues = ['personal', 'shared'] as const;
export const paymentStatusValues = ['paid', 'unpaid'] as const;
export const splitStrategyValues = ['equal', 'exact', 'percentage', 'shares'] as const;
export const budgetStatusValues = ['safe', 'near_limit', 'over_budget'] as const;

export type TextScale = (typeof textScaleValues)[number];
export type CurrencyCode = (typeof currencyCodeValues)[number];
export type ThemeMode = (typeof themeModeValues)[number];

export type SpaceType = (typeof spaceTypeValues)[number];
export type MemberRole = (typeof memberRoleValues)[number];
export type ExpenseType = (typeof expenseTypeValues)[number];
export type PaymentStatus = (typeof paymentStatusValues)[number];
export type SplitStrategy = (typeof splitStrategyValues)[number];
export type BudgetStatus = (typeof budgetStatusValues)[number];

export const appPreferences = sqliteTable('app_preferences', {
  id: integer('id').primaryKey(),
  textScale: text('text_scale', { enum: textScaleValues }).notNull().default('medium'),
  currencyCode: text('currency_code', { enum: currencyCodeValues }).notNull().default('LKR'),
  themeMode: text('theme_mode', { enum: themeModeValues }).notNull().default('system'),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export const spaces = sqliteTable('spaces', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  type: text('type', { enum: spaceTypeValues }).notNull(),
  isArchived: integer('is_archived', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export const spaceMembers = sqliteTable('space_members', {
  id: text('id').primaryKey(),
  spaceId: text('space_id').notNull(),
  name: text('name').notNull(),
  role: text('role', { enum: memberRoleValues }).notNull().default('member'),
  isCurrentUser: integer('is_current_user', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export const categories = sqliteTable('categories', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  icon: text('icon').notNull(),
  color: text('color').notNull(),
  isDefault: integer('is_default', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export const budgets = sqliteTable('budgets', {
  id: text('id').primaryKey(),
  spaceId: text('space_id').notNull(),
  name: text('name').notNull(),
  limitCents: integer('limit_cents').notNull(),
  period: text('period').notNull().default('monthly'),
  startsAt: integer('starts_at', { mode: 'timestamp_ms' }),
  endsAt: integer('ends_at', { mode: 'timestamp_ms' }),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export const expenses = sqliteTable('expenses', {
  id: text('id').primaryKey(),
  spaceId: text('space_id').notNull(),
  categoryId: text('category_id').notNull(),
  title: text('title').notNull(),
  amountCents: integer('amount_cents').notNull(),
  spentAt: integer('spent_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
  expenseType: text('expense_type', { enum: expenseTypeValues }).notNull().default('personal'),
  paymentStatus: text('payment_status', { enum: paymentStatusValues }).notNull().default('paid'),
  paidByMemberId: text('paid_by_member_id'),
  notes: text('notes'),
  merchant: text('merchant'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export const expenseShares = sqliteTable('expense_shares', {
  id: text('id').primaryKey(),
  expenseId: text('expense_id').notNull(),
  memberId: text('member_id').notNull(),
  amountCents: integer('amount_cents').notNull(),
  percentage: integer('percentage'),
  shares: integer('shares'),
  strategy: text('strategy', { enum: splitStrategyValues }).notNull().default('equal'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export const expenseAllocations = sqliteTable('expense_allocations', {
  id: text('id').primaryKey(),
  expenseId: text('expense_id').notNull(),
  budgetId: text('budget_id').notNull(),
  amountCents: integer('amount_cents').notNull(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export const settlements = sqliteTable('settlements', {
  id: text('id').primaryKey(),
  spaceId: text('space_id').notNull(),
  fromMemberId: text('from_member_id').notNull(),
  toMemberId: text('to_member_id').notNull(),
  amountCents: integer('amount_cents').notNull(),
  note: text('note'),
  settledAt: integer('settled_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export const attachments = sqliteTable('attachments', {
  id: text('id').primaryKey(),
  expenseId: text('expense_id').notNull(),
  uri: text('uri').notNull(),
  mimeType: text('mime_type'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export type AppPreferences = typeof appPreferences.$inferSelect;

export type Space = typeof spaces.$inferSelect;
export type SpaceMember = typeof spaceMembers.$inferSelect;
export type Budget = typeof budgets.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Expense = typeof expenses.$inferSelect;
export type ExpenseShare = typeof expenseShares.$inferSelect;
export type ExpenseAllocation = typeof expenseAllocations.$inferSelect;
export type Settlement = typeof settlements.$inferSelect;
export type Attachment = typeof attachments.$inferSelect;
