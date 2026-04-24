import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { z } from 'zod';

import { ThemedText } from '@/components/themed-text';
import { AmountInput } from '@/components/ui/amount-input';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { BottomSheetInput } from '@/components/ui/bottom-sheet-text-input';
import { Button } from '@/components/ui/button';
import { CategoryIcon } from '@/components/ui/category-icon';
import { FilterChip } from '@/components/ui/filter-chip';
import {
  budgetsQuery,
  categoriesQuery,
  createExpense,
  CURRENT_USER_MEMBER_ID,
  DEFAULT_BUDGET_ID,
  HOME_SPACE_ID,
  PERSONAL_SPACE_ID,
  spaceMembersQuery,
  spacesQuery,
} from '@/db';
import { useAddExpenseStore } from '@/features/expenses/store';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { useCurrencyFormatter } from '@/hooks/use-currency-formatter';
import { parseCurrencyInput } from '@/lib/budget';

const addExpenseSchema = z.object({
  amount: z.string().min(1),
  note: z.string().optional(),
  categoryId: z.string().min(1),
  budgetId: z.string().optional(),
  paymentStatus: z.enum(['paid', 'unpaid']),
  expenseType: z.enum(['personal', 'shared']),
  splitStrategy: z.enum(['equal', 'exact', 'percentage', 'shares']),
  spaceId: z.string().optional(),
});

type AddExpenseFormValues = z.infer<typeof addExpenseSchema>;

export function AddExpenseSheet() {
  const [showMoreOptions, setShowMoreOptions] = useState(false);
  const [showNoteField, setShowNoteField] = useState(false);
  const [showBudgetOptions, setShowBudgetOptions] = useState(false);
  const [showIosDatePicker, setShowIosDatePicker] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());

  const { colors } = useBudgetTheme();
  const { currencyCode } = useCurrencyFormatter();
  const { isOpen, close, lastCategoryId, currentBudgetId, rememberDefaults } = useAddExpenseStore();

  const { data: categories = [] } = useLiveQuery(categoriesQuery());
  const { data: budgets = [] } = useLiveQuery(budgetsQuery());
  const { data: spaces = [] } = useLiveQuery(spacesQuery());

  const form = useForm<AddExpenseFormValues>({
    resolver: zodResolver(addExpenseSchema),
    defaultValues: {
      amount: '',
      note: '',
      categoryId: '',
      budgetId: '',
      paymentStatus: 'paid',
      expenseType: 'personal',
      splitStrategy: 'equal',
      spaceId: spaces.find((space) => space.type !== 'personal')?.id,
    },
  });

  const expenseType = form.watch('expenseType');
  const splitStrategy = form.watch('splitStrategy');
  const budgetId = form.watch('budgetId');
  const spaceId = form.watch('spaceId') ?? HOME_SPACE_ID;

  const { data: selectedSpaceMembers = [] } = useLiveQuery(spaceMembersQuery(spaceId));

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const fallbackCategoryId = categories[0]?.id ?? '';
    form.reset({
      amount: '',
      note: '',
      categoryId: lastCategoryId ?? fallbackCategoryId,
      budgetId: currentBudgetId ?? DEFAULT_BUDGET_ID,
      paymentStatus: 'paid',
      expenseType: 'personal',
      splitStrategy: 'equal',
      spaceId: spaces.find((space) => space.type !== 'personal')?.id,
    });
    setSelectedDate(new Date());
    setShowNoteField(false);
    setShowBudgetOptions(false);
    setShowIosDatePicker(false);
    setShowMoreOptions(false);
  }, [categories, currentBudgetId, form, isOpen, lastCategoryId, spaces]);

  const selectedBudgetName = useMemo(
    () => budgets.find((budget) => budget.id === budgetId)?.name ?? 'No Budget',
    [budgetId, budgets],
  );

  const selectedDateLabel = useMemo(
    () => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(selectedDate),
    [selectedDate],
  );

  function applyDate(date: Date) {
    setSelectedDate(date);
  }

  function openDatePicker() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: selectedDate,
        mode: 'date',
        maximumDate: new Date(),
        onChange: (event, date) => {
          if (event.type === 'set' && date) {
            applyDate(date);
          }
        },
      });
      return;
    }

    setShowIosDatePicker((prev) => !prev);
  }

  function onIosDateChange(event: DateTimePickerEvent, date?: Date) {
    if (event.type === 'dismissed') {
      setShowIosDatePicker(false);
      return;
    }

    if (date) {
      applyDate(date);
    }
  }

  async function onSubmit(values: AddExpenseFormValues) {
    const amountCents = parseCurrencyInput(values.amount);
    if (!amountCents) {
      form.setError('amount', { message: 'Enter amount' });
      return;
    }

    const selectedCategory = categories.find((item) => item.id === values.categoryId);
    const note = values.note?.trim() ?? '';
    const title = note || selectedCategory?.name || 'Expense';

    const targetSpaceId = values.expenseType === 'shared'
      ? (values.spaceId ?? spaces.find((space) => space.type !== 'personal')?.id ?? HOME_SPACE_ID)
      : PERSONAL_SPACE_ID;

    const shares = values.expenseType === 'shared'
      ? buildShares({
          members: selectedSpaceMembers,
          amountCents,
          strategy: values.splitStrategy,
        })
      : undefined;

    await createExpense({
      title,
      amountCents,
      categoryId: values.categoryId,
      spaceId: targetSpaceId,
      spentAt: selectedDate.getTime(),
      paymentStatus: values.paymentStatus,
      expenseType: values.expenseType,
      paidByMemberId: values.expenseType === 'shared' ? CURRENT_USER_MEMBER_ID : undefined,
      allocationBudgetIds: values.budgetId ? [values.budgetId] : [],
      splitStrategy: values.splitStrategy,
      shares,
      notes: note || undefined,
    });

    rememberDefaults({
      categoryId: values.categoryId,
      budgetId: values.budgetId || null,
    });

    close();
  }

  const topCategories = useMemo(() => categories.slice(0, 8), [categories]);

  return (
    <BottomSheet isVisible={isOpen} onClose={close} snapPoints={['92%']}>
      <View style={styles.container}>
        <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Add Expense</ThemedText>

        <Controller
          control={form.control}
          name="amount"
          render={({ field: { onChange, value } }) => (
            <AmountInput value={value} onChangeText={onChange} currencyCode={currencyCode} autoFocus={isOpen} />
          )}
        />

        <View style={styles.section}>
          <ThemedText style={[styles.sectionLabel, { color: colors.textSecondary }]}>Category</ThemedText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
            <Controller
              control={form.control}
              name="categoryId"
              render={({ field: { onChange, value } }) => (
                <>
                  {topCategories.map((category) => {
                    const isSelected = category.id === value;
                    return (
                      <Pressable
                        key={category.id}
                        onPress={() => onChange(category.id)}
                        style={[
                          styles.categoryPill,
                          {
                            backgroundColor: isSelected ? colors.mint : colors.surfaceRaised,
                          },
                        ]}>
                        <CategoryIcon icon={category.icon} color={category.color} />
                        <ThemedText style={[styles.categoryLabel, { color: colors.textPrimary }]}>{category.name}</ThemedText>
                      </Pressable>
                    );
                  })}
                </>
              )}
            />
          </ScrollView>
        </View>

        {showNoteField ? (
          <Controller
            control={form.control}
            name="note"
            render={({ field: { onChange, value } }) => (
              <BottomSheetInput
                value={value}
                onChangeText={onChange}
                placeholder="Add note"
                placeholderTextColor={colors.textMuted}
                style={[styles.noteInput, { color: colors.textPrimary, backgroundColor: colors.surfaceRaised }]}
              />
            )}
          />
        ) : (
          <Pressable onPress={() => setShowNoteField(true)}>
            <ThemedText style={[styles.addNote, { color: colors.textSecondary }]}>+ Add note</ThemedText>
          </Pressable>
        )}

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <Pressable onPress={() => setShowMoreOptions((prev) => !prev)} style={styles.moreRow}>
          <ThemedText style={[styles.moreText, { color: colors.textPrimary }]}>More options</ThemedText>
          <MaterialIcons name={showMoreOptions ? 'expand-less' : 'chevron-right'} size={20} color={colors.textMuted} />
        </Pressable>

        {showMoreOptions ? (
          <View style={styles.moreContainer}>
            <View style={styles.section}>
              <ThemedText style={[styles.sectionLabel, { color: colors.textSecondary }]}>Paid status</ThemedText>
              <Controller
                control={form.control}
                name="paymentStatus"
                render={({ field: { onChange, value } }) => (
                  <View style={styles.rowChips}>
                    <FilterChip label="Paid" selected={value === 'paid'} onPress={() => onChange('paid')} />
                    <FilterChip label="Not Paid" selected={value === 'unpaid'} onPress={() => onChange('unpaid')} />
                  </View>
                )}
              />
            </View>

            <View style={styles.section}>
              <ThemedText style={[styles.sectionLabel, { color: colors.textSecondary }]}>Type</ThemedText>
              <Controller
                control={form.control}
                name="expenseType"
                render={({ field: { onChange, value } }) => (
                  <View style={styles.rowChips}>
                    <FilterChip label="Personal" selected={value === 'personal'} onPress={() => onChange('personal')} />
                    <FilterChip label="Shared" selected={value === 'shared'} onPress={() => onChange('shared')} />
                  </View>
                )}
              />
            </View>

            <View style={styles.section}>
              <ThemedText style={[styles.sectionLabel, { color: colors.textSecondary }]}>Budget</ThemedText>
              <Pressable onPress={() => setShowBudgetOptions((prev) => !prev)} style={styles.optionRow}>
                <ThemedText style={[styles.optionValue, { color: colors.textPrimary }]}>Budget: {selectedBudgetName}</ThemedText>
                <MaterialIcons name="chevron-right" size={18} color={colors.textMuted} />
              </Pressable>

              {showBudgetOptions ? (
                <Controller
                  control={form.control}
                  name="budgetId"
                  render={({ field: { onChange, value } }) => (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowChips}>
                      <FilterChip label="No Budget" selected={!value} onPress={() => onChange('')} />
                      {budgets.map((budget) => (
                        <FilterChip
                          key={budget.id}
                          label={budget.name}
                          selected={budget.id === value}
                          onPress={() => onChange(budget.id)}
                        />
                      ))}
                    </ScrollView>
                  )}
                />
              ) : null}
            </View>

            <View style={styles.section}>
              <ThemedText style={[styles.sectionLabel, { color: colors.textSecondary }]}>Date</ThemedText>
              <Pressable onPress={openDatePicker} style={styles.optionRow}>
                <ThemedText style={[styles.optionValue, { color: colors.textPrimary }]}>{selectedDateLabel}</ThemedText>
                <MaterialIcons name="chevron-right" size={18} color={colors.textMuted} />
              </Pressable>
              {Platform.OS === 'ios' && showIosDatePicker ? (
                <DateTimePicker
                  value={selectedDate}
                  mode="date"
                  display="inline"
                  maximumDate={new Date()}
                  onChange={onIosDateChange}
                />
              ) : null}
            </View>

            {expenseType === 'shared' ? (
              <View style={styles.section}>
                <ThemedText style={[styles.sectionLabel, { color: colors.textSecondary }]}>Shared with others</ThemedText>
                <Controller
                  control={form.control}
                  name="spaceId"
                  render={({ field: { onChange, value } }) => (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowChips}>
                      {spaces.filter((space) => space.type !== 'personal').map((space) => (
                        <FilterChip
                          key={space.id}
                          label={space.name}
                          selected={space.id === value}
                          onPress={() => onChange(space.id)}
                        />
                      ))}
                    </ScrollView>
                  )}
                />
                <Controller
                  control={form.control}
                  name="splitStrategy"
                  render={({ field: { onChange, value } }) => (
                    <View style={styles.rowChips}>
                      <FilterChip label="Equal" selected={value === 'equal'} onPress={() => onChange('equal')} />
                      <FilterChip label="Exact" selected={value === 'exact'} onPress={() => onChange('exact')} />
                      <FilterChip label="%" selected={value === 'percentage'} onPress={() => onChange('percentage')} />
                      <FilterChip label="Shares" selected={value === 'shares'} onPress={() => onChange('shares')} />
                    </View>
                  )}
                />
                {splitStrategy !== 'equal' ? (
                  <ThemedText style={[styles.hintText, { color: colors.textSecondary }]}>Advanced split uses equal fallback if shares are missing.</ThemedText>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}

        <View style={[styles.divider, { backgroundColor: colors.border }]} />

        <Button label="Save Expense" onPress={form.handleSubmit(onSubmit)} style={styles.saveButton} />
      </View>
    </BottomSheet>
  );
}

function buildShares({
  members,
  amountCents,
  strategy,
}: {
  members: { id: string }[];
  amountCents: number;
  strategy: 'equal' | 'exact' | 'percentage' | 'shares';
}) {
  const targetMembers = members.length ? members : [{ id: CURRENT_USER_MEMBER_ID }];
  const each = Math.floor(amountCents / targetMembers.length);

  return targetMembers.map((member, index) => {
    const remainder = index === targetMembers.length - 1 ? amountCents - (each * (targetMembers.length - 1)) : each;

    return {
      memberId: member.id,
      amountCents: remainder,
      percentage: strategy === 'percentage' ? Math.floor(100 / targetMembers.length) : undefined,
      shares: strategy === 'shares' ? 1 : undefined,
    };
  });
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
    paddingBottom: 18,
    paddingTop: 4,
  },
  title: {
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  section: {
    gap: 8,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  categoryRow: {
    gap: 10,
  },
  categoryPill: {
    alignItems: 'center',
    borderRadius: 16,
    flexDirection: 'row',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 10,
  },
  categoryLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  noteInput: {
    borderRadius: 12,
    fontSize: 16,
    minHeight: 46,
    paddingHorizontal: 12,
  },
  addNote: {
    fontSize: 15,
    fontWeight: '500',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  moreRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  moreText: {
    fontSize: 16,
    fontWeight: '600',
  },
  saveButton: {
    minHeight: 56,
  },
  moreContainer: {
    gap: 14,
    paddingTop: 4,
  },
  rowChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 42,
  },
  optionValue: {
    fontSize: 16,
    fontWeight: '500',
  },
  hintText: {
    fontSize: 13,
    fontWeight: '500',
  },
});
