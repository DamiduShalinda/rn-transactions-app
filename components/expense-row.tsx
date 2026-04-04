import { Alert, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Fonts } from '@/constants/theme';
import type { Transaction } from '@/db/schema';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { formatCurrency, formatShortDate, toDate } from '@/lib/budget';

type ExpenseRowProps = {
  expense: Transaction;
  onDelete?: (id: number) => void;
  index?: number;
  compact?: boolean;
};

export function ExpenseRow({ expense, onDelete, index = 0, compact = false }: ExpenseRowProps) {
  const { colors, isDark } = useBudgetTheme();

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
          paddingVertical: compact ? 12 : 15,
        },
      ]}>
      <View style={styles.copy}>
        <ThemedText type="defaultSemiBold" style={[styles.title, { color: colors.textPrimary }]}>
          {expense.title}
        </ThemedText>
        <ThemedText style={[styles.meta, { color: colors.textSecondary }]}>
          {expense.category} · {formatShortDate(toDate(expense.spentAt))}
        </ThemedText>
      </View>
      <View style={styles.trailing}>
        <ThemedText style={[styles.amount, { color: colors.textPrimary }]}>
          {formatCurrency(expense.amountCents)}
        </ThemedText>
        {onDelete ? (
          <Pressable
            onPress={() => {
              Alert.alert('Delete expense', 'Remove this expense from your history?', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: () => onDelete(expense.id) },
              ]);
            }}
            style={styles.deleteButton}
            accessibilityRole="button"
            accessibilityLabel={`Delete ${expense.title}`}>
            <ThemedText style={[styles.deleteText, { color: colors.danger }]}>Delete</ThemedText>
          </Pressable>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 14,
    paddingHorizontal: 16,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
  },
  copy: {
    flex: 1,
    gap: 4,
    justifyContent: 'center',
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: 18,
    lineHeight: 22,
  },
  meta: {
    fontSize: 12,
    lineHeight: 17,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  trailing: {
    alignItems: 'flex-end',
    gap: 6,
    justifyContent: 'center',
  },
  amount: {
    fontSize: 18,
    fontWeight: '700',
  },
  deleteButton: {
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: 8,
  },
  deleteText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
