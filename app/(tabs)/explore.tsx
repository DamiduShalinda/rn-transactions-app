import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, View } from 'react-native';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ExpenseRow } from '@/components/expense-row';
import { ThemedText } from '@/components/themed-text';
import { defaultExpenseCategories } from '@/constants/budget';
import { Fonts } from '@/constants/theme';
import { customCategoriesQuery, db, deleteExpense, expensesForMonthQuery, listRecentExpenses } from '@/db';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import migrations from '@/drizzle/migrations';
import { formatCurrency, getSpentThisMonth, groupExpensesByDay } from '@/lib/budget';

export default function ActivityScreen() {
  const { colors, isDark } = useBudgetTheme();
  const { success, error } = useMigrations(db, migrations);
  const { data: expenses = [] } = useLiveQuery(listRecentExpenses(250));
  const { data: currentMonthExpenses = [] } = useLiveQuery(expensesForMonthQuery());
  const { data: customCategories = [] } = useLiveQuery(customCategoriesQuery());
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [sortOrder, setSortOrder] = useState<'Newest' | 'Oldest'>('Newest');
  const [mutationError, setMutationError] = useState<string | null>(null);

  const filterOptions = useMemo(
    () => ['All', ...defaultExpenseCategories, ...customCategories.map((item) => item.name)],
    [customCategories],
  );

  const filteredExpenses = expenses.filter((expense) => selectedCategory === 'All' || expense.category === selectedCategory);
  const orderedExpenses = sortOrder === 'Newest' ? filteredExpenses : [...filteredExpenses].reverse();
  const sections = groupExpensesByDay(orderedExpenses, sortOrder);
  const monthlyTotal = getSpentThisMonth(currentMonthExpenses);
  const averageEntry = expenses.length > 0 ? Math.round(expenses.reduce((sum, item) => sum + item.amountCents, 0) / expenses.length) : 0;

  const categoryBreakdown = useMemo(() => {
    const totals = new Map<string, number>();

    for (const expense of currentMonthExpenses) {
      totals.set(expense.category, (totals.get(expense.category) ?? 0) + expense.amountCents);
    }

    return Array.from(totals.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);
  }, [currentMonthExpenses]);

  async function handleDeleteExpense(id: number) {
    try {
      setMutationError(null);
      await deleteExpense(id);
      await Haptics.selectionAsync();
    } catch (deleteError) {
      setMutationError(deleteError instanceof Error ? deleteError.message : 'Unable to delete expense.');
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
          renderItem={({ item, index }) => <ExpenseRow expense={item} index={index} onDelete={handleDeleteExpense} compact />}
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
                  style={[
                    styles.heroLeadCard,
                    {
                      backgroundColor: colors.surfaceRaised,
                      borderColor: colors.border,
                      shadowColor: colors.shadow,
                      shadowOpacity: isDark ? 0.24 : 0.1,
                    },
                  ]}>
                  <View style={[styles.leadAccent, { backgroundColor: colors.accentStrong }]} />
                  <View style={styles.leadHeader}>
                    <View>
                      <ThemedText style={[styles.cardLabel, { color: colors.textMuted }]}>This month</ThemedText>
                      <ThemedText style={[styles.heroCardValue, { color: colors.textPrimary }]}>
                        {formatCurrency(monthlyTotal)}
                      </ThemedText>
                    </View>
                    <View style={[styles.heroPill, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                      <View style={[styles.heroPillDot, { backgroundColor: colors.accentStrong }]} />
                      <ThemedText style={[styles.heroPillText, { color: colors.textSecondary }]}>Live total</ThemedText>
                    </View>
                  </View>
                  <ThemedText style={[styles.cardNote, { color: colors.textSecondary }]}>
                    Keep the month visible at a glance, then trim the noise below.
                  </ThemedText>
                </View>

                <View style={styles.sideStack}>
                  <View
                    style={[
                      styles.sideCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: colors.border,
                        shadowColor: colors.shadow,
                        shadowOpacity: isDark ? 0.18 : 0.08,
                      },
                    ]}>
                    <View style={[styles.sideAccent, { backgroundColor: colors.accent }]} />
                    <ThemedText style={[styles.cardLabel, { color: colors.textMuted }]}>Saved entries</ThemedText>
                    <ThemedText style={[styles.cardValue, { color: colors.textPrimary }]}>{expenses.length}</ThemedText>
                    <ThemedText style={[styles.cardHint, { color: colors.textSecondary }]}>Tracked in the ledger</ThemedText>
                  </View>

                  <View
                    style={[
                      styles.sideCard,
                      {
                        backgroundColor: colors.surfaceRaised,
                        borderColor: colors.border,
                      },
                    ]}>
                    <View style={[styles.sideAccent, { backgroundColor: colors.accentStrong }]} />
                    <ThemedText style={[styles.cardLabel, { color: colors.textMuted }]}>Average</ThemedText>
                    <ThemedText style={[styles.cardValue, { color: colors.textPrimary }]}>
                      {expenses.length === 0 ? '—' : formatCurrency(averageEntry)}
                    </ThemedText>
                    <ThemedText style={[styles.cardHint, { color: colors.textSecondary }]}>Per expense entry</ThemedText>
                  </View>
                </View>
              </View>

              <View style={styles.sectionIntro}>
                <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Category pull</ThemedText>
                <ThemedText style={[styles.sectionMeta, { color: colors.textMuted }]}>Monthly leaders</ThemedText>
              </View>

              <View style={styles.breakdownStack}>
                {categoryBreakdown.length === 0 ? (
                  <View style={[styles.emptyPanel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <ThemedText style={[styles.emptyTitle, { color: colors.textPrimary }]}>No pattern yet.</ThemedText>
                    <ThemedText style={[styles.emptyText, { color: colors.textSecondary }]}>
                      Once you add expenses, the strongest categories will surface here first.
                    </ThemedText>
                  </View>
                ) : (
                  categoryBreakdown.map(([category, total], index) => (
                    <View
                      key={category}
                      style={[
                        styles.breakdownRow,
                        {
                          backgroundColor: index === 0 ? colors.surfaceMuted : colors.surface,
                          borderColor: colors.border,
                        },
                      ]}>
                      <View
                        style={[
                          styles.breakdownBar,
                          { backgroundColor: index === 0 ? colors.accentStrong : colors.accent },
                        ]}
                      />
                      <ThemedText style={[styles.breakdownName, { color: colors.textPrimary }]}>{category}</ThemedText>
                      <ThemedText style={[styles.breakdownAmount, { color: colors.textPrimary }]}>
                        {formatCurrency(total)}
                      </ThemedText>
                    </View>
                  ))
                )}
              </View>

              <View style={styles.sectionIntro}>
                <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Refine the list</ThemedText>
                <Pressable
                  onPress={() => setSortOrder((current) => (current === 'Newest' ? 'Oldest' : 'Newest'))}
                  style={[styles.sortButton, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
                  <ThemedText style={[styles.sortButtonText, { color: colors.textPrimary }]}>{sortOrder}</ThemedText>
                </Pressable>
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
            </View>
          }
          ListEmptyComponent={
            <View style={[styles.emptyPanel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <ThemedText style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                {success ? 'No matching entries.' : 'Preparing your ledger...'}
              </ThemedText>
              <ThemedText style={[styles.emptyText, { color: colors.textSecondary }]}>
                {success
                  ? 'Try another category or return to Today to capture a new spend.'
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
    flexDirection: 'row',
    gap: 10,
    position: 'relative',
  },
  paperOrb: {
    borderRadius: 999,
    height: 96,
    position: 'absolute',
    right: -18,
    top: -18,
    width: 96,
  },
  heroLeadCard: {
    borderRadius: 28,
    borderWidth: 1,
    flex: 1,
    gap: 10,
    minHeight: 160,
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
    maxWidth: 220,
  },
  sideStack: {
    gap: 10,
    width: 132,
  },
  sideCard: {
    borderRadius: 20,
    borderWidth: 1,
    gap: 3,
    minHeight: 75,
    overflow: 'hidden',
    padding: 12,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
  },
  sideAccent: {
    borderRadius: 999,
    height: 3,
    width: 28,
  },
  cardLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  cardValue: {
    fontFamily: Fonts.serif,
    fontSize: 28,
    lineHeight: 32,
  },
  cardHint: {
    fontSize: 11,
    lineHeight: 15,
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
  breakdownStack: { gap: 10 },
  breakdownRow: {
    alignItems: 'center',
    borderRadius: 24,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  breakdownBar: {
    alignSelf: 'stretch',
    borderRadius: 999,
    width: 4,
  },
  breakdownName: {
    fontSize: 18,
    fontWeight: '700',
  },
  breakdownAmount: {
    fontFamily: Fonts.serif,
    fontSize: 21,
    lineHeight: 25,
  },
  sortButton: {
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: 13,
  },
  sortButtonText: { fontWeight: '600' },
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
  separator: { height: 8 },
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
