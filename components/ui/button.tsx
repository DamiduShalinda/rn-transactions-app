import { Pressable, StyleSheet, ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useBudgetTheme } from '@/hooks/use-budget-theme';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost';
  disabled?: boolean;
  style?: ViewStyle;
};

export function Button({ label, onPress, variant = 'primary', disabled = false, style }: ButtonProps) {
  const { colors } = useBudgetTheme();

  const backgroundColor =
    variant === 'primary' ? colors.accentStrong : variant === 'secondary' ? colors.surface : 'transparent';
  const borderColor = variant === 'ghost' ? 'transparent' : variant === 'primary' ? colors.accentStrong : colors.border;
  const textColor =
    variant === 'primary' ? colors.white : variant === 'ghost' ? colors.accentStrong : colors.textPrimary;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[
        styles.base,
        {
          backgroundColor,
          borderColor,
          opacity: disabled ? 0.55 : 1,
        },
        style,
      ]}>
      <ThemedText style={[styles.label, { color: textColor }]}>{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 52,
    paddingHorizontal: 18,
  },
  label: {
    fontSize: 17,
    fontWeight: '700',
  },
});
