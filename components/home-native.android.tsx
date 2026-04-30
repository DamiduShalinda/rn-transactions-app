import {
  Button,
  Column,
  Host,
  LazyColumn,
  LinearProgressIndicator,
  Row,
  Shape,
  Spacer,
  Surface,
  Text,
  TextButton,
} from '@expo/ui/jetpack-compose';
import {
  fillMaxWidth,
  height,
  paddingAll,
  weight,
  width,
} from '@expo/ui/jetpack-compose/modifiers';
import { DrawerActions } from '@react-navigation/native';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useNavigation } from 'expo-router';
import { useMemo } from 'react';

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
import { useColorScheme } from '@/hooks/use-color-scheme';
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

export function HomeNative() {
  const { colors } = useBudgetTheme();
  const { formatMoney } = useCurrencyFormatter();
  const navigation = useNavigation();
  const colorScheme = useColorScheme();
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
    dailyUsedRatio <= 0.7
      ? 'You are within budget'
      : dailyUsedRatio <= 1
        ? `Only ${formatMoney(dailyRemaining)} left for today`
        : 'You are over today\'s budget';

  const topSpendingToday = useMemo(() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date();
    end.setHours(23, 59, 59, 999);

    const map = new Map<string, { categoryName: string; categoryColor: string; total: number }>();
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
          categoryColor: expense.categoryColor ?? colors.accentStrong,
          total: expense.amountCents,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => b.total - a.total).slice(0, 3);
  }, [allExpenses, colors.accentStrong]);

  const topSpendingTotal = topSpendingToday.reduce((sum, entry) => sum + entry.total, 0);

  const weeklyTrend = useMemo(() => {
    const daySums = Array.from({ length: 7 }, () => 0);
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    for (const expense of allExpenses) {
      const expenseDate = new Date(expense.spentAt);
      const expenseStart = new Date(
        expenseDate.getFullYear(),
        expenseDate.getMonth(),
        expenseDate.getDate(),
      ).getTime();
      const diff = Math.floor((todayStart - expenseStart) / 86400000);
      if (diff >= 0 && diff < 7) {
        daySums[6 - diff] += expense.amountCents;
      }
    }

    const peak = Math.max(...daySums, 1);
    const blocks = ['.', ':', '-', '=', '+', '*', '#'];
    const spark = daySums
      .map((sum) => blocks[Math.min(blocks.length - 1, Math.floor((sum / peak) * (blocks.length - 1)))])
      .join('');

    return { spark, total: daySums.reduce((acc, value) => acc + value, 0) };
  }, [allExpenses]);

  return (
    <Host
      colorScheme={colorScheme}
      style={{ flex: 1, backgroundColor: colors.background }}
      useViewportSizeMeasurement>
      <LazyColumn
        verticalArrangement={{ spacedBy: 14 }}
        contentPadding={{ start: 16, top: 18, end: 16, bottom: 128 }}>
        <Row verticalAlignment="center" horizontalArrangement={{ spacedBy: 12 }} modifiers={[fillMaxWidth()]}>
          <TextButton onClick={() => navigation.dispatch(DrawerActions.openDrawer())}>
            <Text color={colors.accentStrong} style={{ typography: 'labelLarge', fontWeight: '700' }}>Menu</Text>
          </TextButton>

          <Column modifiers={[weight(1)]}>
            <Text color={colors.textPrimary} style={{ typography: 'headlineMedium', fontWeight: '700' }}>Home</Text>
            <Text color={colors.textSecondary} style={{ typography: 'bodyMedium', fontWeight: '500' }}>
              {getGreetingByHour()}, {me}
            </Text>
          </Column>

          <Button onClick={openAddExpense} contentPadding={{ start: 18, top: 10, end: 18, bottom: 10 }}>
            <Text color={colors.white} style={{ typography: 'labelLarge', fontWeight: '700' }}>Add</Text>
          </Button>
        </Row>

        <Surface
          color={colors.surface}
          shadowElevation={1}
          shape={Shape.RoundedCorner({ cornerRadii: { topStart: 28, topEnd: 28, bottomStart: 28, bottomEnd: 28 } })}
          modifiers={[fillMaxWidth()]}>
          <Column verticalArrangement={{ spacedBy: 12 }} modifiers={[paddingAll(18)]}>
            <Text color={colors.textSecondary} style={{ typography: 'labelLarge', fontWeight: '700' }}>
              Today spent
            </Text>
            <Text color={colors.textPrimary} style={{ typography: 'displaySmall', fontWeight: '800' }}>
              {formatMoney(todaySpent)}
            </Text>
            <LinearProgressIndicator
              progress={dailyUsedRatio}
              color={dailyUsedRatio >= 1 ? colors.danger : colors.accentStrong}
              trackColor={colors.surfaceMuted}
              modifiers={[fillMaxWidth(), height(8)]}
            />
            <Row verticalAlignment="center" modifiers={[fillMaxWidth()]}>
              <Text color={colors.textSecondary} style={{ typography: 'bodyMedium', fontWeight: '600' }}>
                {dailyUsedPercent}% used
              </Text>
              <Spacer modifiers={[weight(1)]} />
              <Text color={colors.textPrimary} style={{ typography: 'bodyMedium', fontWeight: '700' }}>
                {formatMoney(dailyRemaining)} left
              </Text>
            </Row>
            <Text color={colors.textSecondary} style={{ typography: 'bodySmall', fontWeight: '500' }}>
              {budgetMessage}
            </Text>
          </Column>
        </Surface>

        <Surface
          color={colors.surface}
          shadowElevation={1}
          shape={Shape.RoundedCorner({ cornerRadii: { topStart: 24, topEnd: 24, bottomStart: 24, bottomEnd: 24 } })}
          modifiers={[fillMaxWidth()]}>
          <Column verticalArrangement={{ spacedBy: 14 }} modifiers={[paddingAll(16)]}>
            <Row verticalAlignment="center" modifiers={[fillMaxWidth()]}>
              <Text color={colors.textPrimary} style={{ typography: 'titleMedium', fontWeight: '800' }}>
                Spending Insights
              </Text>
              <Spacer modifiers={[weight(1)]} />
              <Text color={colors.textSecondary} style={{ typography: 'labelMedium', fontWeight: '700' }}>
                Today
              </Text>
            </Row>

            {topSpendingToday.map((category) => {
              const ratio = topSpendingTotal > 0 ? category.total / topSpendingTotal : 0;
              return (
                <Column
                  key={category.categoryName}
                  verticalArrangement={{ spacedBy: 8 }}
                  modifiers={[fillMaxWidth()]}>
                  <Row verticalAlignment="center" modifiers={[fillMaxWidth()]}>
                    <Surface
                      color={category.categoryColor}
                      shape={Shape.Circle({})}
                      modifiers={[width(12), height(12)]}
                    />
                    <Spacer modifiers={[width(10)]} />
                    <Text color={colors.textPrimary} style={{ typography: 'bodyMedium', fontWeight: '700' }}>
                      {category.categoryName}
                    </Text>
                    <Spacer modifiers={[weight(1)]} />
                    <Text color={colors.textSecondary} style={{ typography: 'bodyMedium', fontWeight: '700' }}>
                      {Math.round(ratio * 100)}%
                    </Text>
                  </Row>
                  <LinearProgressIndicator
                    progress={ratio}
                    color={category.categoryColor}
                    trackColor={colors.surfaceMuted}
                    modifiers={[fillMaxWidth(), height(7)]}
                  />
                </Column>
              );
            })}

            {topSpendingToday.length === 0 ? (
              <Text color={colors.textSecondary} style={{ typography: 'bodyMedium', fontWeight: '500' }}>
                No spending yet today.
              </Text>
            ) : null}

            <Text color={colors.textSecondary} style={{ typography: 'bodySmall', fontWeight: '600' }}>
              This week: {weeklyTrend.spark}  {formatMoney(weeklyTrend.total)}
            </Text>
          </Column>
        </Surface>

        <Surface
          color={colors.surface}
          shadowElevation={1}
          shape={Shape.RoundedCorner({ cornerRadii: { topStart: 24, topEnd: 24, bottomStart: 24, bottomEnd: 24 } })}
          modifiers={[fillMaxWidth()]}>
          <Column verticalArrangement={{ spacedBy: 14 }} modifiers={[paddingAll(16)]}>
            <Row verticalAlignment="center" modifiers={[fillMaxWidth()]}>
              <Text color={colors.textPrimary} style={{ typography: 'titleMedium', fontWeight: '800' }}>
                Recent Transactions
              </Text>
              <Spacer modifiers={[weight(1)]} />
              <Text color={colors.accentStrong} style={{ typography: 'labelMedium', fontWeight: '700' }}>
                {formatMoney(monthlyRemaining)} left
              </Text>
            </Row>

            {recent.slice(0, 4).map((item) => (
              <Row key={item.id} verticalAlignment="center" horizontalArrangement={{ spacedBy: 12 }} modifiers={[fillMaxWidth()]}>
                <Surface
                  color={item.categoryColor ?? colors.accentStrong}
                  shape={Shape.Circle({})}
                  modifiers={[width(12), height(12)]}
                />

                <Column modifiers={[weight(1)]}>
                  <Text color={colors.textPrimary} style={{ typography: 'bodyLarge', fontWeight: '700' }} maxLines={1} overflow="ellipsis">
                    {item.title}
                  </Text>
                  <Text color={colors.textSecondary} style={{ typography: 'bodySmall', fontWeight: '500' }} maxLines={1} overflow="ellipsis">
                    {formatSpentDateLabel(item.spentAt)} | {item.categoryName ?? 'Other'}
                  </Text>
                </Column>

                <Text color={colors.danger} style={{ typography: 'bodyLarge', fontWeight: '800' }}>
                  -{formatMoney(item.amountCents)}
                </Text>
              </Row>
            ))}

            {!recent.length ? (
              <Text color={colors.textSecondary} style={{ typography: 'bodyMedium', fontWeight: '500' }}>
                No transactions yet.
              </Text>
            ) : null}
          </Column>
        </Surface>
      </LazyColumn>
    </Host>
  );
}
