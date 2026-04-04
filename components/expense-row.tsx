import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Fonts } from '@/constants/theme';
import type { PaymentStatus, Transaction } from '@/db/schema';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { formatCurrency, formatShortDate, toDate } from '@/lib/budget';

type ExpenseRowProps = {
  expense: Transaction;
  onDelete?: (id: number) => void;
  onTogglePaymentStatus?: (id: number, nextStatus: PaymentStatus) => void;
  index?: number;
  compact?: boolean;
};

export function ExpenseRow({ expense, onDelete, onTogglePaymentStatus, index = 0, compact = false }: ExpenseRowProps) {
  const { colors, isDark } = useBudgetTheme();
  const isLoan = expense.type === 'loan';
  const nextPaymentStatus = expense.paymentStatus === 'paid' ? 'unpaid' : 'paid';

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 28).duration(220).reduceMotion(ReduceMotion.System)}
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          shadowColor: colors.shadow,
          shadowOpacity: isDark ? 0.2 : 0.08,
          paddingVertical: compact ? 10 : 12,
        },
      ]}>
      <View style={styles.copy}>
        <View style={styles.titleRow}>
          <ThemedText type="defaultSemiBold" style={[styles.title, { color: colors.textPrimary }]}>
            {expense.title}
          </ThemedText>
          {isLoan ? (
            <View
              style={[
                styles.badge,
                {
                  backgroundColor: expense.paymentStatus === 'paid' ? colors.surfaceMuted : colors.surfaceRaised,
                  borderColor: expense.paymentStatus === 'paid' ? colors.success : colors.accent,
                },
              ]}>
              <MaterialIcons
                name={expense.paymentStatus === 'paid' ? 'task-alt' : 'hourglass-empty'}
                size={12}
                color={expense.paymentStatus === 'paid' ? colors.success : colors.accentStrong}
              />
            </View>
          ) : null}
        </View>
        <ThemedText style={[styles.meta, { color: colors.textSecondary }]}>
          {expense.category} · {formatShortDate(toDate(expense.spentAt))}
          {isLoan ? ` · ${expense.paymentStatus}` : ''}
        </ThemedText>
      </View>
      <View style={styles.trailing}>
        <ThemedText style={[styles.amount, { color: colors.textPrimary }]}>
          {formatCurrency(expense.amountCents)}
        </ThemedText>
        <View style={styles.actions}>
          {isLoan && onTogglePaymentStatus ? (
            <Pressable
              onPress={() => onTogglePaymentStatus(expense.id, nextPaymentStatus)}
              style={styles.iconButton}
              accessibilityRole="button"
              accessibilityLabel={`${nextPaymentStatus === 'paid' ? 'Mark paid' : 'Mark unpaid'} for ${expense.title}`}>
              <MaterialIcons
                name={nextPaymentStatus === 'paid' ? 'task-alt' : 'remove-done'}
                size={18}
                color={nextPaymentStatus === 'paid' ? colors.success : colors.accentStrong}
              />
            </Pressable>
          ) : null}
          {onDelete ? (
            <Pressable
              onPress={() => {
                Alert.alert('Delete expense', 'Remove this expense from your history?', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: () => onDelete(expense.id) },
                ]);
              }}
              style={styles.iconButton}
              accessibilityRole="button"
              accessibilityLabel={`Delete ${expense.title}`}>
              <MaterialIcons name="delete-outline" size={18} color={colors.danger} />
            </Pressable>
          ) : null}
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 14,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
  },
  copy: {
    flex: 1,
    gap: 4,
    justifyContent: 'center',
  },
  titleRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: 18,
    lineHeight: 22,
  },
  badge: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    height: 24,
    justifyContent: 'center',
    width: 24,
  },
  meta: {
    fontSize: 12,
    lineHeight: 17,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  trailing: {
    alignItems: 'flex-end',
    gap: 4,
    justifyContent: 'center',
  },
  actions: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 4,
  },
  amount: {
    fontSize: 18,
    fontWeight: '700',
  },
  iconButton: {
    alignItems: 'center',
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
});
