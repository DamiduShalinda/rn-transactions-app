import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, SectionList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ExpenseRow } from '@/components/expense-row';
import { ThemedText } from '@/components/themed-text';
import { defaultExpenseCategories } from '@/constants/budget';
import { Fonts } from '@/constants/theme';
import {
  customCategoriesQuery,
  db,
  deleteExpense,
  expensesForMonthQuery,
  listRecentExpenses,
  toggleLoanPaymentStatus,
} from '@/db';
import migrations from '@/drizzle/migrations';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { formatCurrency, getBudgetRelevantExpenses, getSpentThisMonth, groupExpensesByDay } from '@/lib/budget';

export default function ActivityScreen() {
  const { colors, isDark } = useBudgetTheme();
  const { success, error } = useMigrations(db, migrations);
  const { data: expenses = [] } = useLiveQuery(listRecentExpenses(250));
  const { data: currentMonthExpenses = [] } = useLiveQuery(expensesForMonthQuery());
  const { data: customCategories = [] } = useLiveQuery(customCategoriesQuery());
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedPaymentStatus, setSelectedPaymentStatus] = useState<'All' | 'Paid' | 'Unpaid'>('All');
  const [mutationError, setMutationError] = useState<string | null>(null);

  const filterOptions = ['All', ...defaultExpenseCategories, ...customCategories.map((item) => item.name)];

  const filteredExpenses = expenses
    .filter((expense) => selectedCategory === 'All' || expense.category === selectedCategory)
    .filter((expense) => {
      if (selectedPaymentStatus === 'All') {
        return true;
      }

      return expense.paymentStatus === selectedPaymentStatus.toLowerCase();
    })
    .sort((a, b) => new Date(b.spentAt).getTime() - new Date(a.spentAt).getTime());
  const sections = groupExpensesByDay(filteredExpenses, 'Newest');
  const monthlyTotal = getSpentThisMonth(currentMonthExpenses);
  const budgetRelevantMonthExpenses = getBudgetRelevantExpenses(currentMonthExpenses);

  const totals = new Map<string, number>();
  for (const expense of budgetRelevantMonthExpenses) {
    totals.set(expense.category, (totals.get(expense.category) ?? 0) + expense.amountCents);
  }
  const categoryBreakdown = Array.from(totals.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  async function handleDeleteExpense(id: number) {
    try {
      setMutationError(null);
      await deleteExpense(id);
      await Haptics.selectionAsync();
    } catch (deleteError) {
      setMutationError(deleteError instanceof Error ? deleteError.message : 'Unable to delete expense.');
    }
  }

  async function handleTogglePaymentStatus(id: number, nextStatus: 'paid' | 'unpaid') {
    try {
      setMutationError(null);
      await toggleLoanPaymentStatus(id, nextStatus);
      await Haptics.selectionAsync();
    } catch (toggleError) {
      setMutationError(toggleError instanceof Error ? toggleError.message : 'Unable to update payment status.');
    }
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        {error ? <ThemedText style={{ color: colors.danger }}>Migration error: {error.message}</ThemedText> : null}
        {mutationError ? <ThemedText style={{ color: colors.danger }}>{mutationError}</ThemedText> : null}

        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.listContent}
          stickySectionHeadersEnabled={false}
          showsVerticalScrollIndicator={false}
          renderSectionHeader={({ section }) => (
            <ThemedText style={[styles.sectionHeader, { color: colors.textMuted }]}>{section.title}</ThemedText>
          )}
          renderItem={({ item, index }) => (
            <ExpenseRow
              expense={item}
              index={index}
              onDelete={handleDeleteExpense}
              onTogglePaymentStatus={handleTogglePaymentStatus}
              compact
            />
          )}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListHeaderComponent={
            <View style={styles.headerBlock}>
              <View style={styles.headerCopy}>
                <ThemedText style={[styles.eyebrow, { color: colors.accentStrong }]}>Activity</ThemedText>
                <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Activity</ThemedText>
              </View>

              <View style={styles.heroStats}>
                <View
                  style={[
                    styles.paperOrb,
                    {
                      backgroundColor: isDark ? colors.accent : colors.accentStrong,
                      opacity: isDark ? 0.2 : 0.08,
                    },
                  ]}
                />
                <View
                  style={styles.heroLeadCard}>
                  <View style={[styles.leadAccent, { backgroundColor: colors.accentStrong }]} />
                  <View style={styles.leadHeader}>
                    <View>
                      <ThemedText style={[styles.cardLabel, { color: colors.textMuted }]}>This month</ThemedText>
                      <ThemedText style={[styles.heroCardValue, { color: colors.textPrimary }]}>
                        {formatCurrency(monthlyTotal)}
                      </ThemedText>
                    </View>
                  </View>
                  <ThemedText style={[styles.cardNote, { color: colors.textSecondary }]}>
                    Keep the month visible at a glance. Unpaid loans stay in the list, not in this total.
                  </ThemedText>
                </View>
              </View>

              <View style={styles.sectionIntro}>
                <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Category pull</ThemedText>
                <ThemedText style={[styles.sectionMeta, { color: colors.textMuted }]}>Monthly leaders</ThemedText>
              </View>

              <View style={styles.breakdownGrid}>
                {categoryBreakdown.length === 0 ? (
                  <View style={[styles.emptyPanel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <ThemedText style={[styles.emptyTitle, { color: colors.textPrimary }]}>No pattern yet.</ThemedText>
                    <ThemedText style={[styles.emptyText, { color: colors.textSecondary }]}>
                      Once you add expenses, the strongest categories will surface here first.
                    </ThemedText>
                  </View>
                ) : (
                  categoryBreakdown.map(([category, total], index) => {
                    const isSelected = selectedCategory === category;

                    return (
                      <Pressable
                        key={category}
                        onPress={() => setSelectedCategory(category)}
                        style={[
                          styles.breakdownTile,
                          {
                            backgroundColor: isSelected
                              ? colors.surfaceMuted
                              : index === 0
                                ? colors.surfaceMuted
                                : colors.surface,
                            borderColor: isSelected ? colors.accent : colors.border,
                          },
                        ]}>
                        <View style={styles.breakdownTileHeader}>
                          <View
                            style={[
                              styles.breakdownDot,
                              { backgroundColor: isSelected || index === 0 ? colors.accentStrong : colors.accent },
                            ]}
                          />
                        </View>
                        <ThemedText
                          numberOfLines={2}
                          style={[styles.breakdownName, { color: isSelected ? colors.accentStrong : colors.textPrimary }]}>
                          {category}
                        </ThemedText>
                        <ThemedText style={[styles.breakdownAmount, { color: colors.textPrimary }]}>
                          {formatCurrency(total)}
                        </ThemedText>
                      </Pressable>
                    );
                  })
                )}
              </View>

              <View style={styles.sectionIntro}>
                <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Refine the list</ThemedText>
                <View style={[styles.sortBadge, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
                  <ThemedText style={[styles.sortBadgeText, { color: colors.textPrimary }]}>Latest first</ThemedText>
                </View>
              </View>

              <View style={styles.filterRow}>
                {filterOptions.map((option) => {
                  const isSelected = selectedCategory === option;

                  return (
                    <Pressable
                      key={option}
                      onPress={() => setSelectedCategory(option)}
                      style={[
                        styles.filterChip,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                        isSelected && { backgroundColor: colors.surfaceMuted, borderColor: colors.accent },
                      ]}>
                      <ThemedText style={{ color: isSelected ? colors.accentStrong : colors.textSecondary }}>
                        {option}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.filterRow}>
                {(['All', 'Paid', 'Unpaid'] as const).map((option) => {
                  const isSelected = selectedPaymentStatus === option;

                  return (
                    <Pressable
                      key={option}
                      onPress={() => setSelectedPaymentStatus(option)}
                      style={[
                        styles.filterChip,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                        isSelected && { backgroundColor: colors.surfaceMuted, borderColor: colors.accent },
                      ]}>
                      <ThemedText style={{ color: isSelected ? colors.accentStrong : colors.textSecondary }}>
                        {option}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          }
          ListEmptyComponent={
            <View style={[styles.emptyPanel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <ThemedText style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                {success ? 'No matching entries.' : 'Preparing your ledger...'}
              </ThemedText>
              <ThemedText style={[styles.emptyText, { color: colors.textSecondary }]}>
                {success
                  ? 'Try another category or payment filter, or return to Today to capture a new entry.'
                  : 'The local database is still finishing setup.'}
              </ThemedText>
            </View>
          }
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  screen: { flex: 1, paddingHorizontal: 18, paddingTop: 12 },
  listContent: { paddingBottom: 110 },
  headerBlock: { gap: 16, marginBottom: 16 },
  headerCopy: { gap: 4 },
  eyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: 34,
    lineHeight: 38,
  },
  heroStats: {
    position: 'relative',
  },
  paperOrb: {
    borderRadius: 999,
    height: 96,
    position: 'absolute',
    right: -28,
    top: 28,
    width: 96,
  },
  heroLeadCard: {
    // borderRadius: 28,
    // borderWidth: 1,
    gap: 10,
    minHeight: 154,
    overflow: 'hidden',
    padding: 16,
    shadowOffset: { width: 0, height: 12 },
    shadowRadius: 24,
  },
  leadAccent: {
    borderRadius: 999,
    height: 4,
    width: 54,
  },
  leadHeader: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroCardValue: {
    fontFamily: Fonts.serif,
    fontSize: 34,
    lineHeight: 38,
    marginTop: 2,
  },
  cardNote: {
    fontSize: 13,
    lineHeight: 18,
    maxWidth: 280,
  },
  cardLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  heroPill: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  heroPillDot: {
    borderRadius: 999,
    height: 6,
    width: 6,
  },
  heroPillText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  sectionIntro: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontFamily: Fonts.serif,
    fontSize: 27,
    lineHeight: 31,
  },
  sectionMeta: {
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  breakdownGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  breakdownTile: {
    borderRadius: 24,
    borderWidth: 1,
    width: '48%',
    gap: 8,
    minHeight: 88,
    paddingHorizontal: 11,
    paddingVertical: 10,
  },
  breakdownTileHeader: {
    alignItems: 'flex-start',
  },
  breakdownDot: {
    borderRadius: 999,
    height: 8,
    width: 8,
  },
  breakdownName: {
    fontSize: 14,
    lineHeight: 17,
    fontWeight: '700',
  },
  breakdownAmount: {
    fontFamily: Fonts.serif,
    fontSize: 18,
    lineHeight: 22,
  },
  sortBadge: {
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: 13,
  },
  sortBadgeText: { fontWeight: '600' },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterChip: {
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 38,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginBottom: 8,
    marginTop: 12,
    textTransform: 'uppercase',
  },
  separator: { height: 6 },
  emptyPanel: {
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
});
