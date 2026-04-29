import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, SectionList, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { CategoryIcon } from '@/components/ui/category-icon';
import { DrawerMenuButton } from '@/components/ui/drawer-menu-button';
import { FilterChip } from '@/components/ui/filter-chip';
import { budgetsQuery, categoriesQuery, expenseAllocationsQuery, expensesQuery, spacesQuery } from '@/db';
import { useActivityFilterStore } from '@/features/activity/store';
import { filterExpenses, groupByDate } from '@/features/expenses/selectors';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { useCurrencyFormatter } from '@/hooks/use-currency-formatter';
import type { ExpenseFilterInput } from '@/db';

const quickFilters = [
  { key: 'all', label: 'All' },
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
] as const;

type MoreSection = 'budget' | 'payment' | 'type' | 'space' | null;

function cloneFilters(filters: ExpenseFilterInput): ExpenseFilterInput {
  return {
    ...filters,
    budgetIds: [...(filters.budgetIds ?? [])],
    categoryIds: [...(filters.categoryIds ?? [])],
    spaceIds: [...(filters.spaceIds ?? [])],
  };
}

function isSameDayRange(from?: number, to?: number) {
  if (typeof from !== 'number' || typeof to !== 'number') {
    return false;
  }
  const fromDate = new Date(from);
  const toDate = new Date(to);
  return (
    fromDate.getFullYear() === toDate.getFullYear() &&
    fromDate.getMonth() === toDate.getMonth() &&
    fromDate.getDate() === toDate.getDate()
  );
}

export default function ActivityScreen() {
  const { colors } = useBudgetTheme();
  const { formatMoney } = useCurrencyFormatter();
  const params = useLocalSearchParams<{ budgetId?: string }>();
  const { filters, setFilters, resetFilters } = useActivityFilterStore();

  const [sheetVisible, setSheetVisible] = useState(false);
  const [draftFilters, setDraftFilters] = useState<ExpenseFilterInput>(cloneFilters(filters));
  const [activeMoreSection, setActiveMoreSection] = useState<MoreSection>(null);
  const [isIosDatePickerVisible, setIosDatePickerVisible] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);

  const { data: expenses = [] } = useLiveQuery(expensesQuery());
  const { data: allocations = [] } = useLiveQuery(expenseAllocationsQuery());
  const { data: budgets = [] } = useLiveQuery(budgetsQuery());
  const { data: categories = [] } = useLiveQuery(categoriesQuery());
  const { data: spaces = [] } = useLiveQuery(spacesQuery());

  useEffect(() => {
    if (params.budgetId && typeof params.budgetId === 'string') {
      setFilters({ budgetIds: [params.budgetId] });
    }
  }, [params.budgetId, setFilters]);

  function openFilterSheet() {
    setDraftFilters(cloneFilters(filters));
    setActiveMoreSection(null);
    setIosDatePickerVisible(false);

    if (isSameDayRange(filters.dateFrom, filters.dateTo) && typeof filters.dateFrom === 'number') {
      setSelectedDate(new Date(filters.dateFrom));
    } else {
      setSelectedDate(null);
    }

    setSheetVisible(true);
  }

  function updateDraft(next: Partial<ExpenseFilterInput>) {
    setDraftFilters((prev) => ({
      ...prev,
      ...next,
    }));
  }

  function applyDateFilter(date: Date) {
    const start = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    const end = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999).getTime();
    setSelectedDate(date);
    updateDraft({
      quick: 'all',
      dateFrom: start,
      dateTo: end,
    });
  }

  function onDateChange(event: DateTimePickerEvent, date?: Date) {
    if (Platform.OS === 'ios') {
      if (event.type === 'dismissed') {
        setIosDatePickerVisible(false);
        return;
      }
      if (date) {
        applyDateFilter(date);
      }
      return;
    }

    if (event.type === 'set' && date) {
      applyDateFilter(date);
    }
  }

  function openDatePicker() {
    const initial = selectedDate ?? new Date();
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: initial,
        mode: 'date',
        maximumDate: new Date(),
        onChange: onDateChange,
      });
      return;
    }

    setIosDatePickerVisible((prev) => !prev);
  }

  function applyQuickFilter(nextQuick: (typeof quickFilters)[number]['key']) {
    if (nextQuick === 'all') {
      setFilters({ quick: 'all', dateFrom: undefined, dateTo: undefined });
      return;
    }

    setFilters({ quick: nextQuick, dateFrom: undefined, dateTo: undefined });
  }

  function toggleIdFilter(current: string[] | undefined, id: string) {
    const set = new Set(current ?? []);
    if (set.has(id)) {
      set.delete(id);
    } else {
      set.add(id);
    }
    return Array.from(set);
  }

  function applySheetFilters() {
    setFilters(cloneFilters(draftFilters));
    setSheetVisible(false);
  }

  function resetSheetFilters() {
    resetFilters();
    setDraftFilters(cloneFilters({
      quick: 'all',
      paymentStatus: 'all',
      type: 'all',
      budgetIds: [],
      categoryIds: [],
      spaceIds: [],
    }));
    setSelectedDate(null);
    setIosDatePickerVisible(false);
  }

  const hasAdvancedFilters = Boolean(
    (filters.budgetIds?.length ?? 0) > 0 ||
      (filters.categoryIds?.length ?? 0) > 0 ||
      (filters.spaceIds?.length ?? 0) > 0 ||
      (filters.paymentStatus && filters.paymentStatus !== 'all') ||
      (filters.type && filters.type !== 'all') ||
      typeof filters.dateFrom === 'number' ||
      typeof filters.dateTo === 'number',
  );

  const activeFilterChips = useMemo(() => {
    const chips: { key: string; label: string; clear: () => void }[] = [];

    if (filters.quick && filters.quick !== 'all') {
      chips.push({
        key: `quick-${filters.quick}`,
        label: quickFilters.find((q) => q.key === filters.quick)?.label ?? 'Date',
        clear: () => setFilters({ quick: 'all' }),
      });
    }

    if (!filters.quick || filters.quick === 'all') {
      if (typeof filters.dateFrom === 'number' && typeof filters.dateTo === 'number') {
        const label = isSameDayRange(filters.dateFrom, filters.dateTo)
          ? new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(filters.dateFrom))
          : 'Custom Date';
        chips.push({
          key: 'date-custom',
          label,
          clear: () => setFilters({ dateFrom: undefined, dateTo: undefined }),
        });
      }
    }

    if (filters.paymentStatus && filters.paymentStatus !== 'all') {
      chips.push({
        key: `pay-${filters.paymentStatus}`,
        label: filters.paymentStatus === 'paid' ? 'Paid' : 'Not Paid',
        clear: () => setFilters({ paymentStatus: 'all' }),
      });
    }

    if (filters.type && filters.type !== 'all') {
      chips.push({
        key: `type-${filters.type}`,
        label: filters.type === 'shared' ? 'Shared' : 'Personal',
        clear: () => setFilters({ type: 'all' }),
      });
    }

    (filters.categoryIds ?? []).forEach((categoryId) => {
      const category = categories.find((item) => item.id === categoryId);
      if (!category) {
        return;
      }
      chips.push({
        key: `cat-${categoryId}`,
        label: category.name,
        clear: () => setFilters({ categoryIds: (filters.categoryIds ?? []).filter((id) => id !== categoryId) }),
      });
    });

    (filters.budgetIds ?? []).forEach((budgetId) => {
      const budget = budgets.find((item) => item.id === budgetId);
      if (!budget) {
        return;
      }
      chips.push({
        key: `budget-${budgetId}`,
        label: budget.name,
        clear: () => setFilters({ budgetIds: (filters.budgetIds ?? []).filter((id) => id !== budgetId) }),
      });
    });

    (filters.spaceIds ?? []).forEach((spaceId) => {
      const space = spaces.find((item) => item.id === spaceId);
      if (!space) {
        return;
      }
      chips.push({
        key: `space-${spaceId}`,
        label: space.name,
        clear: () => setFilters({ spaceIds: (filters.spaceIds ?? []).filter((id) => id !== spaceId) }),
      });
    });

    return chips;
  }, [budgets, categories, filters, setFilters, spaces]);

  const filtered = useMemo(() => filterExpenses(expenses, allocations, filters), [allocations, expenses, filters]);
  const sections = useMemo(() => groupByDate(filtered), [filtered]);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: '#FFFFFF' }]}>
      <View style={styles.topBar}>
        <View style={styles.titleRow}>
          <DrawerMenuButton />
          <View>
            <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Activity</ThemedText>
            <ThemedText style={[styles.subtitle, { color: colors.textSecondary }]}>Track where your money went</ThemedText>
          </View>
        </View>
      </View>

      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        stickySectionHeadersEnabled
        ListHeaderComponent={
          <View style={styles.headerStack}>
            <View style={styles.searchRow}>
              <TextInput
                value={filters.search ?? ''}
                onChangeText={(search) => setFilters({ search })}
                placeholder="Search merchant or note"
                placeholderTextColor={colors.textMuted}
                style={[styles.search, { color: colors.textPrimary, backgroundColor: colors.surface, borderColor: colors.border }]}
              />
              <Pressable
                onPress={openFilterSheet}
                style={[
                  styles.filterButton,
                  {
                    backgroundColor: hasAdvancedFilters ? colors.mint : colors.surfaceRaised,
                    borderColor: hasAdvancedFilters ? colors.mint : colors.border,
                  },
                ]}>
                <MaterialIcons name="tune" size={20} color={colors.textPrimary} />
              </Pressable>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickRow}>
              {quickFilters.map((filter) => (
                <FilterChip
                  key={filter.key}
                  label={filter.label}
                  selected={(filters.quick ?? 'all') === filter.key}
                  onPress={() => applyQuickFilter(filter.key)}
                />
              ))}
            </ScrollView>

            {activeFilterChips.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.activeRow}>
                {activeFilterChips.map((chip) => (
                  <FilterChip key={chip.key} label={`${chip.label} ✕`} selected onPress={chip.clear} />
                ))}
              </ScrollView>
            ) : null}
          </View>
        }
        renderSectionHeader={({ section }) => (
          <View style={[styles.sectionHeader, { backgroundColor: '#FFFFFF' }]}>
            <ThemedText style={[styles.sectionTitle, { color: colors.textSecondary }]}>{section.title}</ThemedText>
          </View>
        )}
        renderItem={({ item }) => {
          const budgetId = allocations.find((allocation) => allocation.expenseId === item.id)?.budgetId;
          const budgetName = budgets.find((budget) => budget.id === budgetId)?.name;
          const spentDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(item.spentAt));
          const subtitleParts = [
            item.categoryName ?? 'Other',
            spentDate,
            item.paymentStatus === 'paid' ? 'Paid' : 'Not paid',
            budgetName,
          ].filter(Boolean);

          return (
            <View style={styles.itemRow}>
              <View style={styles.rowTop}>
                <View style={styles.rowLeft}>
                  <CategoryIcon icon={item.categoryIcon ?? '🧩'} color={item.categoryColor ?? '#7D858F'} />
                  <View>
                    <ThemedText style={[styles.itemTitle, { color: colors.textPrimary }]}>{item.title}</ThemedText>
                    <ThemedText style={styles.itemMeta}>
                      {subtitleParts.join(' | ')}
                    </ThemedText>
                  </View>
                </View>
                <ThemedText style={[styles.itemAmount, { color: colors.textPrimary }]}>{formatMoney(item.amountCents)}</ThemedText>
              </View>
            </View>
          );
        }}
        ListEmptyComponent={<ThemedText style={{ color: colors.textSecondary }}>No transactions match your filters.</ThemedText>}
      />

      <BottomSheet isVisible={sheetVisible} onClose={() => setSheetVisible(false)} snapPoints={['72%']}>
        <View style={styles.sheet}>
          <ThemedText style={[styles.sheetTitle, { color: colors.textPrimary }]}>Filters</ThemedText>

          <View style={styles.sheetSection}>
            <ThemedText style={[styles.groupTitle, { color: colors.textPrimary }]}>Date</ThemedText>
            <View style={styles.chips}>
              <FilterChip
                label="Today"
                selected={draftFilters.quick === 'today'}
                onPress={() => updateDraft({ quick: 'today', dateFrom: undefined, dateTo: undefined })}
              />
              <FilterChip
                label="Week"
                selected={draftFilters.quick === 'week'}
                onPress={() => updateDraft({ quick: 'week', dateFrom: undefined, dateTo: undefined })}
              />
              <FilterChip
                label="Month"
                selected={draftFilters.quick === 'month'}
                onPress={() => updateDraft({ quick: 'month', dateFrom: undefined, dateTo: undefined })}
              />
              <FilterChip
                label="Custom"
                selected={Boolean(draftFilters.dateFrom || draftFilters.dateTo)}
                onPress={() => {
                  updateDraft({ quick: 'all' });
                  openDatePicker();
                }}
              />
            </View>
            {Platform.OS === 'ios' && isIosDatePickerVisible ? (
              <DateTimePicker
                value={selectedDate ?? new Date()}
                mode="date"
                display="inline"
                maximumDate={new Date()}
                onChange={onDateChange}
              />
            ) : null}
          </View>

          <View style={[styles.separator, { backgroundColor: colors.border }]} />

          <View style={styles.sheetSection}>
            <ThemedText style={[styles.groupTitle, { color: colors.textPrimary }]}>Category</ThemedText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickRow}>
              {categories.map((category) => (
                <FilterChip
                  key={category.id}
                  label={category.name}
                  selected={draftFilters.categoryIds?.includes(category.id) ?? false}
                  onPress={() => updateDraft({ categoryIds: toggleIdFilter(draftFilters.categoryIds, category.id) })}
                />
              ))}
            </ScrollView>
          </View>

          <View style={[styles.separator, { backgroundColor: colors.border }]} />

          <View style={styles.sheetSection}>
            <ThemedText style={[styles.groupTitle, { color: colors.textPrimary }]}>More filters</ThemedText>

            <Pressable style={styles.moreRow} onPress={() => setActiveMoreSection((prev) => (prev === 'budget' ? null : 'budget'))}>
              <ThemedText style={[styles.moreLabel, { color: colors.textPrimary }]}>Budget</ThemedText>
              <MaterialIcons name="chevron-right" size={18} color={colors.textMuted} />
            </Pressable>
            {activeMoreSection === 'budget' ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickRow}>
                {budgets.map((budget) => (
                  <FilterChip
                    key={budget.id}
                    label={budget.name}
                    selected={draftFilters.budgetIds?.includes(budget.id) ?? false}
                    onPress={() => updateDraft({ budgetIds: toggleIdFilter(draftFilters.budgetIds, budget.id) })}
                  />
                ))}
              </ScrollView>
            ) : null}

            <Pressable style={styles.moreRow} onPress={() => setActiveMoreSection((prev) => (prev === 'payment' ? null : 'payment'))}>
              <ThemedText style={[styles.moreLabel, { color: colors.textPrimary }]}>Payment</ThemedText>
              <MaterialIcons name="chevron-right" size={18} color={colors.textMuted} />
            </Pressable>
            {activeMoreSection === 'payment' ? (
              <View style={styles.chips}>
                <FilterChip
                  label="Paid"
                  selected={draftFilters.paymentStatus === 'paid'}
                  onPress={() => updateDraft({ paymentStatus: draftFilters.paymentStatus === 'paid' ? 'all' : 'paid' })}
                />
                <FilterChip
                  label="Not Paid"
                  selected={draftFilters.paymentStatus === 'unpaid'}
                  onPress={() => updateDraft({ paymentStatus: draftFilters.paymentStatus === 'unpaid' ? 'all' : 'unpaid' })}
                />
              </View>
            ) : null}

            <Pressable style={styles.moreRow} onPress={() => setActiveMoreSection((prev) => (prev === 'type' ? null : 'type'))}>
              <ThemedText style={[styles.moreLabel, { color: colors.textPrimary }]}>Type</ThemedText>
              <MaterialIcons name="chevron-right" size={18} color={colors.textMuted} />
            </Pressable>
            {activeMoreSection === 'type' ? (
              <View style={styles.chips}>
                <FilterChip
                  label="Personal"
                  selected={draftFilters.type === 'personal'}
                  onPress={() => updateDraft({ type: draftFilters.type === 'personal' ? 'all' : 'personal' })}
                />
                <FilterChip
                  label="Shared"
                  selected={draftFilters.type === 'shared'}
                  onPress={() => updateDraft({ type: draftFilters.type === 'shared' ? 'all' : 'shared' })}
                />
              </View>
            ) : null}

            <Pressable style={styles.moreRow} onPress={() => setActiveMoreSection((prev) => (prev === 'space' ? null : 'space'))}>
              <ThemedText style={[styles.moreLabel, { color: colors.textPrimary }]}>Space</ThemedText>
              <MaterialIcons name="chevron-right" size={18} color={colors.textMuted} />
            </Pressable>
            {activeMoreSection === 'space' ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickRow}>
                {spaces.map((space) => (
                  <FilterChip
                    key={space.id}
                    label={space.name}
                    selected={draftFilters.spaceIds?.includes(space.id) ?? false}
                    onPress={() => updateDraft({ spaceIds: toggleIdFilter(draftFilters.spaceIds, space.id) })}
                  />
                ))}
              </ScrollView>
            ) : null}
          </View>

          <View style={[styles.separator, { backgroundColor: colors.border }]} />

          <View style={styles.actions}>
            <Button label="Reset" variant="secondary" onPress={resetSheetFilters} style={styles.actionButton} />
            <Button label="Apply" onPress={applySheetFilters} style={styles.actionButton} />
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
  topBar: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  headerStack: {
    gap: 10,
    marginBottom: 6,
  },
  searchRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 8,
  },
  activeRow: {
    flexDirection: 'row',
    gap: 8,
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
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    fontSize: 16,
    minHeight: 50,
    paddingHorizontal: 14,
  },
  filterButton: {
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    height: 50,
    justifyContent: 'center',
    width: 50,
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
  itemRow: {
    borderBottomColor: '#E7ECE8',
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 2,
    paddingBottom: 10,
    paddingHorizontal: 2,
    paddingTop: 4,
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
    color: '#8A8A8A',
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
  sheetSection: {
    gap: 8,
  },
  groupTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
  },
  moreRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 42,
  },
  moreLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  actionButton: {
    flex: 1,
  },
});
