import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

import { useAppPreferences } from '@/components/app-preferences-provider';
import { Colors, Fonts, scaleValue } from '@/constants/theme';
import { useThemeColor } from '@/hooks/use-theme-color';

export type ThemedTextProps = TextProps & {
  lightColor?: string;
  darkColor?: string;
  type?: 'default' | 'title' | 'defaultSemiBold' | 'subtitle' | 'link';
};

export function ThemedText({
  style,
  lightColor,
  darkColor,
  type = 'default',
  ...rest
}: ThemedTextProps) {
  const color = useThemeColor({ light: lightColor, dark: darkColor }, 'text');
  const { textScale } = useAppPreferences();
  const providedStyle = StyleSheet.flatten(style) as TextStyle | undefined;

  const scaledStyle = providedStyle
    ? {
        ...providedStyle,
        fontSize: scaleValue(providedStyle.fontSize, textScale),
        lineHeight: scaleValue(providedStyle.lineHeight, textScale),
        letterSpacing: scaleValue(providedStyle.letterSpacing, textScale),
      }
    : undefined;

  const baseStyle =
    type === 'default'
      ? styles.default
      : type === 'title'
        ? styles.title
        : type === 'defaultSemiBold'
          ? styles.defaultSemiBold
          : type === 'subtitle'
            ? styles.subtitle
            : styles.link;

  const scaledBaseStyle: TextStyle = {
    ...baseStyle,
    fontSize: scaleValue(baseStyle.fontSize, textScale),
    lineHeight: scaleValue(('lineHeight' in baseStyle ? baseStyle.lineHeight : undefined) as number | undefined, textScale),
    letterSpacing: scaleValue((baseStyle as TextStyle).letterSpacing, textScale),
  };

  return (
    <Text
      style={[
        { color },
        scaledBaseStyle,
        scaledStyle,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  default: {
    fontFamily: Fonts.rounded,
    fontSize: 16,
    lineHeight: 24,
  },
  defaultSemiBold: {
    fontFamily: Fonts.rounded,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '600',
  },
  title: {
    fontFamily: Fonts.rounded,
    fontSize: 32,
    fontWeight: 'bold',
    lineHeight: 32,
  },
  subtitle: {
    fontFamily: Fonts.rounded,
    fontSize: 20,
    fontWeight: 'bold',
  },
  link: {
    fontFamily: Fonts.rounded,
    lineHeight: 30,
    fontSize: 16,
    color: Colors.light.tint,
  },
});
