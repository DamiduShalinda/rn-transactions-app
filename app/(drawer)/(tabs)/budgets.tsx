import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router } from 'expo-router';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { AddBudgetSheet } from '@/components/add-budget-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DrawerMenuButton } from '@/components/ui/drawer-menu-button';
import { budgetsQuery, expenseAllocationsQuery } from '@/db';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { useCurrencyFormatter } from '@/hooks/use-currency-formatter';
import { useState } from 'react';

export default function BudgetsScreen() {
  const [addBudgetVisible, setAddBudgetVisible] = useState(false);
  const { colors } = useBudgetTheme();
  const { formatMoney } = useCurrencyFormatter();
  const { data: budgets = [] } = useLiveQuery(budgetsQuery());
  const { data: allocations = [] } = useLiveQuery(expenseAllocationsQuery());
  const now = new Date();
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const resetDays = Math.max(0, Math.ceil((monthEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));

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
        <Button label="+ Add Budget" onPress={() => setAddBudgetVisible(true)} style={styles.addButton} />

        {!budgets.length ? (
          <Card style={[styles.emptyCard, { borderColor: colors.border }]}>
            <ThemedText style={[styles.emptyTitle, { color: colors.textPrimary }]}>No budgets yet</ThemedText>
            <ThemedText style={[styles.emptyBody, { color: colors.textSecondary }]}>
              Track your spending by setting a limit
            </ThemedText>
            <Button label="Create Budget" onPress={() => setAddBudgetVisible(true)} />
          </Card>
        ) : null}

        {budgets.map((budget) => {
          const spent = allocations
            .filter((allocation) => allocation.budgetId === budget.id)
            .reduce((sum, allocation) => sum + allocation.amountCents, 0);

          const remaining = budget.limitCents - spent;
          const ratioRaw = budget.limitCents > 0 ? spent / budget.limitCents : 0;
          const usedPercent = Math.max(0, Math.round(ratioRaw * 100));
          const progressValue = Math.min(Math.max(ratioRaw, 0), 1);
          const stateLabel = usedPercent > 100 ? 'Over budget' : usedPercent >= 85 ? 'Near limit' : usedPercent >= 60 ? 'On track' : 'Low usage';
          const progressColor =
            usedPercent > 100
              ? colors.budgetOver
              : usedPercent >= 85
                ? '#C9963E'
                : usedPercent >= 60
                  ? '#88A85A'
                  : colors.budgetSafe;
          const statusBg =
            usedPercent > 100
              ? `${colors.budgetOver}22`
              : usedPercent >= 85
                ? 'rgba(201, 150, 62, 0.18)'
                : usedPercent >= 60
                  ? 'rgba(136, 168, 90, 0.16)'
                  : `${colors.budgetSafe}1E`;

          return (
            <Pressable
              key={budget.id}
              onPress={() => router.push(`/activity?budgetId=${budget.id}` as never)}>
              <Card style={[styles.budgetCard, { borderColor: colors.border }]}>
                <View style={styles.budgetTop}>
                  <View style={styles.budgetTitleWrap}>
                    <ThemedText style={[styles.budgetTitle, { color: colors.textPrimary }]}>{budget.name}</ThemedText>
                    <MaterialIcons name="chevron-right" size={18} color={colors.textMuted} />
                  </View>
                  <View
                    style={[
                      styles.statusPill,
                      { backgroundColor: statusBg },
                    ]}>
                    <ThemedText style={[styles.statusText, { color: progressColor }]}>{stateLabel}</ThemedText>
                  </View>
                </View>

                <ThemedText style={[styles.remaining, { color: colors.textPrimary }]}>{formatMoney(Math.max(remaining, 0))} left</ThemedText>

                <View style={[styles.progressTrack, { backgroundColor: colors.surfaceMuted }]}>
                  <View style={[styles.progressFill, { width: `${progressValue * 100}%`, backgroundColor: progressColor }]} />
                </View>
                <ThemedText style={[styles.progressMeta, { color: colors.textSecondary }]}>{usedPercent}% used</ThemedText>

                <ThemedText style={[styles.amountMeta, { color: colors.textSecondary }]}>
                  Spent {formatMoney(spent)} of {formatMoney(budget.limitCents)}
                </ThemedText>
                <ThemedText style={[styles.amountMeta, { color: colors.textSecondary }]}>
                  Resets in {resetDays} day{resetDays === 1 ? '' : 's'}
                </ThemedText>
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
  addButton: {
    minHeight: 56,
    marginBottom: 6,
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
  emptyCard: {
    gap: 12,
    marginTop: 6,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: '700',
  },
  emptyBody: {
    fontSize: 15,
    fontWeight: '500',
  },
  budgetCard: {
    borderWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  budgetTop: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  budgetTitleWrap: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 4,
  },
  budgetTitle: {
    fontSize: 21,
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
  progressTrack: {
    borderRadius: 999,
    height: 10,
    overflow: 'hidden',
  },
  progressFill: {
    borderRadius: 999,
    height: '100%',
  },
  progressMeta: {
    fontSize: 13,
    fontWeight: '600',
  },
  amountMeta: {
    fontSize: 14,
    fontWeight: '500',
  },
  remaining: {
    fontSize: 27,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
});
