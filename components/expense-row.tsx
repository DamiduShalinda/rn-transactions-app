import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import type { Transaction } from '@/db/schema';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { useCurrencyFormatter } from '@/hooks/use-currency-formatter';
import { getCategoryColor, withAlpha } from '@/lib/category-colors';
import { IconSymbol } from './ui/icon-symbol';

type ExpenseRowProps = {
  expense: Transaction;
  index?: number;
  onPress?: () => void;
  isFirst?: boolean;
  isLast?: boolean;
  compact?: boolean;
};

function getScopeLabel(scope: Transaction['scope']) {
  if (scope === 'shared') return 'SHARED';
  if (scope === 'hers') return 'HERS';
  return 'MINE';
}

export function ExpenseRow({ expense, onPress, isFirst = false, isLast = false, compact = false }: ExpenseRowProps) {
  const { colors, isDark } = useBudgetTheme();
  const isIOS = Platform.OS === 'ios';
  const { currencyCode } = useCurrencyFormatter();
  const categoryTint = getCategoryColor(expense.category);
  const isUnpaid = expense.paymentStatus === 'unpaid';
  const amountLabel = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(expense.amountCents / 100);
  const accessibilityLabel = `Open transaction ${expense.category} ${expense.title}`;
  const radius = isIOS ? 14 : 18;
  const surface = isDark ? colors.surfaceRaised : colors.surface;
  const metaColor = isUnpaid ? colors.danger : colors.textMuted;

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={onPress ? accessibilityLabel : undefined}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: pressed ? withAlpha(colors.textPrimary, isDark ? 0.08 : 0.05) : surface,
          borderTopLeftRadius: isFirst ? radius : 0,
          borderTopRightRadius: isFirst ? radius : 0,
          borderBottomLeftRadius: isLast ? radius : 0,
          borderBottomRightRadius: isLast ? radius : 0,
          paddingHorizontal: compact ? 12 : 14,
          paddingVertical: compact ? 10 : 12,
        },
      ]}>
      <View style={[styles.leftAccent, { backgroundColor: withAlpha(categoryTint, isUnpaid ? 0.9 : 0.6) }]} />

      <View style={styles.rowMain}>
        <View style={styles.leading}>
          <View style={[styles.statusDot, { backgroundColor: isUnpaid ? colors.danger : categoryTint }]} />
          <View style={styles.copyBlock}>
            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
              style={[styles.titleText, compact && styles.titleTextCompact, { color: colors.textPrimary }]}>
              {expense.title || expense.category}
            </Text>
            <View style={styles.metaRow}>
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                style={[styles.metaText, compact && styles.metaTextCompact, { color: colors.textSecondary }]}>
                {expense.category}
              </Text>
              <Text style={[styles.metaDivider, { color: colors.textMuted }]}>•</Text>
              <Text style={[styles.metaTag, { color: colors.textSecondary }]}>{getScopeLabel(expense.scope)}</Text>
              <Text style={[styles.metaDivider, { color: colors.textMuted }]}>•</Text>
              <Text style={[styles.metaTag, { color: metaColor }]}>{isUnpaid ? 'UNPAID' : 'PAID'}</Text>
            </View>
          </View>
        </View>

        <View style={styles.trailing}>
          <View style={styles.amountBlock}>
            <Text style={[styles.amount, compact && styles.amountCompact, { color: colors.textPrimary }]}>{amountLabel}</Text>
            <Text style={[styles.currencyText, { color: colors.textSecondary }]}>{currencyCode}</Text>
          </View>
          {onPress
            ? (
              isIOS
                ? <IconSymbol name="chevron.right" size={14} color={colors.textMuted} />
                : <MaterialIcons name="chevron-right" size={18} color={colors.textMuted} />
            )
            : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    overflow: 'hidden',
    position: 'relative',
  },
  leftAccent: {
    bottom: 8,
    borderRadius: 999,
    left: 0,
    position: 'absolute',
    top: 8,
    width: 3,
  },
  rowMain: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
  },
  leading: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 10,
    minWidth: 0,
  },
  statusDot: {
    borderRadius: 999,
    height: 8,
    width: 8,
  },
  copyBlock: {
    flex: 1,
    gap: 3,
    minWidth: 0,
  },
  titleText: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 20,
  },
  titleTextCompact: {
    fontSize: 15,
    lineHeight: 18,
  },
  metaRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  metaText: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '500',
    maxWidth: 130,
  },
  metaTextCompact: {
    fontSize: 12,
  },
  metaDivider: {
    fontSize: 12,
    lineHeight: 14,
  },
  metaTag: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  trailing: {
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
    letterSpacing: -0.3,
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
