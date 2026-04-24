import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useBudgetTheme } from '@/hooks/use-budget-theme';

type FilterChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
};

export function FilterChip({ label, selected, onPress }: FilterChipProps) {
  const { colors } = useBudgetTheme();

  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.mint : colors.surface,
          borderColor: selected ? colors.accentStrong : colors.border,
        },
      ]}>
      <ThemedText style={[styles.label, { color: selected ? colors.textPrimary : colors.textSecondary }]}>{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
  },
});
