import { desc, eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';

import * as schema from '@/db/schema';

const expoDb = openDatabaseSync('transactions.db', {
  enableChangeListener: true,
});

export const db = drizzle(expoDb, { schema });

const starterTransactions: Pick<schema.NewTransaction, 'title' | 'amountCents' | 'kind' | 'category'>[] = [
  {
    title: 'Salary payout',
    amountCents: 325000,
    kind: 'income',
    category: 'Income',
  },
  {
    title: 'Groceries',
    amountCents: 18450,
    kind: 'expense',
    category: 'Food',
  },
  {
    title: 'Metro card top-up',
    amountCents: 6200,
    kind: 'expense',
    category: 'Transport',
  },
];

export async function loadSampleTransactions() {
  const [{ count }] = await db.select({ count: sql<number>`count(*)` }).from(schema.transactions);

  if (count > 0) {
    return;
  }

  await db.insert(schema.transactions).values(starterTransactions);
}

export async function addDemoTransaction() {
  const now = Date.now();

  await db.insert(schema.transactions).values({
    title: `Coffee ${new Date(now).toLocaleTimeString()}`,
    amountCents: 650,
    kind: 'expense',
    category: 'Food',
    createdAt: new Date(now),
  });
}

export async function clearTransactions() {
  await db.delete(schema.transactions);
}

export const latestTransactionsQuery = db
  .select()
  .from(schema.transactions)
  .orderBy(desc(schema.transactions.createdAt));

export async function findTransactionById(id: number) {
  const [transaction] = await db
    .select()
    .from(schema.transactions)
    .where(eq(schema.transactions.id, id))
    .limit(1);

  return transaction ?? null;
}
