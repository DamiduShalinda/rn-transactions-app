import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, SectionList, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CategoryIcon } from '@/components/ui/category-icon';
import { DrawerMenuButton } from '@/components/ui/drawer-menu-button';
import { FilterChip } from '@/components/ui/filter-chip';
import { budgetsQuery, categoriesQuery, expenseAllocationsQuery, expensesQuery, groupsQuery } from '@/db';
import { useActivityFilterStore } from '@/features/activity/store';
import { filterExpenses, groupByDate } from '@/features/expenses/selectors';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { useCurrencyFormatter } from '@/hooks/use-currency-formatter';

const quickFilters = [
  { key: 'all', label: 'All' },
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
] as const;

export default function ActivityScreen() {
  const { colors } = useBudgetTheme();
  const { formatMoney } = useCurrencyFormatter();
  const params = useLocalSearchParams<{ budgetId?: string }>();
  const { filters, setFilters, resetFilters } = useActivityFilterStore();
  const [sheetVisible, setSheetVisible] = useState(false);

  const { data: expenses = [] } = useLiveQuery(expensesQuery());
  const { data: allocations = [] } = useLiveQuery(expenseAllocationsQuery());
  const { data: budgets = [] } = useLiveQuery(budgetsQuery());
  const { data: categories = [] } = useLiveQuery(categoriesQuery());
  const { data: groups = [] } = useLiveQuery(groupsQuery());

  useEffect(() => {
    if (params.budgetId && typeof params.budgetId === 'string') {
      setFilters({ budgetIds: [params.budgetId] });
    }
  }, [params.budgetId, setFilters]);

  const filtered = useMemo(
    () => filterExpenses(expenses, allocations, filters),
    [allocations, expenses, filters],
  );

  const sections = useMemo(() => groupByDate(filtered), [filtered]);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}> 
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        stickySectionHeadersEnabled
        ListHeaderComponent={
          <View style={styles.headerStack}>
            <View style={styles.titleRow}>
              <DrawerMenuButton />
              <View>
                <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Activity</ThemedText>
                <ThemedText style={[styles.subtitle, { color: colors.textSecondary }]}>Track where your money went</ThemedText>
              </View>
            </View>

            <TextInput
              value={filters.search ?? ''}
              onChangeText={(search) => setFilters({ search })}
              placeholder="Search merchant or note"
              placeholderTextColor={colors.textMuted}
              style={[styles.search, { color: colors.textPrimary, backgroundColor: colors.surface, borderColor: colors.border }]}
            />

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {quickFilters.map((filter) => (
                <FilterChip
                  key={filter.key}
                  label={filter.label}
                  selected={(filters.quick ?? 'all') === filter.key}
                  onPress={() => setFilters({ quick: filter.key })}
                />
              ))}
              <FilterChip
                label="Paid"
                selected={filters.paymentStatus === 'paid'}
                onPress={() => setFilters({ paymentStatus: filters.paymentStatus === 'paid' ? 'all' : 'paid' })}
              />
              <FilterChip
                label="Unpaid"
                selected={filters.paymentStatus === 'unpaid'}
                onPress={() => setFilters({ paymentStatus: filters.paymentStatus === 'unpaid' ? 'all' : 'unpaid' })}
              />
              <FilterChip
                label="Shared"
                selected={filters.type === 'shared'}
                onPress={() => setFilters({ type: filters.type === 'shared' ? 'all' : 'shared' })}
              />
              {budgets.slice(0, 4).map((budget) => (
                <FilterChip
                  key={budget.id}
                  label={budget.name}
                  selected={filters.budgetIds?.includes(budget.id) ?? false}
                  onPress={() => {
                    const selected = filters.budgetIds ?? [];
                    const next = selected.includes(budget.id)
                      ? selected.filter((id) => id !== budget.id)
                      : [...selected, budget.id];
                    setFilters({ budgetIds: next });
                  }}
                />
              ))}
            </ScrollView>

            <Button label="Advanced Filters" variant="secondary" onPress={() => setSheetVisible(true)} />
          </View>
        }
        renderSectionHeader={({ section }) => (
          <View style={[styles.sectionHeader, { backgroundColor: colors.background }]}> 
            <ThemedText style={[styles.sectionTitle, { color: colors.textSecondary }]}>{section.title}</ThemedText>
          </View>
        )}
        renderItem={({ item }) => {
          const budgetId = allocations.find((allocation) => allocation.expenseId === item.id)?.budgetId;
          const budgetName = budgets.find((budget) => budget.id === budgetId)?.name;

          return (
            <Card style={styles.itemCard}>
              <View style={styles.rowTop}>
                <View style={styles.rowLeft}>
                  <CategoryIcon icon={item.categoryIcon ?? 'circle-help'} color={item.categoryColor ?? '#7D858F'} />
                  <View>
                    <ThemedText style={[styles.itemTitle, { color: colors.textPrimary }]}>{item.title}</ThemedText>
                    <ThemedText style={[styles.itemMeta, { color: colors.textSecondary }]}> 
                      {item.categoryName} • {item.paymentStatus === 'paid' ? 'Paid' : 'Not paid'}{budgetName ? ` • ${budgetName}` : ''}
                    </ThemedText>
                  </View>
                </View>
                <ThemedText style={[styles.itemAmount, { color: colors.textPrimary }]}>{formatMoney(item.amountCents)}</ThemedText>
              </View>
            </Card>
          );
        }}
        ListEmptyComponent={<ThemedText style={{ color: colors.textSecondary }}>No transactions match your filters.</ThemedText>}
      />

      <BottomSheet isVisible={sheetVisible} onClose={() => setSheetVisible(false)} snapPoints={['72%']}>
        <View style={styles.sheet}> 
          <ThemedText style={[styles.sheetTitle, { color: colors.textPrimary }]}>Advanced Filters</ThemedText>

          <Card>
            <ThemedText style={[styles.groupTitle, { color: colors.textPrimary }]}>Date</ThemedText>
            <View style={styles.chips}>
              <FilterChip label="All Dates" selected={!filters.dateFrom && !filters.dateTo} onPress={() => setFilters({ dateFrom: undefined, dateTo: undefined })} />
              <FilterChip
                label="Last 30 days"
                selected={typeof filters.dateFrom === 'number'}
                onPress={() => setFilters({ dateFrom: Date.now() - (30 * 24 * 3600 * 1000), dateTo: Date.now() })}
              />
            </View>
          </Card>

          <Card>
            <ThemedText style={[styles.groupTitle, { color: colors.textPrimary }]}>Budget</ThemedText>
            <View style={styles.chips}>
              {budgets.map((budget) => (
                <FilterChip
                  key={budget.id}
                  label={budget.name}
                  selected={filters.budgetIds?.includes(budget.id) ?? false}
                  onPress={() => {
                    const current = filters.budgetIds ?? [];
                    const next = current.includes(budget.id)
                      ? current.filter((id) => id !== budget.id)
                      : [...current, budget.id];
                    setFilters({ budgetIds: next });
                  }}
                />
              ))}
            </View>
          </Card>

          <Card>
            <ThemedText style={[styles.groupTitle, { color: colors.textPrimary }]}>Payment Status</ThemedText>
            <View style={styles.chips}>
              <FilterChip label="Paid" selected={filters.paymentStatus === 'paid'} onPress={() => setFilters({ paymentStatus: 'paid' })} />
              <FilterChip label="Not Paid" selected={filters.paymentStatus === 'unpaid'} onPress={() => setFilters({ paymentStatus: 'unpaid' })} />
            </View>
          </Card>

          <Card>
            <ThemedText style={[styles.groupTitle, { color: colors.textPrimary }]}>Type</ThemedText>
            <View style={styles.chips}>
              <FilterChip label="Personal" selected={filters.type === 'personal'} onPress={() => setFilters({ type: 'personal' })} />
              <FilterChip label="Shared" selected={filters.type === 'shared'} onPress={() => setFilters({ type: 'shared' })} />
            </View>
          </Card>

          <Card>
            <ThemedText style={[styles.groupTitle, { color: colors.textPrimary }]}>Category</ThemedText>
            <View style={styles.chips}>
              {categories.map((category) => (
                <FilterChip
                  key={category.id}
                  label={category.name}
                  selected={filters.categoryIds?.includes(category.id) ?? false}
                  onPress={() => {
                    const current = filters.categoryIds ?? [];
                    const next = current.includes(category.id)
                      ? current.filter((id) => id !== category.id)
                      : [...current, category.id];
                    setFilters({ categoryIds: next });
                  }}
                />
              ))}
            </View>
          </Card>

          <Card>
            <ThemedText style={[styles.groupTitle, { color: colors.textPrimary }]}>Group</ThemedText>
            <View style={styles.chips}>
              {groups.map((group) => (
                <FilterChip
                  key={group.id}
                  label={group.name}
                  selected={filters.groupIds?.includes(group.id) ?? false}
                  onPress={() => {
                    const current = filters.groupIds ?? [];
                    const next = current.includes(group.id)
                      ? current.filter((id) => id !== group.id)
                      : [...current, group.id];
                    setFilters({ groupIds: next });
                  }}
                />
              ))}
            </View>
          </Card>

          <View style={styles.actions}>
            <Button label="Reset" variant="secondary" onPress={resetFilters} style={styles.actionButton} />
            <Button label="Apply" onPress={() => setSheetVisible(false)} style={styles.actionButton} />
          </View>
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  content: {
    gap: 10,
    padding: 16,
    paddingBottom: 220,
  },
  headerStack: {
    gap: 10,
    marginBottom: 4,
  },
  titleRow: {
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
  search: {
    borderRadius: 14,
    borderWidth: 1,
    fontSize: 16,
    minHeight: 50,
    paddingHorizontal: 14,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sectionHeader: {
    paddingBottom: 6,
    paddingTop: 10,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  itemCard: {
    marginBottom: 8,
  },
  rowTop: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  rowLeft: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    maxWidth: '72%',
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  itemMeta: {
    fontSize: 13,
    fontWeight: '500',
  },
  itemAmount: {
    fontSize: 16,
    fontWeight: '700',
  },
  sheet: {
    gap: 12,
    paddingBottom: 20,
    paddingTop: 2,
  },
  sheetTitle: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  groupTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  actionButton: {
    flex: 1,
  },
});
