import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';

import { useAppPreferences } from '@/components/app-preferences-provider';
import { Colors, RobotoFonts, scaleValue } from '@/constants/theme';
import { typography, type TypographyVariant } from '@/constants/typography';
import { useThemeColor } from '@/hooks/use-theme-color';

export type ThemedTextProps = TextProps & {
  lightColor?: string;
  darkColor?: string;
  type?: TypographyVariant | 'title' | 'default' | 'defaultSemiBold' | 'subtitle' | 'link';
};

function resolveRobotoFontFamily(weight: TextStyle['fontWeight']) {
  if (weight === undefined) {
    return RobotoFonts.regular;
  }

  const parsed = typeof weight === 'string' ? Number.parseInt(weight, 10) : weight;
  const numericWeight = typeof parsed === 'number' && Number.isFinite(parsed)
    ? parsed
    : weight === 'bold'
      ? 700
      : weight === 'normal'
        ? 400
        : 400;

  if (numericWeight >= 700) {
    return RobotoFonts.bold;
  }
  if (numericWeight >= 500) {
    return RobotoFonts.medium;
  }
  return RobotoFonts.regular;
}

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

  const normalizedType: TypographyVariant =
    type === 'default'
      ? 'body'
      : type === 'defaultSemiBold'
        ? 'bodyStrong'
        : type === 'title'
          ? 'screenTitle'
          : type === 'subtitle'
            ? 'sectionTitle'
            : type === 'link'
              ? 'body'
              : type;
  const baseStyle = typography[normalizedType] as TextStyle;

  const scaledBaseStyle: TextStyle = {
    ...baseStyle,
    fontSize: scaleValue(baseStyle.fontSize, textScale),
    lineHeight: scaleValue(baseStyle.lineHeight, textScale),
    letterSpacing: scaleValue(baseStyle.letterSpacing, textScale),
  };
  const resolvedFontFamily = resolveRobotoFontFamily(scaledStyle?.fontWeight ?? scaledBaseStyle.fontWeight);

  return (
    <Text
      style={[
        { color },
        scaledBaseStyle,
        type === 'link' ? styles.link : null,
        scaledStyle,
        { fontFamily: resolvedFontFamily },
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  link: {
    color: Colors.light.tint,
  },
});
