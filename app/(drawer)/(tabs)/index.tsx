import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { CategoryManagerSheet } from '@/components/category-manager-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CategoryIcon } from '@/components/ui/category-icon';
import { DrawerMenuButton } from '@/components/ui/drawer-menu-button';
import { DEFAULT_BUDGET_ID, expenseAllocationsQuery, expensesQuery, monthExpensesQuery, todayExpensesQuery } from '@/db';
import { useAddExpenseStore } from '@/features/expenses/store';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { useCurrencyFormatter } from '@/hooks/use-currency-formatter';
import { useState } from 'react';

export default function HomeScreen() {
  const [categorySheetVisible, setCategorySheetVisible] = useState(false);
  const { colors } = useBudgetTheme();
  const { formatMoney } = useCurrencyFormatter();
  const openAddExpense = useAddExpenseStore((state) => state.open);
  const rememberDefaults = useAddExpenseStore((state) => state.rememberDefaults);

  const { data: today = [] } = useLiveQuery(todayExpensesQuery());
  const { data: month = [] } = useLiveQuery(monthExpensesQuery());
  const { data: recent = [] } = useLiveQuery(expensesQuery(4));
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

  const quickCategories = recent
    .map((item) => ({
      categoryId: item.categoryId,
      categoryName: item.categoryName ?? 'Other',
      categoryIcon: item.categoryIcon ?? 'circle-help',
      categoryColor: item.categoryColor ?? '#7D858F',
    }))
    .filter((item, index, list) => list.findIndex((row) => row.categoryId === item.categoryId) === index)
    .slice(0, 5);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.topBar}>
        <View style={styles.headerRow}>
          <DrawerMenuButton />
          <View style={styles.headerCopy}>
            <ThemedText style={[styles.eyebrow, { color: colors.textSecondary }]}>Daily money companion</ThemedText>
            <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Home</ThemedText>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card>
          <ThemedText style={[styles.cardLabel, { color: colors.textSecondary }]}>Today spending</ThemedText>
          <ThemedText style={[styles.heroAmount, { color: colors.textPrimary }]}>{formatMoney(todaySpent)}</ThemedText>
        </Card>

        <Card>
          <ThemedText style={[styles.cardLabel, { color: colors.textSecondary }]}>Monthly budget remaining</ThemedText>
          <ThemedText style={[styles.cardAmount, { color: colors.textPrimary }]}>{formatMoney(monthlyRemaining)}</ThemedText>
          <ThemedText style={[styles.meta, { color: colors.textSecondary }]}>From Monthly Budget</ThemedText>
        </Card>

        <Button label="Add Expense" onPress={openAddExpense} style={styles.bigCta} />
        <Button label="Customize Categories" variant="secondary" onPress={() => setCategorySheetVisible(true)} />

        <Card>
          <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Quick categories</ThemedText>
          <View style={styles.quickRow}>
            {quickCategories.map((category) => (
              <Pressable
                key={category.categoryId}
                onPress={() => {
                  rememberDefaults({ categoryId: category.categoryId });
                  openAddExpense();
                }}
                style={[styles.quickButton, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
                <CategoryIcon icon={category.categoryIcon} color={category.categoryColor} />
                <ThemedText style={[styles.quickLabel, { color: colors.textPrimary }]}>{category.categoryName}</ThemedText>
              </Pressable>
            ))}
          </View>
        </Card>

        <Card>
          <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Recent transactions</ThemedText>
          <View style={styles.listWrap}>
            {recent.slice(0, 4).map((item) => (
              <View key={item.id} style={[styles.row, { borderBottomColor: colors.border }]}> 
                <View style={styles.rowLeft}>
                  <CategoryIcon icon={item.categoryIcon ?? 'circle-help'} color={item.categoryColor ?? '#7D858F'} />
                  <View>
                    <ThemedText style={[styles.rowTitle, { color: colors.textPrimary }]}>{item.title}</ThemedText>
                    <ThemedText style={[styles.rowMeta, { color: colors.textSecondary }]}>{item.categoryName ?? 'Other'}</ThemedText>
                  </View>
                </View>
                <ThemedText style={[styles.rowAmount, { color: colors.textPrimary }]}>{formatMoney(item.amountCents)}</ThemedText>
              </View>
            ))}
            {!recent.length ? <ThemedText style={{ color: colors.textSecondary }}>No transactions yet.</ThemedText> : null}
          </View>
        </Card>
      </ScrollView>
      <CategoryManagerSheet isVisible={categorySheetVisible} onClose={() => setCategorySheetVisible(false)} />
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
    fontSize: 15,
    fontWeight: '600',
  },
  title: {
    fontSize: 36,
    fontWeight: '700',
    letterSpacing: -0.6,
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
  bigCta: {
    minHeight: 62,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  quickButton: {
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    gap: 6,
    minWidth: '30%',
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  quickLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  listWrap: {
    gap: 8,
  },
  row: {
    alignItems: 'center',
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 8,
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
