import { MaterialIcons } from '@expo/vector-icons';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { CategoryIcon } from '@/components/ui/category-icon';
import { DrawerMenuButton } from '@/components/ui/drawer-menu-button';
import { ProgressBar } from '@/components/ui/progress-bar';
import {
  CURRENT_USER_MEMBER_ID,
  DEFAULT_BUDGET_ID,
  expenseAllocationsQuery,
  expensesQuery,
  householdMembersQuery,
  monthExpensesQuery,
  todayExpensesQuery,
} from '@/db';
import { useAddExpenseStore } from '@/features/expenses/store';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { useCurrencyFormatter } from '@/hooks/use-currency-formatter';

const DAILY_BUDGET_CENTS = 25000;

function getGreetingByHour() {
  const hour = new Date().getHours();
  if (hour < 12) {
    return 'Good morning';
  }
  if (hour < 18) {
    return 'Good afternoon';
  }
  return 'Good evening';
}

function formatSpentDateLabel(spentAt: Date | string) {
  const date = new Date(spentAt);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startSpent = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const diffDays = Math.round((startToday - startSpent) / 86400000);

  if (diffDays === 0) {
    return 'Today';
  }
  if (diffDays === 1) {
    return 'Yesterday';
  }

  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function HomeScreen() {
  const { colors } = useBudgetTheme();
  const { formatMoney } = useCurrencyFormatter();
  const openAddExpense = useAddExpenseStore((state) => state.open);

  const { data: today = [] } = useLiveQuery(todayExpensesQuery());
  const { data: month = [] } = useLiveQuery(monthExpensesQuery());
  const { data: recent = [] } = useLiveQuery(expensesQuery(8));
  const { data: allExpenses = [] } = useLiveQuery(expensesQuery());
  const { data: allocations = [] } = useLiveQuery(expenseAllocationsQuery());
  const { data: householdMembers = [] } = useLiveQuery(householdMembersQuery());

  const me = householdMembers.find((member) => member.id === CURRENT_USER_MEMBER_ID)?.name?.trim() || 'there';

  const todaySpent = today.reduce((sum, item) => sum + item.amountCents, 0);

  const defaultBudgetSpent = allocations
    .filter((allocation) => allocation.budgetId === DEFAULT_BUDGET_ID)
    .reduce((sum, allocation) => {
      const expense = month.find((entry) => entry.id === allocation.expenseId);
      return sum + (expense?.amountCents ?? 0);
    }, 0);

  const monthlyLimit = 2500000;
  const monthlyRemaining = Math.max(0, monthlyLimit - defaultBudgetSpent);

  const dailyUsedRatio = DAILY_BUDGET_CENTS > 0 ? Math.min(1, Math.max(0, todaySpent / DAILY_BUDGET_CENTS)) : 0;
  const dailyUsedPercent = Math.round(dailyUsedRatio * 100);
  const dailyRemaining = Math.max(0, DAILY_BUDGET_CENTS - todaySpent);

  const budgetMessage =
    dailyUsedRatio <= 0.7 ? 'You are within budget 👍' : dailyUsedRatio <= 1 ? `Only ${formatMoney(dailyRemaining)} left for today` : 'You are over today\'s budget';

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
          categoryIcon: expense.categoryIcon ?? '🧩',
          categoryColor: expense.categoryColor ?? '#7D858F',
          total: expense.amountCents,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => b.total - a.total).slice(0, 3);
  }, [allExpenses]);

  const topSpendingTotal = topSpendingToday.reduce((sum, entry) => sum + entry.total, 0);

  const weeklyTrend = useMemo(() => {
    const daySums = Array.from({ length: 7 }, () => 0);
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    for (const expense of allExpenses) {
      const expenseStart = new Date(
        new Date(expense.spentAt).getFullYear(),
        new Date(expense.spentAt).getMonth(),
        new Date(expense.spentAt).getDate(),
      ).getTime();
      const diff = Math.floor((todayStart - expenseStart) / 86400000);
      if (diff >= 0 && diff < 7) {
        daySums[6 - diff] += expense.amountCents;
      }
    }

    const peak = Math.max(...daySums, 1);
    const blocks = ['▁', '▂', '▃', '▄', '▅', '▆', '▇'];
    const spark = daySums.map((sum) => blocks[Math.min(blocks.length - 1, Math.floor((sum / peak) * (blocks.length - 1)))]).join('');

    return { spark, total: daySums.reduce((acc, value) => acc + value, 0) };
  }, [allExpenses]);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.topBar}>
        <DrawerMenuButton />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} contentInsetAdjustmentBehavior="automatic">
        <View style={[styles.heroBlock, { backgroundColor: colors.mint }]}>
          <View style={styles.heroHeader}>
            <ThemedText style={[styles.greeting, { color: colors.textSecondary }]}>
              👋 {getGreetingByHour()}, {me}
            </ThemedText>
            <ThemedText style={[styles.heroHeadline, { color: colors.textPrimary }]}>{formatMoney(todaySpent)} spent today</ThemedText>
          </View>

          <View style={styles.heroBudgetWrap}>
            <View style={styles.heroBudgetHeader}>
              <ThemedText style={[styles.heroBudgetLabel, { color: colors.textSecondary }]}>Daily budget</ThemedText>
              <ThemedText style={[styles.heroBudgetMeta, { color: colors.textPrimary }]}>{dailyUsedPercent}% used</ThemedText>
            </View>

            <ProgressBar value={dailyUsedRatio} tone={dailyUsedRatio >= 1 ? 'over' : dailyUsedRatio >= 0.8 ? 'near' : 'safe'} />

            <View style={styles.heroBudgetFooter}>
              <ThemedText style={[styles.heroBudgetRemaining, { color: colors.textPrimary }]}>Remaining: {formatMoney(dailyRemaining)}</ThemedText>
              <ThemedText style={[styles.heroBudgetEmotion, { color: dailyUsedRatio > 1 ? colors.danger : colors.success }]}>{budgetMessage}</ThemedText>
            </View>
          </View>
        </View>

        <View style={styles.quickActionRow}>
          <Pressable onPress={openAddExpense} style={[styles.quickActionPrimary, { backgroundColor: colors.primaryButton }]}>
            <MaterialIcons name="add" size={18} color={colors.textPrimary} />
            <ThemedText style={[styles.quickActionTextPrimary, { color: colors.white }]}>Expense</ThemedText>
          </Pressable>

          <Pressable onPress={openAddExpense} style={[styles.quickActionSecondary, { borderColor: colors.border }]}>
            <MaterialIcons name="photo-camera" size={16} color={colors.textPrimary} />
            <ThemedText style={[styles.quickActionTextSecondary, { color: colors.textPrimary }]}>Scan</ThemedText>
          </Pressable>
        </View>

        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeadingRow}>
            <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Spending Insights</ThemedText>
            <ThemedText style={[styles.sectionKicker, { color: colors.textSecondary }]}>Today</ThemedText>
          </View>
          <View style={[styles.rule, { backgroundColor: colors.border }]} />
          <View style={styles.insightRows}>
            {topSpendingToday.map((category) => {
              const ratio = topSpendingTotal > 0 ? category.total / topSpendingTotal : 0;
              return (
                <View key={`${category.categoryName}-${category.categoryIcon}`} style={styles.insightRow}>
                  <View style={styles.insightRowTitleWrap}>
                    <CategoryIcon icon={category.categoryIcon} color={category.categoryColor} />
                    <ThemedText style={[styles.insightRowTitle, { color: colors.textPrimary }]}>{category.categoryName}</ThemedText>
                  </View>

                  <View style={styles.insightBarWrap}>
                    <View style={[styles.insightTrack, { backgroundColor: colors.surfaceMuted }]}>
                      <View style={[styles.insightFill, { backgroundColor: category.categoryColor, width: `${Math.max(8, ratio * 100)}%` }]} />
                    </View>
                    <ThemedText style={[styles.insightAmount, { color: colors.textSecondary }]}>{Math.round(ratio * 100)}%</ThemedText>
                  </View>
                </View>
              );
            })}
            {topSpendingToday.length === 0 ? <ThemedText style={{ color: colors.textSecondary }}>No spending yet today.</ThemedText> : null}
          </View>

          <View style={[styles.inlineDivider, { backgroundColor: colors.border }]} />
          <View style={styles.trendRow}>
            <ThemedText style={[styles.trendLabel, { color: colors.textSecondary }]}>This week</ThemedText>
            <ThemedText style={[styles.trendSpark, { color: colors.textPrimary }]}>{weeklyTrend.spark}</ThemedText>
            <ThemedText style={[styles.trendAmount, { color: colors.textSecondary }]}>{formatMoney(weeklyTrend.total)}</ThemedText>
          </View>
        </View>

        <View style={styles.sectionBlock}>
          <View style={styles.recentHeaderRow}>
            <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Recent Transactions</ThemedText>
            <ThemedText style={[styles.recentHint, { color: colors.textSecondary }]}>Monthly left: {formatMoney(monthlyRemaining)}</ThemedText>
          </View>
          <View style={[styles.rule, { backgroundColor: colors.border }]} />
          <View style={styles.recentList}>
            {recent.slice(0, 4).map((item) => (
              <View key={item.id} style={styles.transactionRow}>
                <View style={styles.transactionMain}>
                  <CategoryIcon icon={item.categoryIcon ?? '🧩'} color={item.categoryColor ?? '#7D858F'} />
                  <View style={styles.transactionCopy}>
                    <ThemedText style={[styles.transactionTitle, { color: colors.textPrimary }]}>{item.title}</ThemedText>
                    <ThemedText style={[styles.transactionMeta, { color: colors.textSecondary }]}>
                      {formatSpentDateLabel(item.spentAt)} • {item.categoryName ?? 'Other'}
                    </ThemedText>
                  </View>
                </View>
                <ThemedText style={[styles.transactionAmount, { color: colors.danger }]}>-{formatMoney(item.amountCents)}</ThemedText>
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
  topBar: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  content: {
    gap: 24,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 120,
  },
  heroBlock: {
    gap: 12,
    padding: 16,
    borderRadius: 20,
    borderCurve: 'continuous',
  },
  heroHeader: {
    gap: 4,
  },
  greeting: {
    fontSize: 15,
    fontWeight: '500',
  },
  heroHeadline: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  heroBudgetWrap: {
    gap: 8,
  },
  heroBudgetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroBudgetLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  heroBudgetMeta: {
    fontSize: 14,
    fontWeight: '600',
  },
  heroBudgetFooter: {
    gap: 4,
  },
  heroBudgetRemaining: {
    fontSize: 16,
    fontWeight: '600',
  },
  heroBudgetEmotion: {
    fontSize: 14,
    fontWeight: '500',
  },
  quickActionRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  quickActionPrimary: {
    flex: 1.2,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 46,
    borderCurve: 'continuous',
  },
  quickActionSecondary: {
    flex: 0.8,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 46,
    borderCurve: 'continuous',
    backgroundColor: 'transparent',
  },
  quickActionTextPrimary: {
    fontSize: 15,
    fontWeight: '600',
  },
  quickActionTextSecondary: {
    fontSize: 15,
    fontWeight: '500',
  },
  sectionBlock: {
    gap: 12,
  },
  sectionHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionKicker: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  rule: {
    height: 1,
    width: '100%',
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  insightRows: {
    gap: 12,
  },
  insightRow: {
    gap: 8,
  },
  insightRowTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  insightRowTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  insightBarWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  insightTrack: {
    flex: 1,
    height: 8,
    borderRadius: 999,
    overflow: 'hidden',
  },
  insightFill: {
    height: '100%',
    borderRadius: 999,
  },
  insightAmount: {
    minWidth: 36,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'right',
  },
  inlineDivider: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  trendLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  trendSpark: {
    fontSize: 20,
    letterSpacing: 1,
    fontWeight: '600',
  },
  trendAmount: {
    fontSize: 14,
    fontWeight: '500',
  },
  recentHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  recentHint: {
    fontSize: 12,
    fontWeight: '500',
    paddingTop: 4,
  },
  recentList: {
    gap: 12,
  },
  transactionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  transactionMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  transactionCopy: {
    gap: 4,
    flexShrink: 1,
  },
  transactionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  transactionMeta: {
    fontSize: 13,
    fontWeight: '500',
  },
  transactionAmount: {
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'right',
  },
});
