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
    variant === 'primary' ? colors.primaryButton : variant === 'secondary' ? colors.surface : 'transparent';
  const borderColor = variant === 'ghost' ? 'transparent' : variant === 'primary' ? colors.primaryButton : colors.border;
  const textColor =
    variant === 'primary' ? colors.white : variant === 'ghost' ? colors.primaryButton : colors.textPrimary;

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
      <ThemedText type="button" style={[styles.label, { color: textColor }]}>{label}</ThemedText>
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
    letterSpacing: -0.2,
  },
});
