import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { BottomSheetInput } from '@/components/ui/bottom-sheet-text-input';

type AmountInputProps = {
  value: string;
  onChangeText: (value: string) => void;
  currencyCode: string;
  autoFocus?: boolean;
};

export function AmountInput({ value, onChangeText, currencyCode, autoFocus }: AmountInputProps) {
  const { colors } = useBudgetTheme();

  return (
    <View style={[styles.wrap, { backgroundColor: colors.surfaceRaised }]}>
      <BottomSheetInput
        value={value}
        onChangeText={onChangeText}
        autoFocus={autoFocus}
        keyboardType="decimal-pad"
        placeholder="0.00"
        placeholderTextColor={colors.textMuted}
        style={[styles.input, { color: colors.textPrimary }]}
      />
      <ThemedText style={[styles.currency, { color: colors.textSecondary }]}>{currencyCode}</ThemedText>
      <View style={[styles.underline, { backgroundColor: colors.border }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    borderRadius: 20,
    flexDirection: 'row',
    gap: 10,
    minHeight: 84,
    paddingHorizontal: 20,
    position: 'relative',
  },
  input: {
    flex: 1,
    fontSize: 40,
    fontWeight: '700',
    letterSpacing: -0.8,
    textAlign: 'center',
  },
  currency: {
    fontSize: 16,
    fontWeight: '700',
  },
  underline: {
    bottom: 12,
    height: 1,
    left: 20,
    position: 'absolute',
    right: 20,
  },
});
