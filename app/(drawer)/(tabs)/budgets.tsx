import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { AddBudgetSheet } from '@/components/add-budget-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DrawerMenuButton } from '@/components/ui/drawer-menu-button';
import { ProgressBar } from '@/components/ui/progress-bar';
import { budgetsQuery, expenseAllocationsQuery } from '@/db';
import { getBudgetStatus, getBudgetStatusLabel } from '@/features/budgets/helpers';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { useCurrencyFormatter } from '@/hooks/use-currency-formatter';
import { useState } from 'react';

export default function BudgetsScreen() {
  const [addBudgetVisible, setAddBudgetVisible] = useState(false);
  const { colors } = useBudgetTheme();
  const { formatMoney } = useCurrencyFormatter();
  const { data: budgets = [] } = useLiveQuery(budgetsQuery());
  const { data: allocations = [] } = useLiveQuery(expenseAllocationsQuery());

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.topBar}>
        <View style={styles.header}>
          <DrawerMenuButton />
          <View>
            <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Budgets</ThemedText>
            <ThemedText style={[styles.subtitle, { color: colors.textSecondary }]}>Track limits and remaining amounts</ThemedText>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Button label="Add Budget" onPress={() => setAddBudgetVisible(true)} />

        {budgets.map((budget) => {
          const spent = allocations
            .filter((allocation) => allocation.budgetId === budget.id)
            .reduce((sum, allocation) => sum + allocation.amountCents, 0);

          const remaining = budget.limitCents - spent;
          const ratio = budget.limitCents > 0 ? spent / budget.limitCents : 0;
          const status = getBudgetStatus(spent, budget.limitCents);
          const statusLabel = getBudgetStatusLabel(status);
          const tone = status === 'over_budget' ? 'over' : status === 'near_limit' ? 'near' : 'safe';

          return (
            <Pressable
              key={budget.id}
              onPress={() => router.push(`/activity?budgetId=${budget.id}` as never)}>
              <Card>
                <View style={styles.budgetTop}>
                  <ThemedText style={[styles.budgetTitle, { color: colors.textPrimary }]}>{budget.name}</ThemedText>
                  <View
                    style={[
                      styles.statusPill,
                      {
                        backgroundColor: tone === 'over' ? `${colors.budgetOver}20` : tone === 'near' ? `${colors.budgetNear}22` : `${colors.budgetSafe}20`,
                      },
                    ]}>
                    <ThemedText style={[styles.statusText, { color: tone === 'over' ? colors.budgetOver : tone === 'near' ? colors.budgetNear : colors.budgetSafe }]}>
                      {statusLabel}
                    </ThemedText>
                  </View>
                </View>

                <ThemedText style={[styles.amountMeta, { color: colors.textSecondary }]}>Spent {formatMoney(spent)} / {formatMoney(budget.limitCents)}</ThemedText>
                <ProgressBar value={ratio} tone={tone} />
                <ThemedText style={[styles.remaining, { color: colors.textPrimary }]}>Remaining {formatMoney(remaining)}</ThemedText>
              </Card>
            </Pressable>
          );
        })}
      </ScrollView>
      <AddBudgetSheet isVisible={addBudgetVisible} onClose={() => setAddBudgetVisible(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    gap: 12,
    padding: 16,
    paddingBottom: 200,
  },
  topBar: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  title: {
    fontSize: 35,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 16,
    fontWeight: '500',
  },
  budgetTop: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  budgetTitle: {
    fontSize: 22,
    fontWeight: '700',
  },
  statusPill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  statusText: {
    fontSize: 13,
    fontWeight: '700',
  },
  amountMeta: {
    fontSize: 14,
    fontWeight: '500',
  },
  remaining: {
    fontSize: 17,
    fontWeight: '700',
  },
});
