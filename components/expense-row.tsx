import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, ReduceMotion } from 'react-native-reanimated';

import type { Transaction } from '@/db/schema';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { useCurrencyFormatter } from '@/hooks/use-currency-formatter';
import { getCategoryColor, withAlpha } from '@/lib/category-colors';

type ExpenseRowProps = {
  expense: Transaction;
  index?: number;
  onPress?: () => void;
  isFirst?: boolean;
  isLast?: boolean;
  compact?: boolean;
};

export function ExpenseRow({ expense, index = 0, onPress, isFirst = false, isLast = false, compact = false }: ExpenseRowProps) {
  const { colors, isDark } = useBudgetTheme();
  const { currencyCode } = useCurrencyFormatter();
  const categoryTint = getCategoryColor(expense.category);
  const isUnpaid = expense.paymentStatus === 'unpaid';
  const scopeLabel = expense.scope === 'shared' ? 'Shared' : expense.scope === 'hers' ? 'Hers' : 'Mine';
  const iconName = expense.paymentStatus === 'unpaid' ? 'hourglass-empty' : 'check';
  const iconBackground = withAlpha(categoryTint, isDark ? 0.18 : 0.12);
  const iconBorder = withAlpha(categoryTint, isDark ? 0.3 : 0.22);
  const amountLabel = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(expense.amountCents / 100);
  const accessibilityLabel = `Open transaction ${expense.category} ${expense.title}`;

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={onPress ? accessibilityLabel : undefined}>
      <Animated.View
        entering={FadeInDown.delay(index * 28).duration(220).reduceMotion(ReduceMotion.System)}
        style={[
          styles.row,
          {
            backgroundColor: isDark ? colors.surfaceRaised : colors.surface,
            paddingHorizontal: compact ? 12 : 14,
            paddingVertical: compact ? 11 : 14,
            borderTopLeftRadius: isFirst ? 22 : 0,
            borderTopRightRadius: isFirst ? 22 : 0,
            borderBottomLeftRadius: isLast ? 22 : 0,
            borderBottomRightRadius: isLast ? 22 : 0,
          },
        ]}>
        <View style={styles.rowTop}>
          <View style={styles.leadingCluster}>
            <View
              style={[
                styles.leadingIcon,
                {
                  height: compact ? 30 : 34,
                  width: compact ? 30 : 34,
                  backgroundColor: iconBackground,
                  borderColor: iconBorder,
                  shadowColor: categoryTint,
                },
              ]}>
              <MaterialIcons name={iconName} size={18} color={categoryTint} />
            </View>

            <View style={styles.copyBlock}>
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                style={[styles.categoryText, compact && styles.categoryTextCompact, { color: colors.textPrimary }]}>
                {expense.category}
              </Text>
              <View style={styles.descriptionRow}>
                <MaterialIcons name="subject" size={compact ? 12 : 13} color={colors.textMuted} />
                <Text
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  style={[styles.descriptionText, compact && styles.descriptionTextCompact, { color: colors.textSecondary }]}>
                  {expense.title}
                </Text>
                {isUnpaid ? (
                  <View style={[styles.statusPill, { backgroundColor: withAlpha(categoryTint, isDark ? 0.2 : 0.12) }]}>
                    <View style={[styles.statusDot, { backgroundColor: categoryTint }]} />
                    <Text style={[styles.statusPillText, { color: categoryTint }]}>Unpaid</Text>
                  </View>
                ) : null}
                <View style={[styles.scopePill, { backgroundColor: withAlpha(colors.textMuted, isDark ? 0.16 : 0.08) }]}>
                  <Text style={[styles.scopePillText, { color: colors.textSecondary }]}>{scopeLabel}</Text>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.trailingCluster}>
            <View style={styles.amountBlock}>
              <Text style={[styles.amount, compact && styles.amountCompact, { color: colors.textPrimary }]}>
                {amountLabel}
              </Text>
              <Text style={[styles.currencyText, { color: colors.textSecondary }]}>{currencyCode}</Text>
            </View>
            {onPress ? <MaterialIcons name="chevron-right" size={compact ? 18 : 20} color={colors.textMuted} /> : null}
          </View>
        </View>

      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    overflow: 'hidden',
    paddingHorizontal: 14,
    paddingVertical: 14,
    position: 'relative',
  },
  rowTop: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
  },
  leadingCluster: {
    flex: 1,
    flexDirection: 'row',
    gap: 12,
    minWidth: 0,
  },
  leadingIcon: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    height: 32,
    justifyContent: 'center',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    width: 32,
  },
  copyBlock: {
    flex: 1,
    gap: 3,
    minWidth: 0,
  },
  categoryText: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 16,
  },
  categoryTextCompact: {
    fontSize: 15,
  },
  descriptionRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  descriptionText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 19,
  },
  descriptionTextCompact: {
    fontSize: 13,
    lineHeight: 17,
  },
  statusPill: {
    alignItems: 'center',
    borderRadius: 999,
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  statusDot: {
    borderRadius: 999,
    height: 6,
    width: 6,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.2,
    textTransform: 'uppercase',
  },
  scopePill: {
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  scopePillText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.2,
    textTransform: 'uppercase',
  },
  trailingCluster: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 2,
  },
  amountBlock: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    gap: 6,
  },
  amount: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
    lineHeight: 22,
  },
  amountCompact: {
    fontSize: 18,
    lineHeight: 20,
  },
  currencyText: {
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 16,
    marginBottom: 1,
  },
});
