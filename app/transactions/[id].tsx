import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { IconSymbol } from '@/components/ui/icon-symbol';
import {
  allExpensesQuery,
  deleteExpense,
  PARTNER_PERSON_ID,
  peopleQuery,
  recordLoanRepayment,
  SELF_PERSON_ID,
  toggleLoanPaymentStatus,
  transactionBreakdownQuery,
} from '@/db';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { useCurrencyFormatter } from '@/hooks/use-currency-formatter';
import { formatLongDate, formatTime, toDate } from '@/lib/budget';
import { getCategoryColor, withAlpha } from '@/lib/category-colors';

function formatFullDateTime(date: Date) {
  return `${formatLongDate(date)} at ${formatTime(date)}`;
}

function labelForScope(scope: 'mine' | 'hers' | 'shared') {
  if (scope === 'hers') {
    return 'Hers';
  }

  if (scope === 'shared') {
    return 'Shared';
  }

  return 'Mine';
}

export default function TransactionDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, isDark } = useBudgetTheme();
  const isIOS = Platform.OS === 'ios';
  const { currencyCode, formatMoney } = useCurrencyFormatter();
  const { data: expenses = [] } = useLiveQuery(allExpensesQuery());
  const { data: people = [] } = useLiveQuery(peopleQuery());
  const [breakdown, setBreakdown] = useState<Awaited<ReturnType<typeof transactionBreakdownQuery>> | null>(null);

  const transactionId = Number(id);
  const currentIndex = expenses.findIndex((expense) => expense.id === transactionId);
  const transaction = currentIndex >= 0 ? expenses[currentIndex] : null;
  const previousTransaction = currentIndex > 0 ? expenses[currentIndex - 1] : null;
  const nextTransaction = currentIndex >= 0 && currentIndex < expenses.length - 1 ? expenses[currentIndex + 1] : null;
  const isLoan = transaction?.type === 'loan';
  const nextPaymentStatus = transaction?.paymentStatus === 'paid' ? 'unpaid' : 'paid';

  useEffect(() => {
    if (!transactionId) {
      return;
    }

    transactionBreakdownQuery(transactionId).then(setBreakdown).catch(() => setBreakdown(null));
  }, [transactionId, expenses.length]);

  const personNames = useMemo(() => {
    const entries = new Map<string, string>();
    for (const person of people) {
      entries.set(person.id, person.name);
    }

    if (!entries.has(SELF_PERSON_ID)) {
      entries.set(SELF_PERSON_ID, 'Me');
    }

    if (!entries.has(PARTNER_PERSON_ID)) {
      entries.set(PARTNER_PERSON_ID, 'Partner');
    }

    return entries;
  }, [people]);

  async function handleDelete() {
    if (!transaction) {
      return;
    }

    Alert.alert('Delete transaction', 'Remove this transaction permanently?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteExpense(transaction.id);
          await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          router.replace('/(tabs)/explore');
        },
      },
    ]);
  }

  async function handleTogglePaymentStatus() {
    if (!transaction || !isLoan) {
      return;
    }

    await toggleLoanPaymentStatus(transaction.id, nextPaymentStatus);
    await Haptics.selectionAsync();
  }

  async function handleRecordRepayment() {
    if (!transaction || !isLoan) {
      return;
    }

    const ownerIsPartner = transaction.ownerPersonId === PARTNER_PERSON_ID;
    await recordLoanRepayment({
      transactionId: transaction.id,
      payerPersonId: ownerIsPartner ? PARTNER_PERSON_ID : SELF_PERSON_ID,
      receiverPersonId: ownerIsPartner ? SELF_PERSON_ID : PARTNER_PERSON_ID,
      amountCents: breakdown?.remainingLoanBalanceCents ?? transaction.amountCents,
      createdByPersonId: SELF_PERSON_ID,
      note: 'Settled from detail screen',
    });
    await Haptics.selectionAsync();
    const nextBreakdown = await transactionBreakdownQuery(transaction.id);
    setBreakdown(nextBreakdown);
  }

  if (!transaction) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <View style={[styles.missingWrap, { backgroundColor: colors.background }]}>
          <ThemedText style={[styles.missingTitle, { color: colors.textPrimary }]}>Transaction not found</ThemedText>
          <Pressable
            onPress={() => router.back()}
            style={[styles.navigationButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {isIOS
              ? <IconSymbol name="arrow.left" size={14} color={colors.textPrimary} />
              : <MaterialIcons name="arrow-back" size={18} color={colors.textPrimary} />}
            <ThemedText style={{ color: colors.textPrimary }}>Back</ThemedText>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const spentAt = toDate(transaction.spentAt);
  const categoryColor = getCategoryColor(transaction.category);
  const isUnpaid = transaction.paymentStatus === 'unpaid';
  const amountLabel = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(transaction.amountCents / 100);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            style={[
              styles.glassIconButton,
              {
                backgroundColor: isDark ? 'rgba(30, 34, 40, 0.8)' : 'rgba(255, 255, 255, 0.72)',
                borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.9)',
                shadowColor: colors.shadow,
              },
            ]}>
            {isIOS
              ? <IconSymbol name="arrow.left" size={16} color={colors.textPrimary} />
              : <MaterialIcons name="arrow-back" size={22} color={colors.textPrimary} />}
          </Pressable>

          <View style={styles.topBarActions}>
            <Pressable
              onPress={() => previousTransaction && router.replace(`/transactions/${previousTransaction.id}`)}
              disabled={!previousTransaction}
              style={[
                styles.chevronButton,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: previousTransaction ? 1 : 0.4,
                },
              ]}>
              {isIOS
                ? <IconSymbol name="chevron.left" size={16} color={colors.textPrimary} />
                : <MaterialIcons name="chevron-left" size={24} color={colors.textPrimary} />}
            </Pressable>

            <Pressable
              onPress={() => nextTransaction && router.replace(`/transactions/${nextTransaction.id}`)}
              disabled={!nextTransaction}
              style={[
                styles.chevronButton,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: nextTransaction ? 1 : 0.4,
                },
              ]}>
              {isIOS
                ? <IconSymbol name="chevron.right" size={16} color={colors.textPrimary} />
                : <MaterialIcons name="chevron-right" size={24} color={colors.textPrimary} />}
            </Pressable>

            <Pressable
              onPress={handleDelete}
              style={[
                styles.glassIconButton,
                styles.deleteButton,
                {
                  backgroundColor: isDark ? 'rgba(248, 113, 113, 0.16)' : 'rgba(255, 255, 255, 0.7)',
                  borderColor: isDark ? 'rgba(248, 113, 113, 0.26)' : 'rgba(255, 255, 255, 0.92)',
                  shadowColor: colors.shadow,
                },
              ]}>
              {isIOS
                ? <IconSymbol name="trash" size={16} color={colors.danger} />
                : <MaterialIcons name="delete-outline" size={22} color={colors.danger} />}
            </Pressable>
          </View>
        </View>

        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 32 + insets.bottom }]} showsVerticalScrollIndicator={false}>
          <View style={styles.heroHeader}>
            <ThemedText style={[styles.headerMeta, { color: colors.textSecondary }]}>{formatLongDate(spentAt)}</ThemedText>
            <View style={styles.amountRow}>
              <ThemedText style={[styles.amountValue, { color: colors.textPrimary }]}>{amountLabel}</ThemedText>
              <ThemedText style={[styles.currencyValue, { color: colors.textSecondary }]}>{currencyCode}</ThemedText>
            </View>
            <View style={styles.headerSubRow}>
              <ThemedText style={[styles.categoryValue, { color: categoryColor }]}>{transaction.category}</ThemedText>
              <View style={[styles.statusBadge, { backgroundColor: withAlpha(categoryColor, isUnpaid ? 0.14 : 0.1) }]}>
                <View style={[styles.statusDot, { backgroundColor: isUnpaid ? categoryColor : colors.success }]} />
                <ThemedText style={[styles.statusBadgeText, { color: isUnpaid ? categoryColor : colors.success }]}>
                  {isUnpaid ? 'Unpaid' : 'Paid'}
                </ThemedText>
              </View>
              <View style={[styles.scopeBadge, { backgroundColor: withAlpha(colors.textMuted, 0.12) }]}>
                <ThemedText style={[styles.scopeBadgeText, { color: colors.textSecondary }]}>{labelForScope(transaction.scope)}</ThemedText>
              </View>
            </View>
            {isLoan ? (
              <View style={styles.loanActions}>
                <Pressable
                  onPress={handleRecordRepayment}
                  style={[styles.statusButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  {isIOS
                    ? <IconSymbol name="creditcard.fill" size={16} color={colors.accentStrong} />
                    : <MaterialIcons name="payments" size={18} color={colors.accentStrong} />}
                  <ThemedText style={[styles.statusButtonText, { color: colors.textPrimary }]}>Record repayment</ThemedText>
                </Pressable>
                <Pressable
                  onPress={handleTogglePaymentStatus}
                  style={[styles.statusButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  {isIOS
                    ? (
                      <IconSymbol
                        name={nextPaymentStatus === 'paid' ? 'checkmark.circle.fill' : 'hourglass'}
                        size={16}
                        color={nextPaymentStatus === 'paid' ? colors.success : categoryColor}
                      />
                    )
                    : (
                      <MaterialIcons
                        name={nextPaymentStatus === 'paid' ? 'task-alt' : 'hourglass-empty'}
                        size={18}
                        color={nextPaymentStatus === 'paid' ? colors.success : categoryColor}
                      />
                    )}
                  <ThemedText style={[styles.statusButtonText, { color: colors.textPrimary }]}>
                    {nextPaymentStatus === 'paid' ? 'Mark as paid' : 'Mark as unpaid'}
                  </ThemedText>
                </Pressable>
              </View>
            ) : null}
          </View>

          <View style={styles.sectionBlock}>
            <ThemedText style={[styles.sectionTitle, { color: colors.textSecondary }]}>Transaction</ThemedText>
            <View style={[styles.sectionGroup, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <DetailRow colors={colors} label="Transaction ID" value={`#${transaction.id}`} />
              <DetailRow colors={colors} label="Description" value={transaction.title} divider />
              <DetailRow colors={colors} label="Date and time" value={formatFullDateTime(spentAt)} divider />
              <DetailRow colors={colors} label="Scope" value={labelForScope(transaction.scope)} divider />
              <DetailRow colors={colors} label="Owner" value={personNames.get(transaction.ownerPersonId ?? SELF_PERSON_ID) ?? 'Me'} divider />
              <DetailRow colors={colors} label="Created by" value={personNames.get(transaction.createdByPersonId ?? SELF_PERSON_ID) ?? 'Me'} divider />
              <DetailRow colors={colors} label="Recorded for" value={transaction.recordedForPersonId ? (personNames.get(transaction.recordedForPersonId) ?? 'Unknown') : 'Not set'} divider />
              <DetailRow colors={colors} label="Settlement" value={transaction.settlementStatus} divider={Boolean(transaction.notes)} />
              {transaction.notes ? <DetailRow colors={colors} label="Notes" value={transaction.notes} /> : null}
            </View>
          </View>

          {isLoan ? (
            <View style={styles.sectionBlock}>
              <ThemedText style={[styles.sectionTitle, { color: colors.textSecondary }]}>Loan status</ThemedText>
              <View style={[styles.sectionGroup, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <DetailRow colors={colors} label="Original amount" value={formatMoney(transaction.amountCents)} divider />
                <DetailRow colors={colors} label="Repaid" value={formatMoney(breakdown?.repaidTotalCents ?? 0)} divider />
                <DetailRow colors={colors} label="Remaining" value={formatMoney(breakdown?.remainingLoanBalanceCents ?? transaction.amountCents)} divider />
                <DetailRow colors={colors} label="Settlement status" value={transaction.settlementStatus} />
              </View>
              {breakdown?.repayments.length ? (
                <View style={[styles.sectionGroup, { backgroundColor: colors.surface, borderColor: colors.border, marginTop: 10 }]}>
                  {breakdown.repayments.map((repayment, index) => (
                    <DetailRow
                      key={repayment.id}
                      colors={colors}
                      label={`${personNames.get(repayment.payerPersonId) ?? 'Unknown'} repaid`}
                      value={formatMoney(repayment.amountCents)}
                      divider={index < breakdown.repayments.length - 1}
                    />
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}

          {(breakdown?.contributions.length || breakdown?.shares.length) ? (
            <View style={styles.sectionBlock}>
              <ThemedText style={[styles.sectionTitle, { color: colors.textSecondary }]}>Shared breakdown</ThemedText>
              <View style={[styles.sectionGroup, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                {breakdown.contributions.map((contribution) => (
                  <DetailRow
                    key={`contribution-${contribution.id}`}
                    colors={colors}
                    label={`${personNames.get(contribution.personId) ?? 'Unknown'} paid`}
                    value={formatMoney(contribution.amountCents)}
                    divider
                  />
                ))}
                {breakdown.shares.map((share, index) => (
                  <DetailRow
                    key={`share-${share.id}`}
                    colors={colors}
                    label={`${personNames.get(share.personId) ?? 'Unknown'} share`}
                    value={formatMoney(share.amountCents)}
                    divider={index < breakdown.shares.length - 1}
                  />
                ))}
              </View>
            </View>
          ) : null}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

function DetailRow({
  colors,
  divider = false,
  label,
  value,
}: {
  colors: ReturnType<typeof useBudgetTheme>['colors'];
  divider?: boolean;
  label: string;
  value: string;
}) {
  return (
    <View style={[styles.sectionRow, divider && { borderBottomColor: colors.border, borderBottomWidth: 1 }]}>
      <ThemedText style={[styles.rowLabel, { color: colors.textSecondary }]}>{label}</ThemedText>
      <ThemedText style={[styles.rowValue, { color: colors.textPrimary }]}>{value}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  screen: {
    flex: 1,
    paddingHorizontal: Platform.OS === 'ios' ? 16 : 20,
    paddingTop: Platform.OS === 'ios' ? 8 : 12,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  topBarActions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  glassIconButton: {
    alignItems: 'center',
    borderRadius: Platform.OS === 'ios' ? 12 : 999,
    borderWidth: 1,
    height: Platform.OS === 'ios' ? 38 : 52,
    justifyContent: 'center',
    shadowOpacity: Platform.OS === 'ios' ? 0.08 : 0.14,
    shadowRadius: Platform.OS === 'ios' ? 10 : 18,
    shadowOffset: { width: 0, height: 10 },
    width: Platform.OS === 'ios' ? 38 : 52,
  },
  deleteButton: {
    marginLeft: 2,
  },
  chevronButton: {
    alignItems: 'center',
    borderRadius: Platform.OS === 'ios' ? 10 : 999,
    borderWidth: 1,
    height: Platform.OS === 'ios' ? 34 : 44,
    justifyContent: 'center',
    width: Platform.OS === 'ios' ? 34 : 44,
  },
  content: {
    gap: 14,
  },
  heroHeader: {
    alignItems: 'flex-start',
    gap: 4,
    paddingHorizontal: 16,
    paddingTop: 2,
    paddingBottom: 4,
  },
  headerMeta: {
    fontSize: 14,
    fontWeight: '600',
  },
  amountRow: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    gap: 8,
  },
  amountValue: {
    fontSize: Platform.OS === 'ios' ? 38 : 42,
    fontWeight: '800',
    letterSpacing: -1,
  },
  currencyValue: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  headerSubRow: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  categoryValue: {
    fontSize: 15,
    fontWeight: '700',
  },
  statusBadge: {
    alignItems: 'center',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statusDot: {
    borderRadius: 999,
    height: 7,
    width: 7,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  scopeBadge: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  scopeBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  loanActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 12,
  },
  statusButton: {
    alignItems: 'center',
    borderRadius: Platform.OS === 'ios' ? 12 : 14,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  statusButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  sectionBlock: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    paddingHorizontal: 2,
  },
  sectionGroup: {
    borderRadius: Platform.OS === 'ios' ? 14 : 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  sectionRow: {
    gap: 6,
    minHeight: Platform.OS === 'ios' ? 52 : 58,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  rowLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  rowValue: {
    fontSize: 15,
    fontWeight: '700',
  },
  missingWrap: {
    alignItems: 'center',
    flex: 1,
    gap: 16,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  missingTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  navigationButton: {
    alignItems: 'center',
    borderRadius: Platform.OS === 'ios' ? 10 : 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
});
