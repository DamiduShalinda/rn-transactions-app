import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BottomSheet } from '@/components/bottom-sheet';
import { ThemedText } from '@/components/themed-text';
import { Fonts } from '@/constants/theme';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { parseCurrencyInput } from '@/lib/budget';

type BudgetTargetSheetProps = {
  isVisible: boolean;
  initialBudgetCents: number | null;
  onClose: () => void;
  onSubmit: (amountCents: number) => Promise<void>;
};

export function BudgetTargetSheet({
  isVisible,
  initialBudgetCents,
  onClose,
  onSubmit,
}: BudgetTargetSheetProps) {
  const { colors } = useBudgetTheme();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isVisible) {
      return;
    }

    setValue(initialBudgetCents ? String((initialBudgetCents / 100).toFixed(2)) : '');
    setError(null);
  }, [initialBudgetCents, isVisible]);

  async function handleSave() {
    const amountCents = parseCurrencyInput(value);

    if (!amountCents) {
      setError('Enter a monthly target amount to save.');
      return;
    }

    try {
      setIsSaving(true);
      setError(null);
      await onSubmit(amountCents);
      onClose();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to save the budget target.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <BottomSheet isVisible={isVisible} onClose={onClose}>
      <View style={styles.header}>
        <ThemedText type="title" style={[styles.title, { color: colors.textPrimary }]}>
          Monthly target
        </ThemedText>
        <ThemedText style={[styles.subtitle, { color: colors.textSecondary }]}>
          Set the number that should anchor this month. Everything else will read against it.
        </ThemedText>
      </View>

      <ThemedText style={[styles.label, { color: colors.textSecondary }]}>Budget amount</ThemedText>
      <BottomSheetTextInput
        value={value}
        onChangeText={(nextValue) => {
          setValue(nextValue);
          if (error) {
            setError(null);
          }
        }}
        autoFocus={isVisible}
        placeholder="1200.00"
        placeholderTextColor={colors.textMuted}
        keyboardType="decimal-pad"
        style={[styles.input, { backgroundColor: colors.surfaceRaised, borderColor: colors.border, color: colors.textPrimary }]}
      />

      {error ? <ThemedText style={[styles.error, { color: colors.danger }]}>{error}</ThemedText> : null}

      <View style={styles.actions}>
        <Pressable onPress={onClose} style={[styles.actionButton, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
          <ThemedText style={[styles.secondaryText, { color: colors.textPrimary }]}>Cancel</ThemedText>
        </Pressable>
        <Pressable
          onPress={handleSave}
          disabled={isSaving}
          style={[styles.actionButton, { backgroundColor: colors.accent }, isSaving && styles.buttonDisabled]}>
          <ThemedText style={styles.primaryText}>{isSaving ? 'Saving...' : 'Save target'}</ThemedText>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: { gap: 4, marginBottom: 16 },
  title: { fontFamily: Fonts.serif, fontSize: 30, lineHeight: 34 },
  subtitle: { lineHeight: 22 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 8 },
  input: {
    borderRadius: 18,
    borderWidth: 1,
    fontSize: 24,
    fontWeight: '700',
    minHeight: 56,
    paddingHorizontal: 16,
  },
  error: { marginBottom: 10, marginTop: 10 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 16 },
  actionButton: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 48,
  },
  primaryText: { color: '#FFFFFF', fontWeight: '700' },
  secondaryText: { fontWeight: '600' },
  buttonDisabled: { opacity: 0.55 },
});
