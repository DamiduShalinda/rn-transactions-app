import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { CategoryIcon } from '@/components/ui/category-icon';
import { DrawerMenuButton } from '@/components/ui/drawer-menu-button';
import { ProgressBar } from '@/components/ui/progress-bar';
import { DEFAULT_BUDGET_ID, expenseAllocationsQuery, expensesQuery, monthExpensesQuery, todayExpensesQuery } from '@/db';
import { useAddExpenseStore } from '@/features/expenses/store';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { useCurrencyFormatter } from '@/hooks/use-currency-formatter';

export default function HomeScreen() {
  const { colors } = useBudgetTheme();
  const { formatMoney } = useCurrencyFormatter();
  const openAddExpense = useAddExpenseStore((state) => state.open);

  const { data: today = [] } = useLiveQuery(todayExpensesQuery());
  const { data: month = [] } = useLiveQuery(monthExpensesQuery());
  const { data: recent = [] } = useLiveQuery(expensesQuery(4));
  const { data: allExpenses = [] } = useLiveQuery(expensesQuery());
  const { data: allocations = [] } = useLiveQuery(expenseAllocationsQuery());

  const todaySpent = today.reduce((sum, item) => sum + item.amountCents, 0);

  const defaultBudgetSpent = allocations
    .filter((allocation) => allocation.budgetId === DEFAULT_BUDGET_ID)
    .reduce((sum, allocation) => {
      const expense = month.find((entry) => entry.id === allocation.expenseId);
      return sum + (expense?.amountCents ?? 0);
    }, 0);

  const monthlyLimit = 2500000;
  const monthlyRemaining = monthlyLimit - defaultBudgetSpent;
  const usedRatio = monthlyLimit > 0 ? Math.min(1, Math.max(0, defaultBudgetSpent / monthlyLimit)) : 0;
  const usedPercent = Math.round(usedRatio * 100);

  const topSpendingToday = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date();
    end.setHours(23, 59, 59, 999);

    const map = new Map<string, { categoryName: string; categoryIcon: string; categoryColor: string; total: number }>();
    for (const expense of allExpenses) {
      const spentAt = new Date(expense.spentAt).getTime();
      if (spentAt < start.getTime() || spentAt > end.getTime()) {
        continue;
      }
      const existing = map.get(expense.categoryId);
      if (existing) {
        existing.total += expense.amountCents;
      } else {
        map.set(expense.categoryId, {
          categoryName: expense.categoryName ?? 'Other',
          categoryIcon: expense.categoryIcon ?? 'circle-help',
          categoryColor: expense.categoryColor ?? '#7D858F',
          total: expense.amountCents,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => b.total - a.total).slice(0, 3);
  }, [allExpenses]);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.topBar}>
        <View style={styles.headerRow}>
          <DrawerMenuButton />
          <View style={styles.headerCopy}>
            <ThemedText style={[styles.eyebrow, { color: colors.textSecondary }]}>Daily money overview</ThemedText>
            <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Home</ThemedText>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.summaryBlock, { backgroundColor: colors.surfaceRaised }]}>
          <ThemedText style={[styles.cardLabel, { color: colors.textSecondary }]}>Today</ThemedText>
          <ThemedText style={[styles.heroAmount, { color: colors.textPrimary }]}>{formatMoney(todaySpent)}</ThemedText>

          <View style={[styles.separator, { backgroundColor: colors.border }]} />

          <ThemedText style={[styles.cardLabel, { color: colors.textSecondary }]}>Budget</ThemedText>
          <ProgressBar value={usedRatio} tone={usedRatio >= 1 ? 'over' : usedRatio >= 0.8 ? 'near' : 'safe'} />
          <ThemedText style={[styles.cardAmount, { color: colors.textPrimary }]}>{formatMoney(monthlyRemaining)}</ThemedText>
          <ThemedText style={[styles.meta, { color: colors.textSecondary }]}>From Monthly Budget • {usedPercent}% used</ThemedText>
        </View>

        <View style={[styles.separator, { backgroundColor: colors.border }]} />

        <Pressable onPress={openAddExpense} style={[styles.ctaBlock, { backgroundColor: colors.primaryButton }]}>
          <ThemedText style={[styles.ctaText, { color: colors.white }]}>+ Add Expense</ThemedText>
        </Pressable>

        <View style={[styles.separator, { backgroundColor: colors.border }]} />

        <View style={styles.sectionWrap}>
          <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Top spending</ThemedText>
          <View style={styles.listWrap}>
            {topSpendingToday.map((category) => (
              <View key={`${category.categoryName}-${category.categoryIcon}`} style={styles.row}>
                <View style={styles.rowLeft}>
                  <CategoryIcon icon={category.categoryIcon} color={category.categoryColor} />
                  <ThemedText style={[styles.rowTitle, { color: colors.textPrimary }]}>{category.categoryName}</ThemedText>
                </View>
                <ThemedText style={[styles.rowAmount, { color: colors.textPrimary }]}>{formatMoney(category.total)}</ThemedText>
              </View>
            ))}
            {topSpendingToday.length === 0 ? <ThemedText style={{ color: colors.textSecondary }}>No spending yet today.</ThemedText> : null}
          </View>
        </View>

        <View style={[styles.separator, { backgroundColor: colors.border }]} />

        <View style={styles.sectionWrap}>
          <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Recent</ThemedText>
          <View style={styles.listWrap}>
            {recent.slice(0, 4).map((item) => (
              <View key={item.id} style={[styles.transactionRow, { borderBottomColor: colors.border }]}>
                <View style={styles.row}>
                <View style={styles.rowLeft}>
                  <CategoryIcon icon={item.categoryIcon ?? 'circle-help'} color={item.categoryColor ?? '#7D858F'} />
                  <View>
                    <ThemedText style={[styles.rowTitle, { color: colors.textPrimary }]}>{item.title}</ThemedText>
                    <ThemedText style={[styles.rowMeta, { color: colors.textSecondary }]}>Today • {item.categoryName ?? 'Other'}</ThemedText>
                  </View>
                </View>
                <ThemedText style={[styles.rowAmount, { color: colors.textPrimary }]}>{formatMoney(item.amountCents)}</ThemedText>
                </View>
              </View>
            ))}
            {!recent.length ? <ThemedText style={{ color: colors.textSecondary }}>No transactions yet.</ThemedText> : null}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    gap: 14,
    padding: 16,
    paddingBottom: 220,
  },
  topBar: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  headerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  headerCopy: {
    gap: 2,
  },
  eyebrow: {
    fontSize: 14,
    fontWeight: '500',
  },
  title: {
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  summaryBlock: {
    borderRadius: 16,
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
  },
  cardLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  heroAmount: {
    fontSize: 42,
    fontWeight: '700',
    letterSpacing: -0.8,
  },
  cardAmount: {
    fontSize: 31,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  meta: {
    fontSize: 14,
    fontWeight: '500',
  },
  ctaBlock: {
    alignItems: 'center',
    borderRadius: 16,
    justifyContent: 'center',
    minHeight: 66,
    paddingHorizontal: 14,
  },
  ctaText: {
    fontSize: 20,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '700',
  },
  sectionWrap: {
    gap: 8,
  },
  listWrap: {
    gap: 2,
  },
  transactionRow: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  rowLeft: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  rowMeta: {
    fontSize: 13,
    fontWeight: '500',
  },
  rowAmount: {
    fontSize: 16,
    fontWeight: '700',
  },
});
