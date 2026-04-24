import { zodResolver } from '@hookform/resolvers/zod';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { z } from 'zod';

import { ThemedText } from '@/components/themed-text';
import { CategoryManagerSheet } from '@/components/category-manager-sheet';
import { AmountInput } from '@/components/ui/amount-input';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CategoryIcon } from '@/components/ui/category-icon';
import { FilterChip } from '@/components/ui/filter-chip';
import {
  budgetsQuery,
  categoriesQuery,
  createExpense,
  CURRENT_USER_MEMBER_ID,
  DEFAULT_BUDGET_ID,
  groupsQuery,
  householdMembersQuery,
  PERSONAL_SPACE_ID,
} from '@/db';
import { useAddExpenseStore } from '@/features/expenses/store';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { useCurrencyFormatter } from '@/hooks/use-currency-formatter';
import { parseCurrencyInput } from '@/lib/budget';

const addExpenseSchema = z.object({
  amount: z.string().min(1),
  title: z.string().optional(),
  categoryId: z.string().min(1),
  budgetId: z.string().optional(),
  paymentStatus: z.enum(['paid', 'unpaid']),
  expenseType: z.enum(['personal', 'shared']),
  splitStrategy: z.enum(['equal', 'exact', 'percentage', 'shares']),
  spaceId: z.string().optional(),
});

type AddExpenseFormValues = z.infer<typeof addExpenseSchema>;

export function AddExpenseSheet() {
  const [categoryManagerVisible, setCategoryManagerVisible] = useState(false);
  const { colors } = useBudgetTheme();
  const { currencyCode } = useCurrencyFormatter();
  const { isOpen, close, lastCategoryId, currentBudgetId, rememberDefaults } = useAddExpenseStore();

  const { data: categories = [] } = useLiveQuery(categoriesQuery());
  const { data: budgets = [] } = useLiveQuery(budgetsQuery());
  const { data: groups = [] } = useLiveQuery(groupsQuery());
  const { data: members = [] } = useLiveQuery(householdMembersQuery());

  const form = useForm<AddExpenseFormValues>({
    resolver: zodResolver(addExpenseSchema),
    defaultValues: {
      amount: '',
      title: '',
      categoryId: '',
      budgetId: '',
      paymentStatus: 'paid',
      expenseType: 'personal',
      splitStrategy: 'equal',
      spaceId: groups[0]?.id,
    },
  });

  const expenseType = form.watch('expenseType');
  const splitStrategy = form.watch('splitStrategy');

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const fallbackCategoryId = categories[0]?.id ?? '';
    form.reset({
      amount: '',
      title: '',
      categoryId: lastCategoryId ?? fallbackCategoryId,
      budgetId: currentBudgetId ?? DEFAULT_BUDGET_ID,
      paymentStatus: 'paid',
      expenseType: 'personal',
      splitStrategy: 'equal',
      spaceId: groups[0]?.id,
    });
  }, [categories, currentBudgetId, form, groups, isOpen, lastCategoryId]);

  async function onSubmit(values: AddExpenseFormValues) {
    const amountCents = parseCurrencyInput(values.amount);
    if (!amountCents) {
      form.setError('amount', { message: 'Enter amount' });
      return;
    }

    const selectedCategory = categories.find((item) => item.id === values.categoryId);
    const title = values.title?.trim() || selectedCategory?.name || 'Expense';

    const targetSpaceId = values.expenseType === 'shared'
      ? (values.spaceId ?? groups[0]?.id ?? PERSONAL_SPACE_ID)
      : PERSONAL_SPACE_ID;

    const shares = values.expenseType === 'shared'
      ? buildShares({
          members,
          amountCents,
          strategy: values.splitStrategy,
        })
      : undefined;

    await createExpense({
      title,
      amountCents,
      categoryId: values.categoryId,
      spaceId: targetSpaceId,
      spentAt: Date.now(),
      paymentStatus: values.paymentStatus,
      expenseType: values.expenseType,
      paidByMemberId: values.expenseType === 'shared' ? CURRENT_USER_MEMBER_ID : undefined,
      allocationBudgetIds: values.budgetId ? [values.budgetId] : [],
      splitStrategy: values.splitStrategy,
      shares,
    });

    rememberDefaults({
      categoryId: values.categoryId,
      budgetId: values.budgetId || null,
    });

    close();
  }

  const topCategories = useMemo(() => categories.slice(0, 6), [categories]);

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

        <Controller
          control={form.control}
          name="title"
          render={({ field: { onChange, value } }) => (
            <TextInput
              value={value}
              onChangeText={onChange}
              placeholder="Note (optional)"
              placeholderTextColor={colors.textMuted}
              style={[styles.textInput, { color: colors.textPrimary, backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}
            />
          )}
        />

        <Card>
          <View style={styles.sectionHeader}>
            <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Category</ThemedText>
            <Button label="New Category" variant="ghost" onPress={() => setCategoryManagerVisible(true)} />
          </View>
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
                          styles.categoryButton,
                          {
                            borderColor: isSelected ? colors.accentStrong : colors.border,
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
        </Card>

        <Card>
          <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Options</ThemedText>
          <View style={styles.rowWrap}>
            <Controller
              control={form.control}
              name="paymentStatus"
              render={({ field: { onChange, value } }) => (
                <>
                  <FilterChip label="Paid" selected={value === 'paid'} onPress={() => onChange('paid')} />
                  <FilterChip label="Not Paid" selected={value === 'unpaid'} onPress={() => onChange('unpaid')} />
                </>
              )}
            />
          </View>

          <View style={styles.rowWrap}>
            <Controller
              control={form.control}
              name="expenseType"
              render={({ field: { onChange, value } }) => (
                <>
                  <FilterChip label="Personal" selected={value === 'personal'} onPress={() => onChange('personal')} />
                  <FilterChip label="Shared" selected={value === 'shared'} onPress={() => onChange('shared')} />
                </>
              )}
            />
          </View>

          <Controller
            control={form.control}
            name="budgetId"
            render={({ field: { onChange, value } }) => (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowWrap}>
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

          {expenseType === 'shared' ? (
            <>
              <ThemedText style={[styles.sectionMeta, { color: colors.textSecondary }]}>Split options</ThemedText>
              <Controller
                control={form.control}
                name="splitStrategy"
                render={({ field: { onChange, value } }) => (
                  <View style={styles.rowWrap}>
                    <FilterChip label="Equal" selected={value === 'equal'} onPress={() => onChange('equal')} />
                    <FilterChip label="Exact" selected={value === 'exact'} onPress={() => onChange('exact')} />
                    <FilterChip label="%" selected={value === 'percentage'} onPress={() => onChange('percentage')} />
                    <FilterChip label="Shares" selected={value === 'shares'} onPress={() => onChange('shares')} />
                  </View>
                )}
              />

              {splitStrategy !== 'equal' ? (
                <ThemedText style={[styles.sectionMeta, { color: colors.textMuted }]}>Advanced split strategy will be applied with equal fallback.</ThemedText>
              ) : null}

              <Controller
                control={form.control}
                name="spaceId"
                render={({ field: { onChange, value } }) => (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowWrap}>
                    {groups.map((group) => (
                      <FilterChip
                        key={group.id}
                        label={group.name}
                        selected={group.id === value}
                        onPress={() => onChange(group.id)}
                      />
                    ))}
                  </ScrollView>
                )}
              />
            </>
          ) : null}
        </Card>

        <Button label="Save Expense" onPress={form.handleSubmit(onSubmit)} style={styles.saveButton} />
      </View>
      <CategoryManagerSheet isVisible={categoryManagerVisible} onClose={() => setCategoryManagerVisible(false)} />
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
    gap: 14,
    paddingBottom: 18,
    paddingTop: 4,
  },
  title: {
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  textInput: {
    borderRadius: 16,
    borderWidth: 1,
    fontSize: 17,
    minHeight: 52,
    paddingHorizontal: 14,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  sectionHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  sectionMeta: {
    fontSize: 14,
    fontWeight: '500',
  },
  categoryRow: {
    gap: 10,
  },
  categoryButton: {
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    gap: 7,
    minWidth: 88,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  categoryLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  rowWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  saveButton: {
    minHeight: 58,
  },
});
