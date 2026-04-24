import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import DateTimePicker, { DateTimePickerAndroid, DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, SectionList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ExpenseRow } from '@/components/expense-row';
import { ThemedText } from '@/components/themed-text';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { allExpensesQuery, type ScopeFilter } from '@/db';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { useCurrencyFormatter } from '@/hooks/use-currency-formatter';
import { groupExpensesByDay, toDate } from '@/lib/budget';
import { withAlpha } from '@/lib/category-colors';

type DateFilterMode = 'all' | 'date';

function formatPickerLabel(date: Date) {
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function isSameCalendarDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export default function ActivityScreen() {
  const { colors, isDark } = useBudgetTheme();
  const isIOS = Platform.OS === 'ios';
  const sectionRadius = isIOS ? 14 : 22;
  const { currencyCode } = useCurrencyFormatter();
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');
  const { data: expenses = [] } = useLiveQuery(allExpensesQuery(scopeFilter));
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [isPickerVisible, setPickerVisible] = useState(false);
  const [dateFilterMode, setDateFilterMode] = useState<DateFilterMode>('all');

  const filteredExpenses = useMemo(
    () =>
      expenses
        .filter((expense) => {
          if (dateFilterMode === 'all') {
            return true;
          }

          return isSameCalendarDay(toDate(expense.spentAt), selectedDate);
        })
        .sort((a, b) => new Date(b.spentAt).getTime() - new Date(a.spentAt).getTime()),
    [dateFilterMode, expenses, selectedDate]
  );

  const sections = useMemo(() => groupExpensesByDay(filteredExpenses, 'Newest'), [filteredExpenses]);
  const totalAmount = useMemo(
    () => filteredExpenses.reduce((sum, expense) => sum + expense.amountCents, 0),
    [filteredExpenses]
  );

  function handleDateChange(event: DateTimePickerEvent, value?: Date) {
    if (Platform.OS === 'android') {
      setPickerVisible(false);
    }

    if (event.type === 'dismissed' || !value) {
      return;
    }

    setSelectedDate(value);
    setDateFilterMode('date');
  }

  function openDatePicker() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: selectedDate,
        mode: 'date',
        maximumDate: new Date(),
        onChange: handleDateChange,
      });
      return;
    }

    setPickerVisible(true);
  }

  function clearDateFilter() {
    setDateFilterMode('all');
    setPickerVisible(false);
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View pointerEvents="none" style={styles.gradientLayer}>
        <View
          style={[
            styles.gradientFill,
            {
              experimental_backgroundImage: [
                {
                  type: 'linear-gradient',
                  direction: 'to bottom',
                  colorStops: [
                    { color: withAlpha(colors.accentStrong, isDark ? 0.16 : 0.2), positions: ['0%'] },
                    { color: colors.background, positions: ['65%'] },
                  ],
                },
              ],
            } as never,
          ]}
        />
      </View>

      <View style={styles.screen}>
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.listContent}
          stickySectionHeadersEnabled
          showsVerticalScrollIndicator={false}
          ItemSeparatorComponent={() => <View style={[styles.itemDivider, { backgroundColor: withAlpha(colors.textMuted, 0.18) }]} />}
          SectionSeparatorComponent={() => <View style={styles.sectionSeparator} />}
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionBlock}>
              <View style={styles.sectionHeader}>
                <View style={[styles.sectionDot, { backgroundColor: colors.accentStrong }]} />
                <ThemedText style={[styles.sectionLabel, { color: colors.textPrimary }]}>{section.title}</ThemedText>
              </View>
            </View>
          )}
          renderItem={({ item, index, section }) => (
            <View
              style={[
                styles.sectionCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderTopWidth: index === 0 ? 1 : 0,
                  borderBottomWidth: index === section.data.length - 1 ? 1 : 0,
                  borderLeftWidth: 1,
                  borderRightWidth: 1,
                  borderTopLeftRadius: index === 0 ? sectionRadius : 0,
                  borderTopRightRadius: index === 0 ? sectionRadius : 0,
                  borderBottomLeftRadius: index === section.data.length - 1 ? sectionRadius : 0,
                  borderBottomRightRadius: index === section.data.length - 1 ? sectionRadius : 0,
                },
              ]}>
              <ExpenseRow
                expense={item}
                index={index}
                onPress={() => router.push(`/transactions/${item.id}`)}
                isFirst={index === 0}
                isLast={index === section.data.length - 1}
              />
            </View>
          )}
          ListHeaderComponent={
            <View style={styles.headerBlock}>
              <View style={styles.heroWrap}>
                <View style={styles.dateFilterRow}>
                  <View style={styles.scopeFilterRow}>
                    {(['all', 'mine', 'hers', 'shared'] as const).map((scope) => {
                      const isSelected = scopeFilter === scope;

                      return (
                        <Pressable
                          key={scope}
                          onPress={() => setScopeFilter(scope)}
                          style={[
                            styles.scopeChip,
                            {
                              backgroundColor: isSelected ? withAlpha(colors.accentStrong, 0.14) : colors.surface,
                              borderColor: isSelected ? withAlpha(colors.accentStrong, 0.28) : withAlpha(colors.textMuted, 0.12),
                            },
                          ]}>
                          <ThemedText style={[styles.scopeChipText, { color: isSelected ? colors.textPrimary : colors.textSecondary }]}>
                            {scope === 'all' ? 'All' : scope === 'mine' ? 'Mine' : scope === 'hers' ? 'Hers' : 'Shared'}
                          </ThemedText>
                        </Pressable>
                      );
                    })}
                  </View>
                  {Platform.OS === 'ios' ? (
                    <View style={[styles.iosDateFilterWrap, dateFilterMode !== 'date' && styles.iosDateFilterWrapCentered]}>
                      <IconSymbol name="calendar.circle.fill" size={16} color={colors.accentStrong} />
                      <View style={styles.iosCompactPickerHost}>
                        <DateTimePicker
                          value={selectedDate}
                          mode="date"
                          display="compact"
                          onChange={handleDateChange}
                          maximumDate={new Date()}
                          themeVariant={isDark ? 'dark' : 'light'}
                          style={styles.iosCompactPicker}
                        />
                      </View>
                    </View>
                  ) : (
                    <View style={[styles.dateFilterButton, dateFilterMode !== 'date' && styles.dateFilterButtonCentered]}>
                      <MaterialIcons name="calendar-month" size={17} color={colors.accentStrong} />
                      <ThemedText style={[styles.dateFilterText, { color: colors.textPrimary }]}>
                        {dateFilterMode === 'date' ? formatPickerLabel(selectedDate) : 'Select your date'}
                      </ThemedText>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Open date filter"
                        onPress={openDatePicker}
                        style={StyleSheet.absoluteFill}
                      />
                    </View>
                  )}

                  {dateFilterMode === 'date' ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Clear selected date"
                      hitSlop={8}
                      onPress={clearDateFilter}
                      style={styles.clearDateButton}>
                      {isIOS
                        ? <IconSymbol name="xmark.circle.fill" size={16} color={colors.textSecondary} />
                        : <MaterialIcons name="close" size={16} color={colors.textSecondary} />}
                    </Pressable>
                  ) : null}
                </View>

                {Platform.OS !== 'ios' && isPickerVisible ? (
                  <View
                    style={[
                      styles.pickerWrap,
                      {
                        backgroundColor: withAlpha(colors.surfaceRaised, isDark ? 0.92 : 0.82),
                        borderColor: withAlpha(colors.textMuted, isDark ? 0.2 : 0.08),
                      },
                    ]}>
                    <DateTimePicker
                      value={selectedDate}
                      mode="date"
                      display="default"
                      onChange={handleDateChange}
                      maximumDate={new Date()}
                    />
                  </View>
                ) : null}

                <View style={styles.totalWrap}>
                  <ThemedText style={[styles.totalValue, { color: colors.textPrimary }]}>
                    {(totalAmount / 100).toLocaleString('en-US', {
                      minimumFractionDigits: 0,
                      maximumFractionDigits: 0,
                    })}
                  </ThemedText>
                  <ThemedText style={[styles.currencyLabel, { color: colors.textSecondary }]}>
                    {currencyCode}
                  </ThemedText>
                  <ThemedText style={[styles.totalMeta, { color: colors.textSecondary }]}>
                    {dateFilterMode === 'date' ? 'Filtered by selected date' : 'All transactions'}
                  </ThemedText>
                  <ThemedText style={[styles.totalMeta, { color: colors.textSecondary }]}>
                    {filteredExpenses.length} {filteredExpenses.length === 1 ? 'transaction' : 'transactions'}
                  </ThemedText>
                </View>
              </View>

              <View style={styles.listHeading}>
                <ThemedText style={[styles.headingTitle, { color: colors.textSecondary }]}>All transactions</ThemedText>
              </View>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              {isIOS
                ? <IconSymbol name="tray.fill" size={20} color={colors.textMuted} />
                : <MaterialIcons name="event-busy" size={22} color={colors.textMuted} />}
              <ThemedText style={[styles.emptyTitle, { color: colors.textPrimary }]}>No transactions</ThemedText>
              <ThemedText style={[styles.emptyMeta, { color: colors.textSecondary }]}>
                {dateFilterMode === 'date'
                  ? `Nothing recorded for ${formatPickerLabel(selectedDate)}.`
                  : 'No transactions available yet.'}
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
  screen: {
    flex: 1,
    overflow: 'hidden',
    paddingHorizontal: Platform.OS === 'ios' ? 16 : 20,
    paddingTop: Platform.OS === 'ios' ? 8 : 12,
    backgroundColor: 'transparent',
  },
  gradientLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  gradientFill: {
    ...StyleSheet.absoluteFillObject,
  },
  listContent: { paddingBottom: 110 },
  headerBlock: { marginBottom: 2 },
  heroWrap: {
    justifyContent: 'center',
    paddingBottom: 8,
  },
  pickerWrap: {
    alignItems: 'center',
    borderRadius: Platform.OS === 'ios' ? 14 : 20,
    borderWidth: 1,
    marginTop: 8,
    overflow: 'hidden',
    paddingVertical: 2,
  },
  totalWrap: {
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 8,
  },
  totalDateLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 10,
  },
  totalValue: {
    fontSize: Platform.OS === 'ios' ? 46 : 50,
    fontWeight: '700',
    letterSpacing: Platform.OS === 'ios' ? -0.8 : -1.2,
    textAlign: 'center',
  },
  currencyLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 0,
    textTransform: 'uppercase',
  },
  totalMeta: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 4,
    textAlign: 'center',
  },
  dateFilterRow: {
    gap: 10,
    minHeight: 34,
  },
  scopeFilterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  scopeChip: {
    borderRadius: Platform.OS === 'ios' ? 10 : 999,
    borderWidth: 1,
    paddingHorizontal: Platform.OS === 'ios' ? 11 : 12,
    paddingVertical: Platform.OS === 'ios' ? 7 : 8,
  },
  scopeChipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  dateFilterButton: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
    flex: 1,
    minHeight: 34,
    justifyContent: 'center',
    position: 'relative',
  },
  dateFilterButtonCentered: {
    paddingRight: 24,
  },
  iosDateFilterWrap: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    minHeight: 34,
  },
  iosDateFilterWrapCentered: {
    paddingRight: 24,
  },
  iosCompactPickerHost: {
    minHeight: 34,
    justifyContent: 'center',
  },
  dateFilterText: {
    fontSize: 14,
    fontWeight: '700',
  },
  clearDateButton: {
    alignItems: 'center',
    borderRadius: 999,
    height: 24,
    justifyContent: 'center',
    width: 24,
  },
  iosCompactPicker: {
    marginLeft: -6,
  },
  listHeading: {
    gap: 2,
    paddingTop: 4,
  },
  headingTitle: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.2,
    textTransform: 'uppercase',
  },
  sectionHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
    marginBottom: 6,
    marginTop: 10,
    paddingBottom: 2,
    paddingTop: 8,
  },
  sectionBlock: {
    marginTop: 6,
  },
  sectionCard: {
    overflow: 'hidden',
  },
  itemDivider: {
    height: 1,
    marginLeft: 14,
    marginRight: 14,
  },
  sectionSeparator: {
    height: 12,
  },
  sectionDot: {
    borderRadius: 999,
    height: 8,
    width: 8,
  },
  sectionLabel: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  emptyState: {
    alignItems: 'center',
    gap: 8,
    minHeight: 140,
    justifyContent: 'center',
    padding: 18,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  emptyMeta: {
    fontSize: 14,
    textAlign: 'center',
  },
});
