import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { allExpensesQuery, deleteExpense, toggleLoanPaymentStatus } from '@/db';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { useCurrencyFormatter } from '@/hooks/use-currency-formatter';
import { formatLongDate, formatTime, toDate } from '@/lib/budget';
import { getCategoryColor, withAlpha } from '@/lib/category-colors';

function formatFullDateTime(date: Date) {
  return `${formatLongDate(date)} at ${formatTime(date)}`;
}

export default function TransactionDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, isDark } = useBudgetTheme();
  const { data: expenses = [] } = useLiveQuery(allExpensesQuery());
  const { currencyCode } = useCurrencyFormatter();

  const transactionId = Number(id);
  const currentIndex = expenses.findIndex((expense) => expense.id === transactionId);
  const transaction = currentIndex >= 0 ? expenses[currentIndex] : null;
  const previousTransaction = currentIndex > 0 ? expenses[currentIndex - 1] : null;
  const nextTransaction = currentIndex >= 0 && currentIndex < expenses.length - 1 ? expenses[currentIndex + 1] : null;
  const isLoan = transaction?.type === 'loan';
  const nextPaymentStatus = transaction?.paymentStatus === 'paid' ? 'unpaid' : 'paid';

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

  if (!transaction) {
    return (
      <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
        <View style={[styles.missingWrap, { backgroundColor: colors.background }]}>
          <ThemedText style={[styles.missingTitle, { color: colors.textPrimary }]}>Transaction not found</ThemedText>
          <Pressable
            onPress={() => router.back()}
            style={[styles.navigationButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <MaterialIcons name="arrow-back" size={18} color={colors.textPrimary} />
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
            <MaterialIcons name="arrow-back" size={22} color={colors.textPrimary} />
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
              <MaterialIcons name="chevron-left" size={24} color={colors.textPrimary} />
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
              <MaterialIcons name="chevron-right" size={24} color={colors.textPrimary} />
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
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Delete ${transaction.title}`}>
              <MaterialIcons name="delete-outline" size={22} color={colors.danger} />
            </Pressable>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: 32 + insets.bottom }]}
          showsVerticalScrollIndicator={false}>
          <View style={styles.heroHeader}>
            <ThemedText style={[styles.headerMeta, { color: colors.textSecondary }]}>
              {formatLongDate(spentAt)}
            </ThemedText>
            <View style={styles.amountRow}>
              <ThemedText style={[styles.amountValue, { color: colors.textPrimary }]}>{amountLabel}</ThemedText>
              <ThemedText style={[styles.currencyValue, { color: colors.textSecondary }]}>{currencyCode}</ThemedText>
            </View>
            <View style={styles.headerSubRow}>
              <ThemedText style={[styles.categoryValue, { color: categoryColor }]}>{transaction.category}</ThemedText>
              <View
                style={[
                  styles.statusBadge,
                  { backgroundColor: withAlpha(categoryColor, isUnpaid ? 0.14 : 0.1) },
                ]}>
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: isUnpaid ? categoryColor : colors.success },
                  ]}
                />
                <ThemedText
                  style={[
                    styles.statusBadgeText,
                    { color: isUnpaid ? categoryColor : colors.success },
                  ]}>
                  {isUnpaid ? 'Unpaid' : 'Paid'}
                </ThemedText>
              </View>
            </View>
            {isLoan ? (
              <Pressable
                onPress={handleTogglePaymentStatus}
                style={[
                  styles.statusButton,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}>
                <MaterialIcons
                  name={nextPaymentStatus === 'paid' ? 'task-alt' : 'hourglass-empty'}
                  size={18}
                  color={nextPaymentStatus === 'paid' ? colors.success : categoryColor}
                />
                <ThemedText
                  style={[
                    styles.statusButtonText,
                    { color: nextPaymentStatus === 'paid' ? colors.success : colors.textPrimary },
                  ]}>
                  {nextPaymentStatus === 'paid' ? 'Mark as paid' : 'Mark as unpaid'}
                </ThemedText>
              </Pressable>
            ) : null}
          </View>

          <View style={styles.sectionBlock}>
            <ThemedText style={[styles.sectionTitle, { color: colors.textSecondary }]}>Transaction</ThemedText>
            <View style={[styles.sectionGroup, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={[styles.sectionRow, styles.rowDivider, { borderBottomColor: colors.border }]}>
                <ThemedText style={[styles.rowLabel, { color: colors.textSecondary }]}>Transaction ID</ThemedText>
                <ThemedText style={[styles.rowValue, { color: colors.textPrimary }]}>#{transaction.id}</ThemedText>
              </View>
              <View style={[styles.sectionRow, styles.rowDivider, { borderBottomColor: colors.border }]}>
                <ThemedText style={[styles.rowLabel, { color: colors.textSecondary }]}>Description</ThemedText>
                <ThemedText style={[styles.rowValueMulti, { color: colors.textPrimary }]}>{transaction.title}</ThemedText>
              </View>
              <View style={styles.sectionRow}>
                <ThemedText style={[styles.rowLabel, { color: colors.textSecondary }]}>Date and time</ThemedText>
                <ThemedText style={[styles.rowValue, { color: colors.textPrimary }]}>{formatFullDateTime(spentAt)}</ThemedText>
              </View>
            </View>
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  screen: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 12,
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
    borderRadius: 999,
    borderWidth: 1,
    height: 52,
    justifyContent: 'center',
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    width: 52,
  },
  deleteButton: {
    marginLeft: 2,
  },
  chevronButton: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    width: 44,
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
    fontSize: 13,
    fontWeight: '600',
  },
  amountRow: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    gap: 8,
  },
  amountValue: {
    fontSize: 46,
    fontWeight: '800',
    letterSpacing: -1.2,
    lineHeight: 50,
    textAlign: 'left',
  },
  currencyValue: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 18,
    marginBottom: 8,
  },
  categoryValue: {
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'left',
  },
  headerSubRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  statusBadge: {
    alignItems: 'center',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  statusDot: {
    borderRadius: 999,
    height: 7,
    width: 7,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  statusButton: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
    minHeight: 40,
    paddingHorizontal: 14,
  },
  statusButtonText: {
    fontSize: 15,
    fontWeight: '700',
  },
  sectionBlock: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    paddingHorizontal: 16,
    textTransform: 'uppercase',
  },
  sectionGroup: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  sectionRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    minHeight: 54,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  rowDivider: {
    borderBottomWidth: 1,
  },
  rowLabel: {
    fontSize: 17,
    lineHeight: 22,
  },
  rowValue: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    lineHeight: 22,
    textAlign: 'right',
  },
  rowValueMulti: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
    lineHeight: 22,
    textAlign: 'right',
  },
  missingWrap: {
    alignItems: 'center',
    flex: 1,
    gap: 16,
    justifyContent: 'center',
    padding: 24,
  },
  missingTitle: {
    fontSize: 22,
    fontWeight: '700',
  },
  navigationButton: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 16,
  },
});
