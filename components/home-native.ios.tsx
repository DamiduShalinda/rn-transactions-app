import {
  Button,
  HStack,
  Host,
  Image,
  Label,
  List,
  ProgressView,
  Section,
  Spacer,
  Text,
  VStack
} from '@expo/ui/swift-ui';
import {
  buttonStyle,
  controlSize,
  font,
  foregroundStyle,
  labelStyle,
  listRowSeparator,
  listSectionSpacing,
  listStyle,
  monospacedDigit,
  padding,
  scrollContentBackground,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import { DrawerActions } from '@react-navigation/native';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useNavigation } from 'expo-router';
import { useMemo } from 'react';
import { PlatformColor, StyleSheet } from 'react-native';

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

type SystemImage = React.ComponentProps<typeof Label>['systemImage'];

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

function getCategorySystemImage(name?: string | null): SystemImage {
  const normalized = name?.toLowerCase() ?? '';

  if (normalized.includes('food') || normalized.includes('dining') || normalized.includes('restaurant')) {
    return 'fork.knife.circle.fill';
  }
  if (normalized.includes('transport') || normalized.includes('travel') || normalized.includes('fuel')) {
    return 'car.circle.fill';
  }
  if (normalized.includes('home') || normalized.includes('rent')) {
    return 'house.circle.fill';
  }
  if (normalized.includes('shop') || normalized.includes('grocer')) {
    return 'cart.circle.fill';
  }
  if (normalized.includes('health') || normalized.includes('medical')) {
    return 'cross.case.circle.fill';
  }
  if (normalized.includes('entertainment') || normalized.includes('movie')) {
    return 'play.tv.fill';
  }

  return 'creditcard.circle.fill';
}

export function HomeNative() {
  const { colors } = useBudgetTheme();
  const { formatMoney } = useCurrencyFormatter();
  const navigation = useNavigation();
  const colorScheme = useColorScheme() === 'dark' ? 'dark' : 'light';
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
          categoryIcon: expense.categoryIcon ?? '',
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
      style={styles.host}
      useViewportSizeMeasurement>
      <List
        modifiers={[
          listStyle('insetGrouped'),
          scrollContentBackground('hidden'),
          listSectionSpacing('compact'),
          tint(colors.accentStrong),
        ]}>
        <Section>
          <HStack
            spacing={12}
            modifiers={[padding({ vertical: 10 }), listRowSeparator('hidden')]}>

            <Button
              label="Menu"
              systemImage="sidebar.left"
              onPress={() => navigation.dispatch(DrawerActions.openDrawer())}
              modifiers={[
                buttonStyle('glass'),
                controlSize('regular'),
                labelStyle('iconOnly'),
                tint(colors.accentStrong),
              ]}
            />

            <VStack alignment="leading" spacing={2}>
              <Text modifiers={[font({ size: 28, weight: 'bold', design: 'rounded' })]}>
                Home
              </Text>

              <Text
                modifiers={[
                  font({ size: 13, weight: 'medium' }),
                  foregroundStyle({ type: 'hierarchical', style: 'secondary' }),
                ]}>
                {getGreetingByHour()}, {me}
              </Text>
            </VStack>

            <Spacer />

            <Button
              label="Add Expense"
              systemImage="plus"
              onPress={openAddExpense}
              modifiers={[
                buttonStyle('glass'),
                controlSize('regular'),
                labelStyle('iconOnly'),
                tint(colors.accentStrong),
              ]}
            />
          </HStack>
        </Section>

        <Section
          footer={
            <Text modifiers={[
              font({ size: 13, weight: 'medium' }),
              foregroundStyle({ type: 'hierarchical', style: 'secondary' }),
            ]}>
              {budgetMessage}
            </Text>
          }>
          <VStack alignment="leading" spacing={12} modifiers={[padding({ vertical: 8 })]}>
            <Label title="Today spent" systemImage="creditcard.fill" />

            <Text
              modifiers={[
                font({ size: 36, weight: 'bold', design: 'rounded' }),
                monospacedDigit(),
              ]}>
              {formatMoney(todaySpent)}
            </Text>

            <ProgressView
              value={dailyUsedRatio}
              modifiers={[
                tint(dailyUsedRatio >= 1 ? colors.danger : colors.accentStrong),
              ]}
            />

            <HStack>
              <Text modifiers={[
                font({ size: 14, weight: 'medium' }),
                foregroundStyle({ type: 'hierarchical', style: 'secondary' }),
              ]}>
                {dailyUsedPercent}% used
              </Text>

              <Spacer />

              <Text modifiers={[
                font({ size: 14, weight: 'semibold' }),
                monospacedDigit(),
              ]}>
                {formatMoney(dailyRemaining)} left
              </Text>
            </HStack>
          </VStack>
        </Section>

        <Section
          title="Spending Insights"
          footer={
            <Text modifiers={[font({ size: 13, weight: 'medium' }), foregroundStyle({ type: 'hierarchical', style: 'secondary' })]}>
              This week: {weeklyTrend.spark}  {formatMoney(weeklyTrend.total)}
            </Text>
          }>
          {topSpendingToday.map((category) => {
            const ratio = topSpendingTotal > 0 ? category.total / topSpendingTotal : 0;
            return (
              <VStack
                key={`${category.categoryName}-${category.categoryIcon}`}
                alignment="leading"
                spacing={8}
                modifiers={[padding({ vertical: 2 })]}>
                <HStack spacing={10}>
                  <Label title={category.categoryName} systemImage={getCategorySystemImage(category.categoryName)} />
                  <Spacer />
                  <Text modifiers={[font({ weight: 'semibold' }), monospacedDigit()]}>{Math.round(ratio * 100)}%</Text>
                </HStack>
                <ProgressView value={ratio} modifiers={[tint(category.categoryColor)]} />
              </VStack>
            );
          })}
          {topSpendingToday.length === 0 ? (
            <Label
              title="No spending yet today"
              systemImage="checkmark.circle.fill"
              modifiers={[foregroundStyle({ type: 'hierarchical', style: 'secondary' })]}
            />
          ) : null}
        </Section>

        <Section
          title="Recent Transactions"
          footer={
            <Text modifiers={[font({ size: 13, weight: 'medium' }), foregroundStyle({ type: 'color', color: colors.accentStrong })]}>
              Monthly left: {formatMoney(monthlyRemaining)}
            </Text>
          }>
          {recent.slice(0, 4).map((item) => (
            <HStack key={item.id} spacing={12} >
              <Image
                systemName={getCategorySystemImage(item.categoryName)}
                size={34}
                color={item.categoryColor ?? colors.accentStrong}
              />

              <VStack alignment="leading" spacing={3}>
                <Text modifiers={[font({ size: 16, weight: 'semibold' })]}>
                  {item.title}
                </Text>

                <Text
                  modifiers={[
                    font({ size: 13, weight: 'medium' }),
                    foregroundStyle({ type: 'hierarchical', style: 'secondary' }),
                  ]}>
                  {formatSpentDateLabel(item.spentAt)} · {item.categoryName ?? 'Other'}
                </Text>
              </VStack>

              <Spacer />

              <Text
                modifiers={[
                  font({ size: 16, weight: 'bold', design: 'rounded' }),
                  foregroundStyle(colors.danger),
                  monospacedDigit(),
                ]}>
                −{formatMoney(item.amountCents)}
              </Text>
            </HStack>
          ))}
          {!recent.length ? (
            <Label
              title="No transactions yet"
              systemImage="tray.fill"
              modifiers={[foregroundStyle({ type: 'hierarchical', style: 'secondary' })]}
            />
          ) : null}
        </Section>
      </List>
    </Host>
  );
}

const styles = StyleSheet.create({
  host: {
    flex: 1,
    backgroundColor: PlatformColor('systemGroupedBackground'),
  },
});
