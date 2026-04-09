/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import { Platform } from 'react-native';

import { themeTokens } from '@/constants/budget';
import type { CurrencyCode, TextScale, ThemeMode } from '@/db/schema';

export const Colors = {
  light: {
    text: themeTokens.light.textPrimary,
    background: themeTokens.light.background,
    tint: themeTokens.light.accent,
    icon: themeTokens.light.textSecondary,
    tabIconDefault: '#9CA3AF',
    tabIconSelected: themeTokens.light.accent,
  },
  dark: {
    text: themeTokens.dark.textPrimary,
    background: themeTokens.dark.background,
    tint: themeTokens.dark.accent,
    icon: themeTokens.dark.textSecondary,
    tabIconDefault: '#6B7280',
    tabIconSelected: themeTokens.dark.accent,
  },
};

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});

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
  smaller: 0.5,
  small: 0.75,
  medium: 0.85,
  large: 1.1,
  larger: 1.25,
};

export function scaleValue(value: number | undefined, textScale: TextScale) {
  if (typeof value !== 'number') {
    return value;
  }

  return Math.round(value * textScaleFactors[textScale]);
}
