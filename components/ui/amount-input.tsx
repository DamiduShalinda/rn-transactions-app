import { TextInput, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useBudgetTheme } from '@/hooks/use-budget-theme';

type AmountInputProps = {
  value: string;
  onChangeText: (value: string) => void;
  currencyCode: string;
  autoFocus?: boolean;
};

export function AmountInput({ value, onChangeText, currencyCode, autoFocus }: AmountInputProps) {
  const { colors } = useBudgetTheme();

  return (
    <View style={[styles.wrap, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}> 
      <TextInput
        value={value}
        onChangeText={onChangeText}
        autoFocus={autoFocus}
        keyboardType="decimal-pad"
        placeholder="0.00"
        placeholderTextColor={colors.textMuted}
        style={[styles.input, { color: colors.textPrimary }]}
      />
      <ThemedText style={[styles.currency, { color: colors.textSecondary }]}>{currencyCode}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    minHeight: 84,
    paddingHorizontal: 18,
  },
  input: {
    flex: 1,
    fontSize: 42,
    fontWeight: '700',
    letterSpacing: -0.8,
  },
  currency: {
    fontSize: 16,
    fontWeight: '700',
  },
});
