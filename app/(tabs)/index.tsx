import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExpenseRow } from '@/components/expense-row';
import { ThemedText } from '@/components/themed-text';
import { expensesForMonthQuery, recentExpensesQuery } from '@/db';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { useCurrencyFormatter } from '@/hooks/use-currency-formatter';
import { withAlpha } from '@/lib/category-colors';

function formatMonthLabel(date = new Date()) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export default function TodayScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useBudgetTheme();
  const { currencyCode } = useCurrencyFormatter();
  const { data: recentExpenses = [] } = useLiveQuery(recentExpensesQuery(6));
  const { data: currentMonthExpenses = [] } = useLiveQuery(expensesForMonthQuery());
  const isReady = true;

  const spentThisMonthCents = currentMonthExpenses.reduce((sum, expense) => sum + expense.amountCents, 0);
  const unpaidExpenses = currentMonthExpenses.filter((expense) => expense.paymentStatus === 'unpaid');
  const paidCount = currentMonthExpenses.length - unpaidExpenses.length;
  const unpaidCount = unpaidExpenses.length;
  const unpaidTotalCents = unpaidExpenses.reduce((sum, expense) => sum + expense.amountCents, 0);
  const lastAdded = recentExpenses[0] ?? null;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: 98 + insets.bottom }]}
          showsVerticalScrollIndicator={false}>
          <View style={styles.headerRow}>
            <View style={styles.header}>
              <ThemedText style={[styles.monthLabel, { color: colors.textSecondary }]}>{formatMonthLabel()}</ThemedText>
              <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Home</ThemedText>
            </View>
            <Pressable
              onPress={() => router.push('/settings')}
              style={[
                styles.glassIconButton,
                {
                  backgroundColor: isDark ? 'rgba(30, 34, 40, 0.8)' : 'rgba(255, 255, 255, 0.72)',
                  borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.9)',
                  shadowColor: colors.shadow,
                },
              ]}>
              <MaterialIcons name="settings" size={20} color={colors.textPrimary} />
            </Pressable>
          </View>

          <View style={styles.summaryBlock}>
            <ThemedText style={[styles.summaryEyebrow, { color: colors.textSecondary }]}>Spent this month</ThemedText>
            <View style={styles.amountRow}>
              <ThemedText style={[styles.amountValue, { color: colors.textPrimary }]}>
                {new Intl.NumberFormat('en-US', {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 0,
                }).format(spentThisMonthCents / 100)}
              </ThemedText>
              <ThemedText style={[styles.currencyText, { color: colors.textSecondary }]}>{currencyCode}</ThemedText>
            </View>
            <ThemedText style={[styles.paidMeta, { color: colors.textSecondary }]}>
              {paidCount} paid • {unpaidCount} unpaid
            </ThemedText>
          </View>

          <View style={[styles.summaryStrip, { backgroundColor: colors.surface, borderColor: withAlpha(colors.textMuted, 0.14) }]}>
            <View style={styles.summaryCell}>
              <ThemedText style={[styles.summaryCellLabel, { color: colors.textSecondary }]}>Spent</ThemedText>
              <ThemedText style={[styles.summaryCellValue, { color: colors.textPrimary }]}>
                {new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(
                  spentThisMonthCents / 100
                )}
              </ThemedText>
            </View>
            <View style={[styles.summaryCellDivider, { backgroundColor: withAlpha(colors.textMuted, 0.12) }]} />
            <View style={styles.summaryCell}>
              <ThemedText style={[styles.summaryCellLabel, { color: colors.textSecondary }]}>Unpaid</ThemedText>
              <ThemedText style={[styles.summaryCellValue, { color: unpaidCount > 0 ? colors.textPrimary : colors.textSecondary }]}>
                {new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(
                  unpaidTotalCents / 100
                )}
              </ThemedText>
            </View>
            <View style={[styles.summaryCellDivider, { backgroundColor: withAlpha(colors.textMuted, 0.12) }]} />
            <View style={styles.summaryCell}>
              <ThemedText style={[styles.summaryCellLabel, { color: colors.textSecondary }]}>Pending</ThemedText>
              <ThemedText style={[styles.summaryCellValue, { color: colors.textPrimary }]}>{unpaidCount}</ThemedText>
            </View>
          </View>

          {lastAdded ? (
            <ThemedText style={[styles.lastAdded, { color: colors.textSecondary }]}>
              {`Last added: ${lastAdded.category} • ${lastAdded.paymentStatus === 'unpaid' ? 'Unpaid' : 'Paid'}`}
            </ThemedText>
          ) : null}

          <View style={[styles.listStack, { backgroundColor: colors.surface, borderColor: withAlpha(colors.textMuted, 0.14) }]}>
            {recentExpenses.length === 0 ? (
              <View style={styles.emptyCard}>
                <MaterialIcons name="receipt-long" size={20} color={colors.textMuted} />
                <ThemedText style={[styles.emptyTitle, { color: colors.textPrimary }]}>No transactions</ThemedText>
              </View>
            ) : (
              recentExpenses.map((expense, index) => (
                <View key={expense.id}>
                  <ExpenseRow
                    expense={expense}
                    index={index}
                    onPress={() => router.push(`/transactions/${expense.id}`)}
                    isFirst={index === 0}
                    isLast={index === recentExpenses.length - 1}
                    compact
                  />
                  {index < recentExpenses.length - 1 ? (
                    <View style={[styles.itemDivider, { backgroundColor: withAlpha(colors.textMuted, 0.12) }]} />
                  ) : null}
                </View>
              ))
            )}
          </View>
        </ScrollView>

        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
            router.push('/add-transaction');
          }}
          disabled={!isReady}
          style={[
            styles.addButton,
            {
              backgroundColor: withAlpha(colors.accentStrong, isDark ? 0.24 : 0.16),
              borderColor: withAlpha(colors.accentStrong, isDark ? 0.34 : 0.22),
              bottom: Math.max(insets.bottom, 10),
            },
            !isReady && styles.disabled,
          ]}>
          <MaterialIcons name="add" size={20} color={colors.accentStrong} />
          <ThemedText style={[styles.addButtonText, { color: colors.accentStrong }]}>Add transaction</ThemedText>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  screen: { flex: 1 },
  content: { gap: 10, paddingHorizontal: 18, paddingTop: 12 },
  headerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  header: { gap: 1 },
  monthLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  title: {
    fontSize: 31,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  glassIconButton: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    height: 46,
    justifyContent: 'center',
    shadowOpacity: 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    width: 46,
  },
  summaryBlock: {
    gap: 1,
    paddingTop: 0,
  },
  summaryEyebrow: {
    fontSize: 14,
    fontWeight: '600',
  },
  amountRow: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    gap: 8,
  },
  amountValue: {
    fontSize: 44,
    fontWeight: '800',
    letterSpacing: -1,
    lineHeight: 46,
  },
  currencyText: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 18,
    marginBottom: 8,
  },
  paidMeta: {
    fontSize: 14,
    fontWeight: '600',
  },
  summaryStrip: {
    borderRadius: 20,
    borderWidth: 1,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  summaryCell: {
    flex: 1,
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  summaryCellLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  summaryCellValue: {
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  summaryCellDivider: {
    width: 1,
  },
  lastAdded: {
    fontSize: 13,
    fontWeight: '600',
    paddingHorizontal: 2,
  },
  listStack: {
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
    marginTop: 2,
  },
  itemDivider: {
    height: 1,
    marginLeft: 54,
    marginRight: 14,
  },
  emptyCard: {
    alignItems: 'center',
    gap: 8,
    justifyContent: 'center',
    minHeight: 120,
    padding: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  addButton: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    height: 48,
    justifyContent: 'center',
    position: 'absolute',
    right: 18,
    paddingHorizontal: 16,
  },
  addButtonText: {
    fontSize: 15,
    fontWeight: '700',
  },
  disabled: { opacity: 0.45 },
});
