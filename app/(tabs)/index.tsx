import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { BudgetTargetSheet } from '@/components/budget-target-sheet';
import { ExpenseRow } from '@/components/expense-row';
import { ExpenseSheet } from '@/components/expense-sheet';
import { ThemedText } from '@/components/themed-text';
import { defaultExpenseCategories } from '@/constants/budget';
import { Fonts } from '@/constants/theme';
import {
  createExpense,
  customCategoriesQuery,
  db,
  expensesForMonthQuery,
  monthlyBudgetQuery,
  recentExpensesQuery,
  setMonthlyBudget,
} from '@/db';
import migrations from '@/drizzle/migrations';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { formatCurrency, getBudgetRelevantExpenses, getRemainingBudget, getSpentThisMonth } from '@/lib/budget';

export default function TodayScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useBudgetTheme();
  const { success, error } = useMigrations(db, migrations);
  const { data: recentExpenses = [] } = useLiveQuery(recentExpensesQuery(4));
  const { data: currentMonthExpenses = [] } = useLiveQuery(expensesForMonthQuery());
  const { data: budgetRows = [] } = useLiveQuery(monthlyBudgetQuery());
  const { data: customCategories = [] } = useLiveQuery(customCategoriesQuery());
  const [isExpenseSheetVisible, setExpenseSheetVisible] = useState(false);
  const [isBudgetSheetVisible, setBudgetSheetVisible] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);

  const categories = useMemo(
    () => [...defaultExpenseCategories, ...customCategories.map((item) => item.name)],
    [customCategories],
  );

  const monthlyBudgetCents = budgetRows[0]?.monthlyBudgetCents ?? null;
  const budgetRelevantMonthExpenses = useMemo(
    () => getBudgetRelevantExpenses(currentMonthExpenses),
    [currentMonthExpenses],
  );
  const spentThisMonthCents = getSpentThisMonth(currentMonthExpenses);
  const remainingBudgetCents =
    monthlyBudgetCents === null ? null : getRemainingBudget(monthlyBudgetCents, spentThisMonthCents);
  const budgetProgress = monthlyBudgetCents ? Math.min(spentThisMonthCents / monthlyBudgetCents, 1) : 0;
  const isOverBudget = monthlyBudgetCents !== null && (remainingBudgetCents ?? 0) < 0;
  const averageSpendCents =
    budgetRelevantMonthExpenses.length > 0 ? Math.round(spentThisMonthCents / budgetRelevantMonthExpenses.length) : 0;
  const highestSpendCents =
    budgetRelevantMonthExpenses.length > 0
      ? budgetRelevantMonthExpenses.reduce((max, expense) => Math.max(max, expense.amountCents), 0)
      : 0;

  const categoryHighlights = useMemo(() => {
    const totals = new Map<string, number>();

    for (const expense of budgetRelevantMonthExpenses) {
      totals.set(expense.category, (totals.get(expense.category) ?? 0) + expense.amountCents);
    }

    return Array.from(totals.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);
  }, [budgetRelevantMonthExpenses]);
  const topCategoryTotalCents = categoryHighlights[0]?.[1] ?? 0;

  async function handleSaveExpense(input: {
    title: string;
    amountCents: number;
    category: string;
    spentAt: Date;
    type: 'expense' | 'loan';
    paymentStatus: 'paid' | 'unpaid';
  }) {
    setMutationError(null);
    await createExpense(input);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }

  async function handleSaveBudget(amountCents: number) {
    setMutationError(null);
    await setMonthlyBudget(amountCents);
    await Haptics.selectionAsync();
  }

  const isReady = success && !error;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: 124 + insets.bottom }]}
          showsVerticalScrollIndicator={false}>
          <View style={styles.masthead}>
            <ThemedText style={[styles.kicker, { color: colors.accentStrong }]}>Daily ledger</ThemedText>
            <ThemedText style={[styles.headline, { color: colors.textPrimary }]}>Today</ThemedText>
          </View>

          <Pressable
            onPress={() => setExpenseSheetVisible(true)}
            style={[
              styles.heroAction,
              {
                backgroundColor: colors.accentStrong,
                shadowColor: colors.shadow,
              },
            ]}>
            <View style={styles.heroActionIcon}>
              <MaterialIcons name="add" size={20} color={colors.white} />
            </View>
            <View style={styles.heroActionCopy}>
              <ThemedText style={styles.heroActionTitle}>Add transaction</ThemedText>
              <ThemedText style={styles.heroActionText}>Start here</ThemedText>
            </View>
            <MaterialIcons name="north-east" size={18} color={colors.white} />
          </Pressable>

          <View
            style={[
              styles.leadPanel,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                shadowColor: colors.shadow,
                shadowOpacity: isDark ? 0.24 : 0.1,
              },
            ]}>
            <View style={[styles.paperOrb, { backgroundColor: colors.surfaceMuted }]} />
            <View style={[styles.paperTab, { backgroundColor: colors.accentStrong }]} />

            <View style={styles.metricMosaic}>
              <View style={styles.heroMetric}>
                <ThemedText style={[styles.metricLabel, { color: colors.textMuted }]}>Month spent</ThemedText>
                <ThemedText style={[styles.heroMetricValue, { color: colors.textPrimary }]}>
                  {formatCurrency(spentThisMonthCents)}
                </ThemedText>
                <ThemedText style={[styles.metricNote, { color: colors.textSecondary }]}>
                  {currentMonthExpenses.length === 0
                    ? 'No entries logged yet.'
                    : `${budgetRelevantMonthExpenses.length} counted entries shaping this month.`}
                </ThemedText>
              </View>

              <View style={styles.metricStack}>
                <View style={[styles.statChipCard, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
                  <ThemedText style={[styles.metricLabel, { color: colors.textMuted }]}>Average</ThemedText>
                  <ThemedText style={[styles.metricValue, { color: colors.textPrimary }]}>
                    {budgetRelevantMonthExpenses.length === 0 ? '—' : formatCurrency(averageSpendCents)}
                  </ThemedText>
                </View>

                <View style={[styles.statChipCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <ThemedText style={[styles.metricLabel, { color: colors.textMuted }]}>Entries</ThemedText>
                  <ThemedText style={[styles.metricValue, { color: colors.textPrimary }]}>
                    {budgetRelevantMonthExpenses.length}
                  </ThemedText>
                </View>
              </View>

              <View style={[styles.highestStrip, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
                <ThemedText style={[styles.metricLabel, { color: colors.textMuted }]}>Highest</ThemedText>
                <ThemedText style={[styles.metricValue, { color: colors.textPrimary }]}>
                  {budgetRelevantMonthExpenses.length === 0 ? '—' : formatCurrency(highestSpendCents)}
                </ThemedText>
                <MaterialIcons name="trending-up" size={18} color={colors.accentStrong} />
              </View>
            </View>

            {monthlyBudgetCents === null ? (
              <Pressable
                onPress={() => setBudgetSheetVisible(true)}
                style={[styles.targetPrompt, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
                <View style={styles.targetPromptCopy}>
                  <ThemedText style={[styles.metricLabel, { color: colors.textMuted }]}>Budget frame</ThemedText>
                  <ThemedText style={[styles.targetPromptTitle, { color: colors.textPrimary }]}>Add a monthly target</ThemedText>
                </View>
                <MaterialIcons name="north-east" size={18} color={colors.accentStrong} />
              </Pressable>
            ) : (
              <View style={[styles.targetCard, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
                <View style={styles.targetHeader}>
                  <View style={styles.targetHeaderCopy}>
                    <ThemedText style={[styles.metricLabel, { color: colors.textMuted }]}>Target</ThemedText>
                    <ThemedText style={[styles.targetValue, { color: colors.textPrimary }]}>
                      {formatCurrency(monthlyBudgetCents)}
                    </ThemedText>
                  </View>
                  <Pressable
                    onPress={() => setBudgetSheetVisible(true)}
                    style={[styles.secondaryPill, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
                    <ThemedText style={[styles.secondaryPillText, { color: colors.textPrimary }]}>Adjust</ThemedText>
                  </Pressable>
                </View>

                <View style={[styles.progressTrack, { backgroundColor: colors.surfaceRaised }]}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${Math.max(budgetProgress * 100, 8)}%`,
                        backgroundColor: isOverBudget ? colors.danger : colors.success,
                      },
                    ]}
                  />
                </View>

                <View style={styles.targetFooter}>
                  <View style={styles.targetStat}>
                    <ThemedText style={[styles.metricLabel, { color: colors.textMuted }]}>Balance</ThemedText>
                    <ThemedText style={[styles.balanceText, { color: isOverBudget ? colors.danger : colors.success }]}>
                      {remainingBudgetCents === null
                        ? '—'
                        : isOverBudget
                          ? `Over by ${formatCurrency(Math.abs(remainingBudgetCents))}`
                          : formatCurrency(remainingBudgetCents)}
                    </ThemedText>
                  </View>
                  <View style={styles.targetStat}>
                    <ThemedText style={[styles.metricLabel, { color: colors.textMuted }]}>Top category</ThemedText>
                    <ThemedText style={[styles.balanceText, { color: colors.textPrimary }]}>
                      {categoryHighlights[0]?.[0] ?? '—'}
                    </ThemedText>
                    {topCategoryTotalCents > 0 ? (
                      <ThemedText style={[styles.miniMeta, { color: colors.textSecondary }]}>
                        {formatCurrency(topCategoryTotalCents)}
                      </ThemedText>
                    ) : null}
                  </View>
                </View>
              </View>
            )}
          </View>

          <View style={styles.sectionHeader}>
            <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Month in focus</ThemedText>
            <ThemedText style={[styles.sectionMeta, { color: colors.textMuted }]}>Top categories</ThemedText>
          </View>

          <View style={styles.highlightStack}>
            {categoryHighlights.length === 0 ? (
              <View style={[styles.emptyState, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <ThemedText style={[styles.emptyTitle, { color: colors.textPrimary }]}>Nothing to read yet.</ThemedText>
                <ThemedText style={[styles.emptyText, { color: colors.textSecondary }]}>
                  Add your first entry and this section will start summarizing the month.
                </ThemedText>
              </View>
            ) : (
              categoryHighlights.map(([category, total], index) => (
                <View
                  key={category}
                  style={[
                    styles.highlightRow,
                    {
                      backgroundColor: index === 0 ? colors.surfaceMuted : colors.surface,
                      borderColor: colors.border,
                    },
                  ]}>
                  <View
                    style={[
                      styles.highlightBar,
                      { backgroundColor: index === 0 ? colors.accentStrong : colors.accent },
                    ]}
                  />
                  <View style={styles.highlightCopy}>
                    <ThemedText style={[styles.highlightName, { color: colors.textPrimary }]}>{category}</ThemedText>
                    <ThemedText style={[styles.miniMeta, { color: colors.textSecondary }]}>
                      {index === 0 ? 'Leading category this month' : 'Running monthly total'}
                    </ThemedText>
                  </View>
                  <ThemedText style={[styles.highlightAmount, { color: colors.textPrimary }]}>
                    {formatCurrency(total)}
                  </ThemedText>
                </View>
              ))
            )}
          </View>

          <View style={styles.sectionHeader}>
            <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Latest entries</ThemedText>
            <ThemedText style={[styles.sectionMeta, { color: colors.textMuted }]}>Most recent four</ThemedText>
          </View>

          <View style={styles.listStack}>
            {recentExpenses.length === 0 ? (
              <View style={[styles.emptyState, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <ThemedText style={[styles.emptyTitle, { color: colors.textPrimary }]}>No entries yet.</ThemedText>
                <ThemedText style={[styles.emptyText, { color: colors.textSecondary }]}>
                  Use the button below to record the first spend and establish the flow.
                </ThemedText>
                <Pressable
                  onPress={() => setExpenseSheetVisible(true)}
                  style={[styles.inlineAction, { backgroundColor: colors.accent }]}>
                  <ThemedText style={styles.inlineActionText}>Record first entry</ThemedText>
                </Pressable>
              </View>
            ) : (
              recentExpenses.map((expense, index) => (
                <ExpenseRow key={expense.id} expense={expense} index={index} compact />
              ))
            )}
          </View>

          {error ? <ThemedText style={{ color: colors.danger }}>Migration error: {error.message}</ThemedText> : null}
          {mutationError ? <ThemedText style={{ color: colors.danger }}>{mutationError}</ThemedText> : null}
        </ScrollView>

        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
            setExpenseSheetVisible(true);
          }}
          disabled={!isReady}
          style={[
            styles.fab,
            { backgroundColor: colors.accent, shadowColor: colors.shadow },
            !isReady && styles.fabDisabled,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Add expense">
          <MaterialIcons name="edit" size={22} color={colors.white} />
        </Pressable>

        <ExpenseSheet
          isVisible={isExpenseSheetVisible}
          categories={categories}
          onClose={() => setExpenseSheetVisible(false)}
          onSubmit={handleSaveExpense}
        />
        <BudgetTargetSheet
          isVisible={isBudgetSheetVisible}
          initialBudgetCents={monthlyBudgetCents}
          onClose={() => setBudgetSheetVisible(false)}
          onSubmit={handleSaveBudget}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  screen: { flex: 1 },
  scrollContent: { gap: 14, paddingHorizontal: 18, paddingTop: 14 },
  masthead: { gap: 4, paddingTop: 4 },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  headline: {
    fontFamily: Fonts.serif,
    fontSize: 34,
    lineHeight: 38,
  },
  heroAction: {
    alignItems: 'center',
    borderRadius: 24,
    flexDirection: 'row',
    gap: 12,
    minHeight: 68,
    paddingHorizontal: 16,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
  },
  heroActionIcon: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 999,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  heroActionCopy: { flex: 1, gap: 1 },
  heroActionTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  heroActionText: {
    color: 'rgba(255,255,255,0.86)',
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  leadPanel: {
    borderRadius: 28,
    borderWidth: 1,
    gap: 14,
    padding: 16,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
    overflow: 'hidden',
  },
  paperOrb: {
    borderRadius: 999,
    height: 120,
    position: 'absolute',
    right: -34,
    top: -28,
    width: 120,
  },
  paperTab: {
    borderBottomLeftRadius: 18,
    height: 26,
    position: 'absolute',
    right: 0,
    top: 0,
    width: 64,
  },
  panelEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  metricMosaic: {
    gap: 10,
  },
  heroMetric: {
    minHeight: 118,
    padding: 16,
  },
  heroMetricValue: {
    fontFamily: Fonts.serif,
    fontSize: 30,
    lineHeight: 34,
    marginTop: 6,
  },
  metricNote: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: 6,
    maxWidth: 200,
  },
  metricStack: {
    flexDirection: 'row',
    gap: 10,
  },
  statChipCard: {
    borderRadius: 18,
    borderWidth: 1,
    flex: 1,
    minHeight: 82,
    padding: 12,
  },
  highestStrip: {
    alignItems: 'center',
    borderRadius: 22,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 3,
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  metricValue: {
    fontFamily: Fonts.serif,
    fontSize: 21,
    lineHeight: 25,
  },
  targetPrompt: {
    alignItems: 'center',
    borderRadius: 22,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    padding: 14,
  },
  targetPromptCopy: { flex: 1, gap: 4 },
  targetPromptTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  targetCard: {
    borderRadius: 22,
    borderWidth: 1,
    gap: 12,
    padding: 14,
  },
  targetHeader: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  targetHeaderCopy: { gap: 4 },
  targetValue: {
    fontFamily: Fonts.serif,
    fontSize: 23,
    lineHeight: 27,
  },
  secondaryPill: {
    borderRadius: 999,
    borderWidth: 1,
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  secondaryPillText: { fontWeight: '600' },
  progressTrack: {
    borderRadius: 999,
    height: 8,
    overflow: 'hidden',
  },
  progressFill: {
    borderRadius: 999,
    height: '100%',
  },
  targetFooter: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  targetStat: {
    flex: 1,
  },
  balanceText: {
    fontSize: 15,
    fontWeight: '700',
  },
  miniMeta: {
    fontSize: 12,
    lineHeight: 16,
  },
  sectionHeader: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  sectionTitle: {
    fontFamily: Fonts.serif,
    fontSize: 24,
    lineHeight: 28,
  },
  sectionMeta: {
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  highlightStack: { gap: 10 },
  highlightRow: {
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 15,
  },
  highlightBar: {
    alignSelf: 'stretch',
    borderRadius: 999,
    width: 4,
  },
  highlightCopy: { flex: 1, gap: 4 },
  highlightName: {
    fontSize: 18,
    fontWeight: '700',
  },
  highlightAmount: {
    fontFamily: Fonts.serif,
    fontSize: 22,
    lineHeight: 26,
  },
  listStack: { gap: 10 },
  emptyState: {
    borderRadius: 24,
    borderWidth: 1,
    gap: 10,
    padding: 18,
  },
  emptyTitle: {
    fontFamily: Fonts.serif,
    fontSize: 24,
    lineHeight: 28,
  },
  emptyText: {
    fontSize: 14,
    lineHeight: 21,
  },
  inlineAction: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    justifyContent: 'center',
    marginTop: 2,
    minHeight: 42,
    paddingHorizontal: 14,
  },
  inlineActionText: { color: '#FFFFFF', fontWeight: '700' },
  fab: {
    alignItems: 'center',
    borderRadius: 999,
    bottom: 20,
    height: 58,
    justifyContent: 'center',
    position: 'absolute',
    right: 16,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    width: 58,
  },
  fabDisabled: { opacity: 0.45 },
});
