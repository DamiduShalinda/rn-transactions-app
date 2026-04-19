import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExpenseRow } from '@/components/expense-row';
import { ThemedText } from '@/components/themed-text';
import { balanceBetweenPeopleQuery, expensesForMonthQuery, recentExpensesQuery, type ScopeFilter } from '@/db';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { useCurrencyFormatter } from '@/hooks/use-currency-formatter';
import { getScopedTotal, getSharedExposureTotal, getUnpaidExposureTotal } from '@/lib/budget';
import { withAlpha } from '@/lib/category-colors';

function formatMonthLabel(date = new Date()) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

const scopeOptions: ScopeFilter[] = ['all', 'mine', 'hers', 'shared'];

export default function TodayScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useBudgetTheme();
  const { currencyCode } = useCurrencyFormatter();
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');
  const [netBalanceCents, setNetBalanceCents] = useState(0);
  const { data: recentExpenses = [] } = useLiveQuery(recentExpensesQuery(6, scopeFilter));
  const { data: currentMonthExpenses = [] } = useLiveQuery(expensesForMonthQuery(new Date(), 'all'));
  const filteredMonthExpenses = scopeFilter === 'all'
    ? currentMonthExpenses
    : currentMonthExpenses.filter((expense) => expense.scope === scopeFilter);
  const isReady = true;

  useEffect(() => {
    let isMounted = true;

    balanceBetweenPeopleQuery().then((balance) => {
      if (isMounted) {
        setNetBalanceCents(balance.netCents);
      }
    }).catch(() => {
      if (isMounted) {
        setNetBalanceCents(0);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [currentMonthExpenses.length]);

  const spentThisMonthCents = filteredMonthExpenses.reduce((sum, expense) => sum + expense.amountCents, 0);
  const mySpendingCents = getScopedTotal(currentMonthExpenses, 'mine');
  const herSpendingCents = getScopedTotal(currentMonthExpenses, 'hers');
  const sharedExposureCents = getSharedExposureTotal(currentMonthExpenses);
  const unpaidExposureCents = getUnpaidExposureTotal(filteredMonthExpenses);
  const lastAdded = recentExpenses[0] ?? null;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: 98 + insets.bottom }]}
          showsVerticalScrollIndicator={false}>
          <View style={styles.headerRow}>
            <View style={styles.header}>
              <ThemedText style={[styles.monthLabel, { color: colors.textSecondary }]}>{formatMonthLabel()}</ThemedText>
              <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Home</ThemedText>
            </View>
            <Pressable
              onPress={() => router.push('/settings')}
              style={[
                styles.glassIconButton,
                {
                  backgroundColor: isDark ? 'rgba(30, 34, 40, 0.8)' : 'rgba(255, 255, 255, 0.72)',
                  borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.9)',
                  shadowColor: colors.shadow,
                },
              ]}>
              <MaterialIcons name="settings" size={20} color={colors.textPrimary} />
            </Pressable>
          </View>

          <View style={styles.filterRow}>
            {scopeOptions.map((option) => {
              const isSelected = scopeFilter === option;

              return (
                <Pressable
                  key={option}
                  onPress={() => setScopeFilter(option)}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: isSelected ? withAlpha(colors.accentStrong, 0.14) : colors.surface,
                      borderColor: isSelected ? withAlpha(colors.accentStrong, 0.28) : withAlpha(colors.textMuted, 0.12),
                    },
                  ]}>
                  <ThemedText style={[styles.filterChipText, { color: isSelected ? colors.textPrimary : colors.textSecondary }]}>
                    {option === 'all' ? 'All' : option === 'mine' ? 'Mine' : option === 'hers' ? 'Hers' : 'Shared'}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.summaryBlock}>
            <ThemedText style={[styles.summaryEyebrow, { color: colors.textSecondary }]}>
              {scopeFilter === 'all' ? 'Spent this month' : `${scopeFilter[0].toUpperCase()}${scopeFilter.slice(1)} this month`}
            </ThemedText>
            <View style={styles.amountRow}>
              <ThemedText style={[styles.amountValue, { color: colors.textPrimary }]}>
                {new Intl.NumberFormat('en-US', {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 0,
                }).format(spentThisMonthCents / 100)}
              </ThemedText>
              <ThemedText style={[styles.currencyText, { color: colors.textSecondary }]}>{currencyCode}</ThemedText>
            </View>
            <ThemedText style={[styles.paidMeta, { color: colors.textSecondary }]}>
              Unpaid exposure {new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(unpaidExposureCents / 100)}
            </ThemedText>
          </View>

          <View style={styles.cardGrid}>
            <View style={[styles.summaryCard, { backgroundColor: colors.surface, borderColor: withAlpha(colors.textMuted, 0.14) }]}>
              <ThemedText style={[styles.cardLabel, { color: colors.textSecondary }]}>My spending</ThemedText>
              <ThemedText style={[styles.cardValue, { color: colors.textPrimary }]}>{Math.round(mySpendingCents / 100).toLocaleString('en-US')}</ThemedText>
            </View>
            <View style={[styles.summaryCard, { backgroundColor: colors.surface, borderColor: withAlpha(colors.textMuted, 0.14) }]}>
              <ThemedText style={[styles.cardLabel, { color: colors.textSecondary }]}>Her spending</ThemedText>
              <ThemedText style={[styles.cardValue, { color: colors.textPrimary }]}>{Math.round(herSpendingCents / 100).toLocaleString('en-US')}</ThemedText>
            </View>
            <View style={[styles.summaryCard, { backgroundColor: colors.surface, borderColor: withAlpha(colors.textMuted, 0.14) }]}>
              <ThemedText style={[styles.cardLabel, { color: colors.textSecondary }]}>Shared unsettled</ThemedText>
              <ThemedText style={[styles.cardValue, { color: colors.textPrimary }]}>{Math.round(sharedExposureCents / 100).toLocaleString('en-US')}</ThemedText>
            </View>
            <Pressable
              onPress={() => router.push('/balances' as never)}
              style={[styles.summaryCard, { backgroundColor: colors.surface, borderColor: withAlpha(colors.textMuted, 0.14) }]}>
              <ThemedText style={[styles.cardLabel, { color: colors.textSecondary }]}>Net between us</ThemedText>
              <ThemedText style={[styles.cardValue, { color: colors.textPrimary }]}>{Math.round(Math.abs(netBalanceCents) / 100).toLocaleString('en-US')}</ThemedText>
              <ThemedText style={[styles.cardMeta, { color: colors.textSecondary }]}>
                {netBalanceCents >= 0 ? 'She owes me' : 'I owe her'}
              </ThemedText>
            </Pressable>
          </View>

          {lastAdded ? (
            <ThemedText style={[styles.lastAdded, { color: colors.textSecondary }]}>
              {`Last added: ${lastAdded.category} • ${lastAdded.scope === 'shared' ? 'Shared' : lastAdded.scope === 'hers' ? 'Hers' : 'Mine'}`}
            </ThemedText>
          ) : null}

          <View style={[styles.listStack, { backgroundColor: colors.surface, borderColor: withAlpha(colors.textMuted, 0.14) }]}>
            {recentExpenses.length === 0 ? (
              <View style={styles.emptyCard}>
                <MaterialIcons name="receipt-long" size={20} color={colors.textMuted} />
                <ThemedText style={[styles.emptyTitle, { color: colors.textPrimary }]}>No transactions</ThemedText>
              </View>
            ) : (
              recentExpenses.map((expense, index) => (
                <View key={expense.id}>
                  <ExpenseRow
                    expense={expense}
                    index={index}
                    onPress={() => router.push(`/transactions/${expense.id}`)}
                    isFirst={index === 0}
                    isLast={index === recentExpenses.length - 1}
                    compact
                  />
                  {index < recentExpenses.length - 1 ? (
                    <View style={[styles.itemDivider, { backgroundColor: withAlpha(colors.textMuted, 0.12) }]} />
                  ) : null}
                </View>
              ))
            )}
          </View>
        </ScrollView>

        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
            router.push('/add-transaction');
          }}
          disabled={!isReady}
          style={[
            styles.addButton,
            {
              backgroundColor: withAlpha(colors.accentStrong, isDark ? 0.24 : 0.16),
              borderColor: withAlpha(colors.accentStrong, isDark ? 0.34 : 0.22),
              bottom: Math.max(insets.bottom, 10),
            },
            !isReady && styles.disabled,
          ]}>
          <MaterialIcons name="add" size={20} color={colors.accentStrong} />
          <ThemedText style={[styles.addButtonText, { color: colors.accentStrong }]}>Add transaction</ThemedText>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  screen: { flex: 1 },
  content: { gap: 10, paddingHorizontal: 18, paddingTop: 12 },
  headerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  header: { gap: 1 },
  monthLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  title: {
    fontSize: 31,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  glassIconButton: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    height: 46,
    justifyContent: 'center',
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    width: 46,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  summaryBlock: {
    gap: 1,
    paddingTop: 4,
  },
  summaryEyebrow: {
    fontSize: 14,
    fontWeight: '600',
  },
  amountRow: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    gap: 8,
  },
  amountValue: {
    fontSize: 44,
    fontWeight: '800',
    letterSpacing: -1,
    lineHeight: 46,
  },
  currencyText: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 18,
    marginBottom: 8,
  },
  paidMeta: {
    fontSize: 14,
    fontWeight: '600',
  },
  cardGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  summaryCard: {
    borderRadius: 18,
    borderWidth: 1,
    gap: 4,
    minWidth: '48%',
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  cardLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  cardValue: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  cardMeta: {
    fontSize: 12,
    fontWeight: '600',
  },
  lastAdded: {
    fontSize: 13,
    fontWeight: '600',
    paddingHorizontal: 2,
  },
  listStack: {
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
    marginTop: 2,
  },
  itemDivider: {
    height: 1,
    marginLeft: 54,
    marginRight: 14,
  },
  emptyCard: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  addButton: {
    alignItems: 'center',
    alignSelf: 'center',
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    minHeight: 54,
    paddingHorizontal: 18,
    position: 'absolute',
  },
  addButtonText: {
    fontSize: 15,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.55,
  },
});
