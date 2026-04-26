import type { TextStyle } from 'react-native';

import { Fonts } from '@/constants/theme';

export const typography = {
  body: {
    fontFamily: Fonts.rounded,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '500',
  } satisfies TextStyle,
  bodyStrong: {
    fontFamily: Fonts.rounded,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '600',
  } satisfies TextStyle,
  screenTitle: {
    fontFamily: Fonts.rounded,
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '700',
    letterSpacing: -0.6,
  } satisfies TextStyle,
  sheetTitle: {
    fontFamily: Fonts.rounded,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
    letterSpacing: -0.4,
  } satisfies TextStyle,
  sectionTitle: {
    fontFamily: Fonts.rounded,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700',
  } satisfies TextStyle,
  label: {
    fontFamily: Fonts.rounded,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
  } satisfies TextStyle,
  caption: {
    fontFamily: Fonts.rounded,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  } satisfies TextStyle,
  button: {
    fontFamily: Fonts.rounded,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '700',
  } satisfies TextStyle,
  amount: {
    fontFamily: Fonts.rounded,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
    letterSpacing: -0.2,
  } satisfies TextStyle,
  heroAmount: {
    fontFamily: Fonts.rounded,
    fontSize: 42,
    lineHeight: 48,
    fontWeight: '700',
    letterSpacing: -0.7,
  } satisfies TextStyle,
} as const;

export type TypographyVariant = keyof typeof typography;
