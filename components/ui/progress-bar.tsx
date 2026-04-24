import { StyleSheet, View } from 'react-native';

import { useBudgetTheme } from '@/hooks/use-budget-theme';

type ProgressBarProps = {
  value: number;
  tone?: 'safe' | 'near' | 'over';
};

export function ProgressBar({ value, tone = 'safe' }: ProgressBarProps) {
  const { colors } = useBudgetTheme();
  const clamped = Math.max(0, Math.min(value, 1));

  const fillColor = tone === 'over' ? colors.budgetOver : tone === 'near' ? colors.budgetNear : colors.budgetSafe;

  return (
    <View style={[styles.track, { backgroundColor: colors.surfaceMuted }]}> 
      <View style={[styles.fill, { width: `${clamped * 100}%`, backgroundColor: fillColor }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    borderRadius: 999,
    height: 10,
    overflow: 'hidden',
  },
  fill: {
    borderRadius: 999,
    height: '100%',
  },
});
