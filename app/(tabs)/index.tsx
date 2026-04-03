import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';

import ParallaxScrollView from '@/components/parallax-scroll-view';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { addDemoTransaction, clearTransactions, db, latestTransactionsQuery, loadSampleTransactions } from '@/db';
import migrations from '@/drizzle/migrations';

export default function HomeScreen() {
  const { success, error } = useMigrations(db, migrations);
  const { data: transactions = [] } = useLiveQuery(latestTransactionsQuery);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const totalBalance = transactions.reduce((total, transaction) => {
    return total + (transaction.kind === 'income' ? transaction.amountCents : -transaction.amountCents);
  }, 0);

  async function handleAddDemoTransaction() {
    try {
      setMutationError(null);
      await addDemoTransaction();
    } catch (actionError) {
      setMutationError(actionError instanceof Error ? actionError.message : 'Unable to add a transaction.');
    }
  }

  async function handleClearTransactions() {
    try {
      setMutationError(null);
      await clearTransactions();
    } catch (actionError) {
      setMutationError(actionError instanceof Error ? actionError.message : 'Unable to clear transactions.');
    }
  }

  async function handleLoadSampleTransactions() {
    try {
      setMutationError(null);
      await loadSampleTransactions();
    } catch (actionError) {
      setMutationError(actionError instanceof Error ? actionError.message : 'Unable to load sample transactions.');
    }
  }

  return (
    <ParallaxScrollView
      headerBackgroundColor={{ light: '#DDEBFF', dark: '#10233C' }}
      headerImage={<View style={styles.headerArtwork} />}>
      <ThemedView style={styles.titleContainer}>
        <ThemedText type="title">Transactions</ThemedText>
        <ThemedText style={styles.badge}>Expo SQLite + Drizzle</ThemedText>
      </ThemedView>
      <ThemedView style={styles.card}>
        <ThemedText type="subtitle">Database status</ThemedText>
        <ThemedText>{error ? `Migration failed: ${error.message}` : success ? 'Schema is up to date.' : 'Applying bundled migrations...'}</ThemedText>
        {mutationError ? <ThemedText style={styles.errorText}>{mutationError}</ThemedText> : null}
      </ThemedView>

      <ThemedView style={styles.card}>
        <ThemedText type="subtitle">Current balance</ThemedText>
        <ThemedText style={styles.balance}>
          {formatCurrency(totalBalance)}
        </ThemedText>
        <View style={styles.actions}>
          <Pressable disabled={!success} onPress={handleAddDemoTransaction} style={[styles.button, !success && styles.buttonDisabled]}>
            <ThemedText style={styles.buttonText}>Add demo expense</ThemedText>
          </Pressable>
          <Pressable disabled={!success || transactions.length === 0} onPress={handleClearTransactions} style={[styles.button, styles.secondaryButton, (!success || transactions.length === 0) && styles.buttonDisabled]}>
            <ThemedText style={styles.buttonText}>Clear all</ThemedText>
          </Pressable>
        </View>
      </ThemedView>

      <ThemedView style={styles.card}>
        <ThemedText type="subtitle">Recent transactions</ThemedText>
        {transactions.length === 0 ? (
          <>
            <ThemedText>No transactions yet.</ThemedText>
            <Pressable disabled={!success} onPress={handleLoadSampleTransactions} style={[styles.button, !success && styles.buttonDisabled]}>
              <ThemedText style={styles.buttonText}>Load sample data</ThemedText>
            </Pressable>
          </>
        ) : (
          transactions.map((transaction) => (
            <View key={transaction.id} style={styles.transactionRow}>
              <View style={styles.transactionCopy}>
                <ThemedText type="defaultSemiBold">{transaction.title}</ThemedText>
                <ThemedText>{transaction.category}</ThemedText>
              </View>
              <View style={styles.transactionMeta}>
                <ThemedText
                  style={[
                    styles.amount,
                    transaction.kind === 'income' ? styles.income : styles.expense,
                  ]}>
                  {transaction.kind === 'income' ? '+' : '-'}
                  {formatCurrency(transaction.amountCents)}
                </ThemedText>
                <ThemedText>{formatDate(transaction.createdAt)}</ThemedText>
              </View>
            </View>
          ))
        )}
      </ThemedView>
    </ParallaxScrollView>
  );
}

function formatCurrency(amountCents: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amountCents / 100);
}

function formatDate(value: Date | number) {
  const date = value instanceof Date ? value : new Date(value);

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

const styles = StyleSheet.create({
  titleContainer: {
    gap: 12,
    marginBottom: 8,
  },
  badge: {
    color: '#4F6FA6',
    fontSize: 14,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  card: {
    borderRadius: 24,
    gap: 14,
    marginBottom: 16,
    padding: 20,
  },
  balance: {
    fontSize: 36,
    fontWeight: '700',
    lineHeight: 40,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  button: {
    backgroundColor: '#183B73',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  secondaryButton: {
    backgroundColor: '#5578A8',
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  transactionRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 16,
  },
  transactionCopy: {
    flex: 1,
    gap: 2,
  },
  transactionMeta: {
    alignItems: 'flex-end',
    gap: 2,
  },
  amount: {
    fontSize: 18,
    fontWeight: '700',
  },
  income: {
    color: '#1F8A4D',
  },
  expense: {
    color: '#C44D34',
  },
  errorText: {
    color: '#C44D34',
  },
  headerArtwork: {
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderRadius: 999,
    height: 180,
    left: 24,
    position: 'absolute',
    top: 36,
    width: 180,
  },
});
