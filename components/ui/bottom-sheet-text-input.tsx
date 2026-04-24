import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import type { ComponentProps } from 'react';
import { StyleSheet, type StyleProp, type TextStyle } from 'react-native';

import { useBudgetTheme } from '@/hooks/use-budget-theme';

type Props = ComponentProps<typeof BottomSheetTextInput> & {
  style?: StyleProp<TextStyle>;
};

export function BottomSheetInput({ style, placeholderTextColor, ...props }: Props) {
  const { colors } = useBudgetTheme();

  return (
    <BottomSheetTextInput
      {...props}
      placeholderTextColor={placeholderTextColor ?? colors.textMuted}
      style={[styles.base, { color: colors.textPrimary }, style]}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    fontSize: 16,
    minHeight: 50,
    paddingHorizontal: 12,
  },
});
