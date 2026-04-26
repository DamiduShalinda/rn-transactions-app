import { Platform } from 'react-native';

import { themeTokens } from '@/constants/budget';
import type { CurrencyCode, TextScale, ThemeMode } from '@/db/schema';

export const Colors = {
  light: {
    text: themeTokens.light.textPrimary,
    background: themeTokens.light.background,
    tint: themeTokens.light.accent,
    icon: themeTokens.light.textSecondary,
    tabIconDefault: '#7A8B7E',
    tabIconSelected: themeTokens.light.accent,
  },
  dark: {
    text: themeTokens.dark.textPrimary,
    background: themeTokens.dark.background,
    tint: themeTokens.dark.accent,
    icon: themeTokens.dark.textSecondary,
    tabIconDefault: '#7B8D80',
    tabIconSelected: themeTokens.dark.accent,
  },
};

export const Fonts = Platform.select({
  ios: {
    sans: 'Roboto_400Regular',
    serif: 'Roboto_400Regular',
    rounded: 'Roboto_400Regular',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'Roboto_400Regular',
    serif: 'Roboto_400Regular',
    rounded: 'Roboto_400Regular',
    mono: 'monospace',
  },
  web: {
    sans: "'Roboto', 'Segoe UI', sans-serif",
    serif: "'Roboto', 'Segoe UI', sans-serif",
    rounded: "'Roboto', 'Segoe UI', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  },
});

export const RobotoFonts = {
  regular: 'Roboto_400Regular',
  medium: 'Roboto_500Medium',
  bold: 'Roboto_700Bold',
} as const;

export const textScaleLabels: Record<TextScale, string> = {
  smaller: 'Smaller',
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
  larger: 'Larger',
};

export const currencyLabels: Record<CurrencyCode, string> = {
  LKR: 'LKR',
  USD: 'USD',
  EUR: 'EUR',
  GBP: 'GBP',
  INR: 'INR',
};

export const themeModeLabels: Record<ThemeMode, string> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
};

const textScaleFactors: Record<TextScale, number> = {
  smaller: 0.88,
  small: 0.95,
  medium: 1,
  large: 1.1,
  larger: 1.2,
};

export function scaleValue(value: number | undefined, textScale: TextScale) {
  if (typeof value !== 'number') {
    return value;
  }

  return Math.round(value * textScaleFactors[textScale]);
}
