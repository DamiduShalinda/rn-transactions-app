import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  lte,
  sql,
} from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';

import {
  appPreferences,
  attachments,
  budgets,
  categories,
  type CurrencyCode,
  expenseAllocations,
  expenses,
  expenseShares,
  paymentStatusValues,
  type PaymentStatus,
  type SpaceType,
  spaces,
  spaceMembers,
  splitStrategyValues,
  type SplitStrategy,
  settlements,
  type TextScale,
  type ThemeMode,
  type ExpenseType,
} from '@/db/schema';

const expoDb = openDatabaseSync('transactions.db', {
  enableChangeListener: true,
});

const SCHEMA_VERSION = 3;

export const PERSONAL_SPACE_ID = 'space_personal';
export const HOME_SPACE_ID = 'space_home';
export const CURRENT_USER_MEMBER_ID = 'member_me';
export const PARTNER_MEMBER_ID = 'member_partner';
export const DEFAULT_BUDGET_ID = 'budget_monthly';

function uid(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
}

function currentSchemaVersion() {
  expoDb.execSync('CREATE TABLE IF NOT EXISTS app_meta (key text PRIMARY KEY NOT NULL, value text NOT NULL);');
  const rows = expoDb.getAllSync<{ value: string }>("SELECT value FROM app_meta WHERE key = 'schema_version' LIMIT 1;");
  if (!rows[0]?.value) {
    return 0;
  }

  return Number(rows[0].value) || 0;
}

function resetForFreshStart() {
  expoDb.execSync(`
    DROP TABLE IF EXISTS transactions;
    DROP TABLE IF EXISTS people;
    DROP TABLE IF EXISTS loan_repayments;
    DROP TABLE IF EXISTS transaction_contributions;
    DROP TABLE IF EXISTS transaction_shares;
    DROP TABLE IF EXISTS budget_settings;
    DROP TABLE IF EXISTS custom_categories;

    DROP TABLE IF EXISTS attachments;
    DROP TABLE IF EXISTS settlements;
    DROP TABLE IF EXISTS expense_allocations;
    DROP TABLE IF EXISTS expense_shares;
    DROP TABLE IF EXISTS expenses;
    DROP TABLE IF EXISTS budgets;
    DROP TABLE IF EXISTS categories;
    DROP TABLE IF EXISTS space_members;
    DROP TABLE IF EXISTS spaces;

    CREATE TABLE IF NOT EXISTS app_preferences (
      id integer PRIMARY KEY NOT NULL,
      text_scale text NOT NULL DEFAULT 'medium',
      currency_code text NOT NULL DEFAULT 'LKR',
      theme_mode text NOT NULL DEFAULT 'system',
      updated_at integer DEFAULT (unixepoch() * 1000) NOT NULL
    );

    CREATE TABLE IF NOT EXISTS spaces (
      id text PRIMARY KEY NOT NULL,
      name text NOT NULL,
      type text NOT NULL,
      is_archived integer NOT NULL DEFAULT 0,
      created_at integer NOT NULL,
      updated_at integer NOT NULL
    );

    CREATE TABLE IF NOT EXISTS space_members (
      id text PRIMARY KEY NOT NULL,
      space_id text NOT NULL,
      name text NOT NULL,
      role text NOT NULL DEFAULT 'member',
      is_current_user integer NOT NULL DEFAULT 0,
      created_at integer NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id text PRIMARY KEY NOT NULL,
      name text NOT NULL,
      icon text NOT NULL,
      color text NOT NULL,
      is_default integer NOT NULL DEFAULT 1,
      created_at integer NOT NULL
    );

    CREATE TABLE IF NOT EXISTS budgets (
      id text PRIMARY KEY NOT NULL,
      space_id text NOT NULL,
      name text NOT NULL,
      limit_cents integer NOT NULL,
      period text NOT NULL DEFAULT 'monthly',
      starts_at integer,
      ends_at integer,
      is_active integer NOT NULL DEFAULT 1,
      created_at integer NOT NULL,
      updated_at integer NOT NULL
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id text PRIMARY KEY NOT NULL,
      space_id text NOT NULL,
      category_id text NOT NULL,
      title text NOT NULL,
      amount_cents integer NOT NULL,
      spent_at integer NOT NULL,
      expense_type text NOT NULL DEFAULT 'personal',
      payment_status text NOT NULL DEFAULT 'paid',
      paid_by_member_id text,
      notes text,
      merchant text,
      created_at integer NOT NULL,
      updated_at integer NOT NULL
    );

    CREATE TABLE IF NOT EXISTS expense_shares (
      id text PRIMARY KEY NOT NULL,
      expense_id text NOT NULL,
      member_id text NOT NULL,
      amount_cents integer NOT NULL,
      percentage integer,
      shares integer,
      strategy text NOT NULL DEFAULT 'equal',
      created_at integer NOT NULL
    );

    CREATE TABLE IF NOT EXISTS expense_allocations (
      id text PRIMARY KEY NOT NULL,
      expense_id text NOT NULL,
      budget_id text NOT NULL,
      amount_cents integer NOT NULL,
      created_at integer NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settlements (
      id text PRIMARY KEY NOT NULL,
      space_id text NOT NULL,
      from_member_id text NOT NULL,
      to_member_id text NOT NULL,
      amount_cents integer NOT NULL,
      note text,
      settled_at integer NOT NULL
    );

    CREATE TABLE IF NOT EXISTS attachments (
      id text PRIMARY KEY NOT NULL,
      expense_id text NOT NULL,
      uri text NOT NULL,
      mime_type text,
      created_at integer NOT NULL
    );

    INSERT OR REPLACE INTO app_meta (key, value)
    VALUES ('schema_version', '${SCHEMA_VERSION}');
  `);
}

function ensurePreferencesRow() {
  expoDb.execSync(`
    INSERT OR IGNORE INTO app_preferences (id, text_scale, currency_code, theme_mode, updated_at)
    VALUES (1, 'medium', 'LKR', 'system', ${Date.now()});
  `);
}

const defaultCategories = [
  { id: 'cat_food', name: 'Food', icon: '🍔', color: '#7D9A7D' },
  { id: 'cat_transport', name: 'Transport', icon: '🚌', color: '#6D8DA3' },
  { id: 'cat_bills', name: 'Bills', icon: '🧾', color: '#8A8E7A' },
  { id: 'cat_shopping', name: 'Shopping', icon: '🛍️', color: '#9B8A7A' },
  { id: 'cat_health', name: 'Health', icon: '❤️', color: '#8F7F7F' },
  { id: 'cat_other', name: 'Other', icon: '🧩', color: '#7D858F' },
];

function seedDefaults() {
  const now = Date.now();

  expoDb.execSync(`
    INSERT OR IGNORE INTO spaces (id, name, type, is_archived, created_at, updated_at)
    VALUES
      ('${PERSONAL_SPACE_ID}', 'Personal', 'personal', 0, ${now}, ${now}),
      ('${HOME_SPACE_ID}', 'Home', 'home', 0, ${now}, ${now});

    INSERT OR IGNORE INTO space_members (id, space_id, name, role, is_current_user, created_at)
    VALUES
      ('${CURRENT_USER_MEMBER_ID}', '${HOME_SPACE_ID}', 'Me', 'owner', 1, ${now}),
      ('${PARTNER_MEMBER_ID}', '${HOME_SPACE_ID}', 'Partner', 'member', 0, ${now});

    INSERT OR IGNORE INTO budgets (id, space_id, name, limit_cents, period, starts_at, ends_at, is_active, created_at, updated_at)
    VALUES ('${DEFAULT_BUDGET_ID}', '${PERSONAL_SPACE_ID}', 'Monthly Budget', 2500000, 'monthly', NULL, NULL, 1, ${now}, ${now});
  `);

  defaultCategories.forEach((category) => {
    expoDb.execSync(`
      INSERT OR IGNORE INTO categories (id, name, icon, color, is_default, created_at)
      VALUES ('${category.id}', '${category.name}', '${category.icon}', '${category.color}', 1, ${now});
    `);
  });
}

function normalizeDefaultCategoryEmojis() {
  defaultCategories.forEach((category) => {
    expoDb.execSync(`
      UPDATE categories
      SET icon = '${category.icon}'
      WHERE id = '${category.id}' AND is_default = 1;
    `);
  });
}

function ensureDatabaseSchema() {
  const version = currentSchemaVersion();
  if (version < SCHEMA_VERSION) {
    resetForFreshStart();
  }
  ensurePreferencesRow();
  seedDefaults();
}

ensureDatabaseSchema();
normalizeDefaultCategoryEmojis();

export const db = drizzle(expoDb);

export type CreateSpaceInput = {
  name: string;
  type: SpaceType;
  members?: string[];
  budgetLimitCents?: number;
};

export type CreateBudgetInput = {
  spaceId: string;
  name: string;
  limitCents: number;
};

export type CreateCategoryInput = {
  name: string;
  icon: string;
  color: string;
};

export type ExpenseShareInput = {
  memberId: string;
  amountCents: number;
  percentage?: number;
  shares?: number;
};

export type CreateExpenseInput = {
  title: string;
  amountCents: number;
  categoryId: string;
  spaceId: string;
  spentAt: number;
  paymentStatus: PaymentStatus;
  expenseType: ExpenseType;
  paidByMemberId?: string;
  merchant?: string;
  notes?: string;
  allocationBudgetIds?: string[];
  shares?: ExpenseShareInput[];
  splitStrategy?: SplitStrategy;
};

export type UpdateExpenseInput = Partial<Omit<CreateExpenseInput, 'spaceId'>> & {
  id: string;
};

export type ExpenseFilterInput = {
  search?: string;
  quick?: 'all' | 'today' | 'week' | 'month';
  budgetIds?: string[];
  paymentStatus?: PaymentStatus | 'all';
  type?: ExpenseType | 'all';
  categoryIds?: string[];
  spaceIds?: string[];
  dateFrom?: number;
  dateTo?: number;
};

export function appPreferencesQuery() {
  return db.select().from(appPreferences).where(eq(appPreferences.id, 1)).limit(1);
}

export async function setTextScalePreference(value: TextScale) {
  await db.insert(appPreferences).values({ id: 1, textScale: value, updatedAt: new Date() }).onConflictDoUpdate({
    target: appPreferences.id,
    set: { textScale: value, updatedAt: new Date() },
  });
}

export async function setCurrencyCodePreference(value: CurrencyCode) {
  await db.insert(appPreferences).values({ id: 1, currencyCode: value, updatedAt: new Date() }).onConflictDoUpdate({
    target: appPreferences.id,
    set: { currencyCode: value, updatedAt: new Date() },
  });
}

export async function setThemeModePreference(value: ThemeMode) {
  await db.insert(appPreferences).values({ id: 1, themeMode: value, updatedAt: new Date() }).onConflictDoUpdate({
    target: appPreferences.id,
    set: { themeMode: value, updatedAt: new Date() },
  });
}

export function spacesQuery() {
  return db.select().from(spaces).where(eq(spaces.isArchived, false)).orderBy(asc(spaces.name));
}

export function groupsQuery() {
  return db.select().from(spaces).where(and(eq(spaces.isArchived, false), inArray(spaces.type, ['trip', 'home', 'couple', 'friends', 'event']))).orderBy(asc(spaces.name));
}

export function spaceMembersQuery(spaceId: string) {
  return db.select().from(spaceMembers).where(eq(spaceMembers.spaceId, spaceId)).orderBy(asc(spaceMembers.name));
}

export function categoriesQuery() {
  return db.select().from(categories).orderBy(asc(categories.name));
}

export function budgetsQuery() {
  return db.select().from(budgets).where(eq(budgets.isActive, true)).orderBy(asc(budgets.name));
}

export function expensesQuery(limit?: number) {
  const base = db
    .select({
      id: expenses.id,
      title: expenses.title,
      amountCents: expenses.amountCents,
      spentAt: expenses.spentAt,
      spaceId: expenses.spaceId,
      categoryId: expenses.categoryId,
      paymentStatus: expenses.paymentStatus,
      expenseType: expenses.expenseType,
      merchant: expenses.merchant,
      categoryName: categories.name,
      categoryIcon: categories.icon,
      categoryColor: categories.color,
    })
    .from(expenses)
    .leftJoin(categories, eq(categories.id, expenses.categoryId))
    .orderBy(desc(expenses.spentAt));

  return typeof limit === 'number' ? base.limit(limit) : base;
}

export function expenseAllocationsQuery() {
  return db.select().from(expenseAllocations);
}

export function expenseSharesQuery() {
  return db.select().from(expenseShares);
}

export function todayExpensesQuery() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  return db.select().from(expenses).where(and(gte(expenses.spentAt, start), lte(expenses.spentAt, end)));
}

export function monthExpensesQuery() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

  return db.select().from(expenses).where(and(gte(expenses.spentAt, start), lte(expenses.spentAt, end)));
}

export async function createSpace(input: CreateSpaceInput) {
  const id = uid('space');
  const now = new Date();
  await db.insert(spaces).values({
    id,
    name: input.name.trim(),
    type: input.type,
    isArchived: false,
    createdAt: now,
    updatedAt: now,
  });

  if (input.members?.length) {
    for (const memberName of input.members) {
      const trimmed = memberName.trim();
      if (!trimmed) {
        continue;
      }
      await db.insert(spaceMembers).values({
        id: uid('member'),
        spaceId: id,
        name: trimmed,
        role: 'member',
        isCurrentUser: false,
        createdAt: now,
      });
    }
  }

  if (typeof input.budgetLimitCents === 'number' && input.budgetLimitCents > 0) {
    await db.insert(budgets).values({
      id: uid('budget'),
      spaceId: id,
      name: `${input.name.trim()} Budget`,
      limitCents: input.budgetLimitCents,
      period: 'monthly',
      startsAt: null,
      endsAt: null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
  }

  return id;
}

export async function createBudget(input: CreateBudgetInput) {
  const id = uid('budget');
  const now = new Date();
  await db.insert(budgets).values({
    id,
    spaceId: input.spaceId,
    name: input.name.trim(),
    limitCents: input.limitCents,
    period: 'monthly',
    startsAt: null,
    endsAt: null,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  });

  return id;
}

export async function createCategory(input: CreateCategoryInput) {
  const id = uid('cat');
  const now = new Date();
  await db.insert(categories).values({
    id,
    name: input.name.trim(),
    icon: input.icon,
    color: input.color,
    isDefault: false,
    createdAt: now,
  });

  return id;
}

export async function updateCategory(input: { id: string; name: string; icon: string; color: string }) {
  await db.update(categories).set({
    name: input.name.trim(),
    icon: input.icon,
    color: input.color,
  }).where(eq(categories.id, input.id));
}

export async function deleteCategory(categoryId: string) {
  if (categoryId === 'cat_other') {
    throw new Error('Cannot delete fallback category.');
  }

  await db.update(expenses).set({
    categoryId: 'cat_other',
  }).where(eq(expenses.categoryId, categoryId));

  await db.delete(categories).where(eq(categories.id, categoryId));
}

export async function getCategoryUsageMap() {
  const rows = await db
    .select({
      categoryId: expenses.categoryId,
      count: sql<number>`count(*)`,
    })
    .from(expenses)
    .groupBy(expenses.categoryId);

  return new Map(rows.map((row) => [row.categoryId, Number(row.count) || 0]));
}

export async function createExpense(input: CreateExpenseInput) {
  const id = uid('expense');
  const now = new Date();

  if (!paymentStatusValues.includes(input.paymentStatus)) {
    throw new Error('Invalid payment status.');
  }

  if (input.splitStrategy && !splitStrategyValues.includes(input.splitStrategy)) {
    throw new Error('Invalid split strategy.');
  }

  await db.insert(expenses).values({
    id,
    title: input.title.trim() || 'Expense',
    amountCents: input.amountCents,
    categoryId: input.categoryId,
    spaceId: input.spaceId,
    spentAt: new Date(input.spentAt),
    expenseType: input.expenseType,
    paymentStatus: input.paymentStatus,
    paidByMemberId: input.paidByMemberId ?? null,
    merchant: input.merchant ?? null,
    notes: input.notes ?? null,
    createdAt: now,
    updatedAt: now,
  });

  if (input.allocationBudgetIds?.length) {
    for (const budgetId of input.allocationBudgetIds) {
      await db.insert(expenseAllocations).values({
        id: uid('alloc'),
        expenseId: id,
        budgetId,
        amountCents: input.amountCents,
        createdAt: now,
      });
    }
  }

  if (input.expenseType === 'shared' && input.shares?.length) {
    for (const share of input.shares) {
      await db.insert(expenseShares).values({
        id: uid('share'),
        expenseId: id,
        memberId: share.memberId,
        amountCents: share.amountCents,
        percentage: share.percentage ?? null,
        shares: share.shares ?? null,
        strategy: input.splitStrategy ?? 'equal',
        createdAt: now,
      });
    }
  }

  return id;
}

export async function updateExpense(input: UpdateExpenseInput) {
  const now = new Date();
  await db.update(expenses).set({
    title: input.title,
    amountCents: input.amountCents,
    categoryId: input.categoryId,
    spentAt: input.spentAt ? new Date(input.spentAt) : undefined,
    expenseType: input.expenseType,
    paymentStatus: input.paymentStatus,
    paidByMemberId: input.paidByMemberId,
    merchant: input.merchant,
    notes: input.notes,
    updatedAt: now,
  }).where(eq(expenses.id, input.id));
}

export async function deleteExpense(expenseId: string) {
  await db.delete(expenseShares).where(eq(expenseShares.expenseId, expenseId));
  await db.delete(expenseAllocations).where(eq(expenseAllocations.expenseId, expenseId));
  await db.delete(attachments).where(eq(attachments.expenseId, expenseId));
  await db.delete(expenses).where(eq(expenses.id, expenseId));
}

export async function getBudgetSpentMap() {
  const rows = await db
    .select({
      budgetId: expenseAllocations.budgetId,
      total: sql<number>`coalesce(sum(${expenseAllocations.amountCents}), 0)`,
    })
    .from(expenseAllocations)
    .groupBy(expenseAllocations.budgetId);

  return new Map(rows.map((row) => [row.budgetId, Number(row.total) || 0]));
}

export async function getGroupBalanceSummary(spaceId: string, currentUserId = CURRENT_USER_MEMBER_ID) {
  const rows = await db
    .select({
      expenseId: expenses.id,
      amountCents: expenses.amountCents,
      paidByMemberId: expenses.paidByMemberId,
    })
    .from(expenses)
    .where(and(eq(expenses.spaceId, spaceId), eq(expenses.expenseType, 'shared')));

  const shareRows = await db
    .select()
    .from(expenseShares)
    .where(inArray(expenseShares.expenseId, rows.map((row) => row.expenseId).length ? rows.map((row) => row.expenseId) : ['_none_']));

  let balance = 0;
  for (const expense of rows) {
    if (expense.paidByMemberId === currentUserId) {
      balance += expense.amountCents;
    }
    const myShare = shareRows
      .filter((share) => share.expenseId === expense.expenseId && share.memberId === currentUserId)
      .reduce((sum, share) => sum + share.amountCents, 0);
    balance -= myShare;
  }

  return balance;
}

export async function getTotalSpentInSpace(spaceId: string) {
  const rows = await db
    .select({ total: sql<number>`coalesce(sum(${expenses.amountCents}), 0)` })
    .from(expenses)
    .where(eq(expenses.spaceId, spaceId));

  return Number(rows[0]?.total ?? 0);
}

export async function getSpaceMemberCountMap() {
  const rows = await db
    .select({
      spaceId: spaceMembers.spaceId,
      count: sql<number>`count(*)`,
    })
    .from(spaceMembers)
    .groupBy(spaceMembers.spaceId);

  return new Map(rows.map((row) => [row.spaceId, Number(row.count) || 0]));
}

export async function getCategoryIdByName(name: string) {
  const rows = await db.select().from(categories).where(eq(categories.name, name)).limit(1);
  return rows[0]?.id ?? null;
}

export async function setCurrentUserName(name: string) {
  await db.update(spaceMembers).set({ name: name.trim() }).where(eq(spaceMembers.id, CURRENT_USER_MEMBER_ID));
}

export async function setPartnerName(name: string) {
  await db.update(spaceMembers).set({ name: name.trim() }).where(eq(spaceMembers.id, PARTNER_MEMBER_ID));
}

export function householdMembersQuery() {
  return db.select().from(spaceMembers).where(eq(spaceMembers.spaceId, HOME_SPACE_ID)).orderBy(asc(spaceMembers.createdAt));
}

export type ExportPayload = {
  version: number;
  exportedAt: string;
  expenses?: number;
  budgetSettings?: { monthlyBudgetCents: number; updatedAt: string } | null;
  appPreferences?: { textScale: TextScale; currencyCode: CurrencyCode; themeMode: ThemeMode; updatedAt: string } | null;
  categories?: string[];
  people?: Array<{ id: string; name: string; kind: string; isActive: boolean; createdAt: string }>;
  transactions?: unknown[];
  loanRepayments?: unknown[];
  transactionContributions?: unknown[];
  transactionShares?: unknown[];
};
