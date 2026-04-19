import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  lte,
  sql,
  sum,
} from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';

import { defaultExpenseCategories } from '@/constants/budget';
import {
  appPreferences,
  type CurrencyCode,
  customCategories,
  type NewAppPreferences,
  type NewBudgetSettings,
  type NewLoanRepayment,
  type NewPerson,
  type NewTransaction,
  type NewTransactionContribution,
  type NewTransactionShare,
  type PaymentStatus,
  people,
  type Person,
  budgetSettings,
  loanRepayments,
  type SettlementStatus,
  type ShareMode,
  transactionContributions,
  type TransactionScope,
  transactionShares,
  transactions,
  type TransactionType,
  type TextScale,
  type ThemeMode,
} from '@/db/schema';
import { getMonthDateRange } from '@/lib/budget';

const expoDb = openDatabaseSync('transactions.db', {
  enableChangeListener: true,
});

export const SELF_PERSON_ID = 'person_self';
export const PARTNER_PERSON_ID = 'person_partner';
export type ScopeFilter = TransactionScope | 'all';

function columnExists(table: string, column: string) {
  const rows = expoDb.getAllSync<{ name: string }>(`PRAGMA table_info(${table})`);
  return rows.some((row) => row.name === column);
}

function ensureColumn(table: string, column: string, ddl: string) {
  if (!columnExists(table, column)) {
    expoDb.execSync(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl};`);
  }
}

function seedDefaultPeople() {
  const existingPeople = expoDb.getAllSync<{ id: string }>('SELECT id FROM people');

  if (existingPeople.some((person) => person.id === SELF_PERSON_ID) && existingPeople.some((person) => person.id === PARTNER_PERSON_ID)) {
    return;
  }

  const now = Date.now();
  expoDb.execSync(`
    INSERT OR IGNORE INTO people (id, name, kind, is_active, created_at)
    VALUES
      ('${SELF_PERSON_ID}', 'Me', 'self', 1, ${now}),
      ('${PARTNER_PERSON_ID}', 'Partner', 'partner', 1, ${now});
  `);
}

function backfillLegacyTransactions() {
  expoDb.execSync(`
    UPDATE transactions
    SET
      scope = COALESCE(scope, 'mine'),
      owner_person_id = COALESCE(owner_person_id, '${SELF_PERSON_ID}'),
      created_by_person_id = COALESCE(created_by_person_id, '${SELF_PERSON_ID}'),
      settlement_status = CASE
        WHEN settlement_status IS NOT NULL THEN settlement_status
        WHEN payment_status = 'unpaid' THEN 'open'
        ELSE 'none'
      END,
      updated_at = COALESCE(updated_at, spent_at)
    WHERE owner_person_id IS NULL
       OR created_by_person_id IS NULL
       OR settlement_status IS NULL
       OR updated_at IS NULL;
  `);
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

    CREATE TABLE IF NOT EXISTS people (
      id text PRIMARY KEY NOT NULL,
      name text NOT NULL,
      kind text NOT NULL,
      is_active integer NOT NULL DEFAULT 1,
      created_at integer NOT NULL
    );

    CREATE TABLE IF NOT EXISTS loan_repayments (
      id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
      transaction_id integer NOT NULL,
      payer_person_id text NOT NULL,
      receiver_person_id text,
      amount_cents integer NOT NULL,
      paid_at integer NOT NULL,
      created_by_person_id text NOT NULL,
      note text
    );

    CREATE TABLE IF NOT EXISTS transaction_contributions (
      id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
      transaction_id integer NOT NULL,
      person_id text NOT NULL,
      amount_cents integer NOT NULL,
      created_at integer NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transaction_shares (
      id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
      transaction_id integer NOT NULL,
      person_id text NOT NULL,
      amount_cents integer NOT NULL,
      share_mode text NOT NULL DEFAULT 'custom',
      created_at integer NOT NULL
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

  ensureColumn('transactions', 'type', "text NOT NULL DEFAULT 'expense'");
  ensureColumn('transactions', 'payment_status', "text NOT NULL DEFAULT 'paid'");
  ensureColumn('transactions', 'scope', "text NOT NULL DEFAULT 'mine'");
  ensureColumn('transactions', 'owner_person_id', 'text');
  ensureColumn('transactions', 'created_by_person_id', 'text');
  ensureColumn('transactions', 'recorded_for_person_id', 'text');
  ensureColumn('transactions', 'settlement_status', "text NOT NULL DEFAULT 'none'");
  ensureColumn('transactions', 'parent_transaction_id', 'integer');
  ensureColumn('transactions', 'notes', 'text');
  ensureColumn('transactions', 'updated_at', 'integer');

  ensureColumn('app_preferences', 'text_scale', "text NOT NULL DEFAULT 'medium'");
  ensureColumn('app_preferences', 'currency_code', "text NOT NULL DEFAULT 'LKR'");
  ensureColumn('app_preferences', 'theme_mode', "text NOT NULL DEFAULT 'system'");

  seedDefaultPeople();
  backfillLegacyTransactions();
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

export type CreateTransactionInput = {
  title: string;
  category: string;
  totalAmountCents: number;
  spentAt: number;
  scope: TransactionScope;
  ownerPersonId?: string;
  createdByPersonId: string;
  recordedForPersonId?: string;
  paymentStatus: PaymentStatus;
  contributions?: Array<{
    personId: string;
    amountCents: number;
  }>;
  shares?: Array<{
    personId: string;
    amountCents: number;
    shareMode?: ShareMode;
  }>;
  notes?: string;
};

export type RecordLoanRepaymentInput = {
  transactionId: number;
  payerPersonId: string;
  receiverPersonId?: string;
  amountCents: number;
  paidAt?: number;
  createdByPersonId: string;
  note?: string;
};

type ExportTransaction = {
  id: number;
  title: string;
  amountCents: number;
  type: TransactionType;
  paymentStatus: PaymentStatus;
  category: string;
  spentAt: string;
  scope: TransactionScope;
  ownerPersonId: string | null;
  createdByPersonId: string | null;
  recordedForPersonId: string | null;
  settlementStatus: SettlementStatus;
  parentTransactionId: number | null;
  notes: string | null;
  updatedAt: string | null;
};

export type ExportPayload = {
  version: 4;
  exportedAt: string;
  budgetSettings: { monthlyBudgetCents: number; updatedAt: string } | null;
  appPreferences: { textScale: TextScale; currencyCode: CurrencyCode; themeMode: ThemeMode; updatedAt: string } | null;
  categories: string[];
  people: {
    id: string;
    name: string;
    kind: Person['kind'];
    isActive: boolean;
    createdAt: string;
  }[];
  transactions: ExportTransaction[];
  loanRepayments: {
    transactionId: number;
    payerPersonId: string;
    receiverPersonId: string | null;
    amountCents: number;
    paidAt: string;
    createdByPersonId: string;
    note: string | null;
  }[];
  transactionContributions: {
    transactionId: number;
    personId: string;
    amountCents: number;
    createdAt: string;
  }[];
  transactionShares: {
    transactionId: number;
    personId: string;
    amountCents: number;
    shareMode: ShareMode;
    createdAt: string;
  }[];
};

type LegacyExportPayload = {
  version: 1 | 2 | 3;
  exportedAt: string;
  budgetSettings: { monthlyBudgetCents: number; updatedAt: string } | null;
  appPreferences?: { textScale: TextScale; currencyCode?: CurrencyCode; themeMode?: ThemeMode; updatedAt: string } | null;
  categories: string[];
  transactions: {
    title: string;
    amountCents: number;
    type?: TransactionType;
    paymentStatus?: PaymentStatus;
    category: string;
    spentAt: string;
  }[];
};

function applyScopeFilter(scope: ScopeFilter) {
  return scope === 'all' ? undefined : eq(transactions.scope, scope);
}

function normalizeTransactionType(paymentStatus: PaymentStatus) {
  return paymentStatus === 'unpaid' ? 'loan' : 'expense';
}

function getDefaultOwnerForScope(scope: TransactionScope) {
  if (scope === 'hers') {
    return PARTNER_PERSON_ID;
  }

  return SELF_PERSON_ID;
}

export function recentExpensesQuery(limit = 5, scope: ScopeFilter = 'all') {
  const where = applyScopeFilter(scope);

  return where
    ? db.select().from(transactions).where(where).orderBy(desc(transactions.spentAt)).limit(limit)
    : db.select().from(transactions).orderBy(desc(transactions.spentAt)).limit(limit);
}

export function listRecentExpenses(limit = 20, scope: ScopeFilter = 'all') {
  return recentExpensesQuery(limit, scope);
}

export function expensesForMonthQuery(date = new Date(), scope: ScopeFilter = 'all') {
  const { start, end } = getMonthDateRange(date);
  const dateFilter = and(gte(transactions.spentAt, start), lte(transactions.spentAt, end));
  const scopeFilter = applyScopeFilter(scope);
  const where = scopeFilter ? and(dateFilter, scopeFilter) : dateFilter;

  return db.select().from(transactions).where(where).orderBy(desc(transactions.spentAt));
}

export function listExpensesForMonth(date = new Date(), scope: ScopeFilter = 'all') {
  return expensesForMonthQuery(date, scope);
}

export function allExpensesQuery(scope: ScopeFilter = 'all') {
  const where = applyScopeFilter(scope);

  return where
    ? db.select().from(transactions).where(where).orderBy(desc(transactions.spentAt))
    : db.select().from(transactions).orderBy(desc(transactions.spentAt));
}

export function transactionsByScopeQuery(scope: ScopeFilter = 'all', date?: Date) {
  if (!date) {
    return allExpensesQuery(scope);
  }

  return expensesForMonthQuery(date, scope);
}

export function peopleQuery() {
  return db.select().from(people).where(eq(people.isActive, true)).orderBy(asc(people.createdAt));
}

export function getPeople() {
  return peopleQuery();
}

export function openLoansByPersonQuery(personId: string) {
  return db
    .select()
    .from(transactions)
    .where(and(eq(transactions.type, 'loan'), eq(transactions.ownerPersonId, personId), inArray(transactions.settlementStatus, ['open', 'partial'])))
    .orderBy(desc(transactions.spentAt));
}

export async function transactionBreakdownQuery(transactionId: number) {
  const [transaction] = await db.select().from(transactions).where(eq(transactions.id, transactionId)).limit(1);

  if (!transaction) {
    return null;
  }

  const [repayments, contributions, shares] = await Promise.all([
    db.select().from(loanRepayments).where(eq(loanRepayments.transactionId, transactionId)).orderBy(desc(loanRepayments.paidAt)),
    db.select().from(transactionContributions).where(eq(transactionContributions.transactionId, transactionId)).orderBy(asc(transactionContributions.createdAt)),
    db.select().from(transactionShares).where(eq(transactionShares.transactionId, transactionId)).orderBy(asc(transactionShares.createdAt)),
  ]);

  const repaidTotalCents = repayments.reduce((sumValue, repayment) => sumValue + repayment.amountCents, 0);
  const contributionTotalCents = contributions.reduce((sumValue, contribution) => sumValue + contribution.amountCents, 0);
  const shareTotalCents = shares.reduce((sumValue, share) => sumValue + share.amountCents, 0);

  return {
    transaction,
    repayments,
    contributions,
    shares,
    repaidTotalCents,
    remainingLoanBalanceCents: Math.max(transaction.amountCents - repaidTotalCents, 0),
    contributionTotalCents,
    shareTotalCents,
  };
}

export async function balanceBetweenPeopleQuery(selfId = SELF_PERSON_ID, partnerId = PARTNER_PERSON_ID) {
  const [sharedTransactions, allContributions, allShares, allRepayments] = await Promise.all([
    db.select().from(transactions).where(eq(transactions.scope, 'shared')),
    db.select().from(transactionContributions),
    db.select().from(transactionShares),
    db.select().from(loanRepayments),
  ]);

  let netCents = 0;

  for (const transaction of sharedTransactions) {
    const contributions = allContributions.filter((row) => row.transactionId === transaction.id);
    const shares = allShares.filter((row) => row.transactionId === transaction.id);
    const selfPaid = contributions.filter((row) => row.personId === selfId).reduce((sumValue, row) => sumValue + row.amountCents, 0);
    const partnerPaid = contributions.filter((row) => row.personId === partnerId).reduce((sumValue, row) => sumValue + row.amountCents, 0);
    const selfShare = shares.filter((row) => row.personId === selfId).reduce((sumValue, row) => sumValue + row.amountCents, 0);
    const partnerShare = shares.filter((row) => row.personId === partnerId).reduce((sumValue, row) => sumValue + row.amountCents, 0);

    netCents += (selfPaid - selfShare) - (partnerPaid - partnerShare);
  }

  const trackedLoans = await db
    .select()
    .from(transactions)
    .where(and(eq(transactions.type, 'loan'), inArray(transactions.settlementStatus, ['open', 'partial', 'settled'])));

  for (const transaction of trackedLoans) {
    const repayments = allRepayments.filter((row) => row.transactionId === transaction.id);
    const remaining = Math.max(transaction.amountCents - repayments.reduce((sumValue, row) => sumValue + row.amountCents, 0), 0);

    if (remaining === 0) {
      continue;
    }

    if (transaction.ownerPersonId === PARTNER_PERSON_ID) {
      netCents -= remaining;
    } else {
      netCents += remaining;
    }
  }

  return {
    selfOwesPartnerCents: netCents < 0 ? Math.abs(netCents) : 0,
    partnerOwesSelfCents: netCents > 0 ? netCents : 0,
    netCents,
  };
}

export function monthlyBudgetQuery() {
  return db.select().from(budgetSettings).where(eq(budgetSettings.id, 1)).limit(1);
}

export function appPreferencesQuery() {
  return db.select().from(appPreferences).where(eq(appPreferences.id, 1)).limit(1);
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

export function peopleSummaryQuery() {
  return db.select().from(people).orderBy(asc(people.createdAt));
}

export function getMonthlyBudget() {
  return monthlyBudgetQuery();
}

export function getAppPreferences() {
  return appPreferencesQuery();
}

export async function listAllCategories() {
  const custom = await customCategoriesQuery();
  return [...defaultExpenseCategories, ...custom.map((item) => item.name)];
}

export async function createTransactionV2(input: CreateTransactionInput) {
  const ownerPersonId = input.ownerPersonId ?? getDefaultOwnerForScope(input.scope);
  const spentAt = new Date(input.spentAt);
  const now = new Date();
  const type = normalizeTransactionType(input.paymentStatus);
  const trimmedTitle = input.title.trim();
  const trimmedCategory = input.category.trim() || 'Other';
  const trimmedNotes = input.notes?.trim() || null;

  if (!trimmedTitle) {
    throw new Error('Transaction title cannot be empty.');
  }

  if (input.totalAmountCents <= 0) {
    throw new Error('Amount must be greater than zero.');
  }

  if (input.scope === 'shared') {
    const contributionTotal = input.contributions?.reduce((sumValue, row) => sumValue + row.amountCents, 0) ?? 0;
    const shareTotal = input.shares?.reduce((sumValue, row) => sumValue + row.amountCents, 0) ?? 0;

    if (input.contributions && contributionTotal !== input.totalAmountCents) {
      throw new Error('Shared contributions must add up to the total amount.');
    }

    if (input.shares && shareTotal !== input.totalAmountCents) {
      throw new Error('Shared shares must add up to the total amount.');
    }
  }

  const values: NewTransaction = {
    title: trimmedTitle,
    amountCents: input.totalAmountCents,
    type,
    paymentStatus: input.paymentStatus,
    category: trimmedCategory,
    spentAt,
    scope: input.scope,
    ownerPersonId,
    createdByPersonId: input.createdByPersonId,
    recordedForPersonId: input.recordedForPersonId ?? null,
    settlementStatus: input.paymentStatus === 'unpaid' ? 'open' : 'none',
    notes: trimmedNotes,
    updatedAt: now,
  };

  const inserted = await db.insert(transactions).values(values).returning({ id: transactions.id });
  const transactionId = inserted[0]?.id;

  if (!transactionId) {
    throw new Error('Unable to create transaction.');
  }

  if (input.scope === 'shared') {
    if (input.contributions?.length) {
      await upsertTransactionContributions(transactionId, input.contributions);
    }

    if (input.shares?.length) {
      await upsertTransactionShares(transactionId, input.shares);
    }
  }

  return transactionId;
}

export async function createExpense(input: ExpenseInput) {
  await createTransactionV2({
    title: input.title.trim(),
    category: input.category.trim(),
    totalAmountCents: input.amountCents,
    spentAt: input.spentAt.getTime(),
    scope: 'mine',
    ownerPersonId: SELF_PERSON_ID,
    createdByPersonId: SELF_PERSON_ID,
    paymentStatus: input.type === 'loan' ? (input.paymentStatus ?? 'unpaid') : 'paid',
  });
}

export async function deleteExpense(id: number) {
  await db.delete(loanRepayments).where(eq(loanRepayments.transactionId, id));
  await db.delete(transactionContributions).where(eq(transactionContributions.transactionId, id));
  await db.delete(transactionShares).where(eq(transactionShares.transactionId, id));
  await db.delete(transactions).where(eq(transactions.id, id));
}

export async function updateSettlementStatus(transactionId: number) {
  const [transaction] = await db.select().from(transactions).where(eq(transactions.id, transactionId)).limit(1);

  if (!transaction || transaction.type !== 'loan') {
    return null;
  }

  const [repaymentTotals] = await db
    .select({
      amountCents: sum(loanRepayments.amountCents),
    })
    .from(loanRepayments)
    .where(eq(loanRepayments.transactionId, transactionId));

  const repaidCents = Number(repaymentTotals?.amountCents ?? 0);
  let settlementStatus: SettlementStatus = 'open';
  let paymentStatus: PaymentStatus = 'unpaid';

  if (repaidCents <= 0) {
    settlementStatus = 'open';
  } else if (repaidCents < transaction.amountCents) {
    settlementStatus = 'partial';
  } else {
    settlementStatus = 'settled';
    paymentStatus = 'paid';
  }

  await db
    .update(transactions)
    .set({
      settlementStatus,
      paymentStatus,
      updatedAt: new Date(),
    })
    .where(eq(transactions.id, transactionId));

  return {
    settlementStatus,
    paymentStatus,
    repaidCents,
    remainingCents: Math.max(transaction.amountCents - repaidCents, 0),
  };
}

export async function recordLoanRepayment(input: RecordLoanRepaymentInput) {
  const [transaction] = await db.select().from(transactions).where(eq(transactions.id, input.transactionId)).limit(1);

  if (!transaction || transaction.type !== 'loan') {
    throw new Error('Loan transaction not found.');
  }

  const breakdown = await transactionBreakdownQuery(input.transactionId);
  const alreadyRepaid = breakdown?.repaidTotalCents ?? 0;

  if (input.amountCents <= 0) {
    throw new Error('Repayment amount must be greater than zero.');
  }

  if (alreadyRepaid + input.amountCents > transaction.amountCents) {
    throw new Error('Repayment amount exceeds the remaining balance.');
  }

  const values: NewLoanRepayment = {
    transactionId: input.transactionId,
    payerPersonId: input.payerPersonId,
    receiverPersonId: input.receiverPersonId ?? null,
    amountCents: input.amountCents,
    paidAt: new Date(input.paidAt ?? Date.now()),
    createdByPersonId: input.createdByPersonId,
    note: input.note?.trim() || null,
  };

  await db.insert(loanRepayments).values(values);
  return updateSettlementStatus(input.transactionId);
}

export async function upsertTransactionContributions(
  transactionId: number,
  rows: Array<{
    personId: string;
    amountCents: number;
  }>,
) {
  await db.delete(transactionContributions).where(eq(transactionContributions.transactionId, transactionId));

  if (rows.length === 0) {
    return;
  }

  const now = new Date();
  const values: NewTransactionContribution[] = rows.map((row) => ({
    transactionId,
    personId: row.personId,
    amountCents: row.amountCents,
    createdAt: now,
  }));

  await db.insert(transactionContributions).values(values);
}

export async function upsertTransactionShares(
  transactionId: number,
  rows: Array<{
    personId: string;
    amountCents: number;
    shareMode?: ShareMode;
  }>,
) {
  await db.delete(transactionShares).where(eq(transactionShares.transactionId, transactionId));

  if (rows.length === 0) {
    return;
  }

  const now = new Date();
  const values: NewTransactionShare[] = rows.map((row) => ({
    transactionId,
    personId: row.personId,
    amountCents: row.amountCents,
    shareMode: row.shareMode ?? 'custom',
    createdAt: now,
  }));

  await db.insert(transactionShares).values(values);
}

export async function toggleLoanPaymentStatus(id: number, nextStatus: PaymentStatus) {
  await db
    .update(transactions)
    .set({
      paymentStatus: nextStatus,
      settlementStatus: nextStatus === 'paid' ? 'settled' : 'open',
      updatedAt: new Date(),
    })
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

export async function updatePersonName(personId: string, name: string) {
  const trimmed = name.trim();

  if (!trimmed) {
    throw new Error('Name cannot be empty.');
  }

  await db.update(people).set({ name: trimmed }).where(eq(people.id, personId));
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

  await db.insert(customCategories).values({
    name: trimmed,
    createdAt: new Date(),
  });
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
  const [budget, preferences, custom, items, currentPeople, repayments, contributions, shares] = await Promise.all([
    monthlyBudgetQuery().then((rows) => rows[0] ?? null),
    appPreferencesQuery().then((rows) => rows[0] ?? null),
    customCategoriesQuery(),
    allExpensesQuery(),
    peopleQuery(),
    db.select().from(loanRepayments),
    db.select().from(transactionContributions),
    db.select().from(transactionShares),
  ]);

  return {
    version: 4,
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
    people: currentPeople.map((person) => ({
      id: person.id,
      name: person.name,
      kind: person.kind,
      isActive: person.isActive,
      createdAt: person.createdAt.toISOString(),
    })),
    transactions: items.map((item) => ({
      id: item.id,
      title: item.title,
      amountCents: item.amountCents,
      type: item.type,
      paymentStatus: item.paymentStatus,
      category: item.category,
      spentAt: item.spentAt.toISOString(),
      scope: item.scope,
      ownerPersonId: item.ownerPersonId ?? null,
      createdByPersonId: item.createdByPersonId ?? null,
      recordedForPersonId: item.recordedForPersonId ?? null,
      settlementStatus: item.settlementStatus,
      parentTransactionId: item.parentTransactionId ?? null,
      notes: item.notes ?? null,
      updatedAt: item.updatedAt ? item.updatedAt.toISOString() : null,
    })),
    loanRepayments: repayments.map((item) => ({
      transactionId: item.transactionId,
      payerPersonId: item.payerPersonId,
      receiverPersonId: item.receiverPersonId ?? null,
      amountCents: item.amountCents,
      paidAt: item.paidAt.toISOString(),
      createdByPersonId: item.createdByPersonId,
      note: item.note ?? null,
    })),
    transactionContributions: contributions.map((item) => ({
      transactionId: item.transactionId,
      personId: item.personId,
      amountCents: item.amountCents,
      createdAt: item.createdAt.toISOString(),
    })),
    transactionShares: shares.map((item) => ({
      transactionId: item.transactionId,
      personId: item.personId,
      amountCents: item.amountCents,
      shareMode: item.shareMode,
      createdAt: item.createdAt.toISOString(),
    })),
  };
}

export async function resetBudgetData() {
  await db.delete(loanRepayments);
  await db.delete(transactionContributions);
  await db.delete(transactionShares);
  await db.delete(transactions);
  await db.delete(customCategories);
  await db.delete(budgetSettings);
  await db.delete(appPreferences);
  await db.delete(people);
  seedDefaultPeople();
}

export async function importBudgetData(payload: ExportPayload | LegacyExportPayload) {
  if (
    (payload.version !== 1 && payload.version !== 2 && payload.version !== 3 && payload.version !== 4) ||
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

  if (payload.version === 4) {
    if (payload.people.length > 0) {
      await db.delete(people);
      const importedPeople: NewPerson[] = payload.people.map((item) => ({
        id: item.id,
        name: item.name.trim(),
        kind: item.kind,
        isActive: item.isActive,
        createdAt: new Date(item.createdAt),
      }));
      await db.insert(people).values(importedPeople);
    } else {
      seedDefaultPeople();
    }

    if (payload.transactions.length > 0) {
      const importedTransactions: NewTransaction[] = payload.transactions.map((item) => ({
        id: item.id,
        title: item.title.trim(),
        amountCents: item.amountCents,
        type: item.type === 'loan' ? 'loan' : 'expense',
        paymentStatus: item.paymentStatus === 'unpaid' ? 'unpaid' : 'paid',
        category: item.category.trim() || 'Other',
        spentAt: new Date(item.spentAt),
        scope: item.scope ?? 'mine',
        ownerPersonId: item.ownerPersonId ?? getDefaultOwnerForScope(item.scope ?? 'mine'),
        createdByPersonId: item.createdByPersonId ?? SELF_PERSON_ID,
        recordedForPersonId: item.recordedForPersonId ?? null,
        settlementStatus: item.settlementStatus ?? (item.paymentStatus === 'unpaid' ? 'open' : 'none'),
        parentTransactionId: item.parentTransactionId ?? null,
        notes: item.notes ?? null,
        updatedAt: item.updatedAt ? new Date(item.updatedAt) : new Date(item.spentAt),
      }));

      await db.insert(transactions).values(importedTransactions);
    }

    for (const item of payload.loanRepayments) {
      await db.insert(loanRepayments).values({
        transactionId: item.transactionId,
        payerPersonId: item.payerPersonId,
        receiverPersonId: item.receiverPersonId ?? null,
        amountCents: item.amountCents,
        paidAt: new Date(item.paidAt),
        createdByPersonId: item.createdByPersonId,
        note: item.note ?? null,
      });
    }

    for (const item of payload.transactionContributions) {
      await db.insert(transactionContributions).values({
        transactionId: item.transactionId,
        personId: item.personId,
        amountCents: item.amountCents,
        createdAt: new Date(item.createdAt),
      });
    }

    for (const item of payload.transactionShares) {
      await db.insert(transactionShares).values({
        transactionId: item.transactionId,
        personId: item.personId,
        amountCents: item.amountCents,
        shareMode: item.shareMode,
        createdAt: new Date(item.createdAt),
      });
    }

    return;
  }

  if (payload.transactions.length > 0) {
    const importedTransactions: NewTransaction[] = payload.transactions.map((item) => ({
      title: item.title.trim(),
      amountCents: item.amountCents,
      type: item.type === 'loan' ? 'loan' : normalizeTransactionType(item.paymentStatus === 'unpaid' ? 'unpaid' : 'paid'),
      paymentStatus: item.paymentStatus === 'unpaid' ? 'unpaid' : 'paid',
      category: item.category.trim() || 'Other',
      spentAt: new Date(item.spentAt),
      scope: 'mine',
      ownerPersonId: SELF_PERSON_ID,
      createdByPersonId: SELF_PERSON_ID,
      recordedForPersonId: null,
      settlementStatus: item.paymentStatus === 'unpaid' ? 'open' : 'none',
      notes: null,
      updatedAt: new Date(item.spentAt),
    }));

    await db.insert(transactions).values(importedTransactions);
  }
}
