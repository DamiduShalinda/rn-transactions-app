import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BottomSheet } from '@/components/bottom-sheet';
import { ThemedText } from '@/components/themed-text';
import { Fonts } from '@/constants/theme';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { formatInputFromCents, formatShortDate, parseCurrencyInput } from '@/lib/budget';

type ExpenseSheetProps = {
  isVisible: boolean;
  categories: string[];
  onClose: () => void;
  onSubmit: (input: {
    title: string;
    amountCents: number;
    category: string;
    spentAt: Date;
  }) => Promise<void>;
};

export function ExpenseSheet({ isVisible, categories, onClose, onSubmit }: ExpenseSheetProps) {
  const { colors } = useBudgetTheme();
  const [amount, setAmount] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Food');
  const [datePreset, setDatePreset] = useState<'today' | 'yesterday'>('today');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const visibleCategories = useMemo(() => categories.slice(0, 8), [categories]);

  useEffect(() => {
    if (!isVisible) {
      return;
    }

    if (!visibleCategories.includes(category)) {
      setCategory(visibleCategories[0] ?? 'Other');
    }
  }, [category, isVisible, visibleCategories]);

  function resetForm() {
    setAmount('');
    setTitle('');
    setCategory(visibleCategories[0] ?? 'Other');
    setDatePreset('today');
    setError(null);
  }

  async function handleSave() {
    const amountCents = parseCurrencyInput(amount);
    const trimmedTitle = title.trim();

    if (!amountCents) {
      setError('Enter an amount to save this expense.');
      return;
    }

    if (!trimmedTitle) {
      setError('Add a short note so this expense is recognizable later.');
      return;
    }

    try {
      setIsSaving(true);
      setError(null);
      const spentAt = new Date();
      if (datePreset === 'yesterday') {
        spentAt.setDate(spentAt.getDate() - 1);
      }

      console.log('[expense-sheet] submit start', {
        title: trimmedTitle,
        amountCents,
        category,
        spentAt: spentAt.toISOString(),
      });
      await onSubmit({ title: trimmedTitle, amountCents, category, spentAt });
      console.log('[expense-sheet] submit resolved, closing sheet');
      resetForm();
      onClose();
    } catch (submitError) {
      console.log('[expense-sheet] submit failed', submitError);
      setError(submitError instanceof Error ? submitError.message : 'Unable to save this expense.');
    } finally {
      setIsSaving(false);
    }
  }

  function handleClose() {
    console.log('[expense-sheet] close requested');
    resetForm();
    onClose();
  }

  const selectedDate = new Date();
  if (datePreset === 'yesterday') {
    selectedDate.setDate(selectedDate.getDate() - 1);
  }

  return (
    <BottomSheet isVisible={isVisible} onClose={handleClose}>
      <View style={styles.header}>
        <ThemedText type="title" style={[styles.title, { color: colors.textPrimary }]}>
          New entry
        </ThemedText>
        <ThemedText style={[styles.subtitle, { color: colors.textSecondary }]}>
          Capture the spend, add a short memory, and let the day stay legible.
        </ThemedText>
      </View>

      <View style={styles.fieldBlock}>
        <ThemedText style={[styles.label, { color: colors.textSecondary }]}>Amount</ThemedText>
        <BottomSheetTextInput
          value={amount}
          onChangeText={(value) => {
            setAmount(value);
            if (error) {
              setError(null);
            }
          }}
          autoFocus={isVisible}
          placeholder="0.00"
          placeholderTextColor={colors.textMuted}
          keyboardType="decimal-pad"
          style={[styles.amountInput, { backgroundColor: colors.surfaceRaised, borderColor: colors.border, color: colors.textPrimary }]}
          accessibilityLabel="Expense amount"
        />
        <ThemedText style={[styles.helper, { color: colors.textMuted }]}>
          {amount ? formatInputFromCents(parseCurrencyInput(amount)) : 'Use dollars and cents.'}
        </ThemedText>
      </View>

      <View style={styles.compactRow}>
        <View style={[styles.fieldBlock, styles.noteField]}>
          <ThemedText style={[styles.label, { color: colors.textSecondary }]}>Note</ThemedText>
          <BottomSheetTextInput
            value={title}
            onChangeText={(value) => {
              setTitle(value);
              if (error) {
                setError(null);
              }
            }}
            placeholder="Coffee, rent, taxi..."
            placeholderTextColor={colors.textMuted}
            style={[styles.textInput, { backgroundColor: colors.surfaceRaised, borderColor: colors.border, color: colors.textPrimary }]}
            maxLength={48}
            accessibilityLabel="Expense note"
          />
        </View>

        <View style={[styles.fieldBlock, styles.dateField]}>
          <ThemedText style={[styles.label, { color: colors.textSecondary }]}>Date</ThemedText>
          <View style={styles.dateOptions}>
            {(['today', 'yesterday'] as const).map((option) => (
              <Pressable
                key={option}
                onPress={() => setDatePreset(option)}
                style={[
                  styles.dateOption,
                  {
                    backgroundColor: colors.surfaceRaised,
                    borderColor: colors.border,
                  },
                  datePreset === option && { backgroundColor: colors.surfaceMuted, borderColor: colors.accent },
                ]}>
                <ThemedText style={{ color: datePreset === option ? colors.accentStrong : colors.textSecondary }}>
                  {option === 'today' ? 'Today' : 'Yesterday'}
                </ThemedText>
              </Pressable>
            ))}
          </View>
          <ThemedText style={[styles.helper, { color: colors.textMuted }]}>{formatShortDate(selectedDate)}</ThemedText>
        </View>
      </View>

      <View style={styles.fieldBlock}>
        <View style={styles.categoryHeader}>
          <ThemedText style={[styles.label, { color: colors.textSecondary }]}>Category</ThemedText>
          <View style={styles.categoryHint}>
            <MaterialIcons name="tune" size={14} color={colors.textMuted} />
            <ThemedText style={[styles.hintText, { color: colors.textMuted }]}>Customize in Library</ThemedText>
          </View>
        </View>
        <View style={styles.chips}>
          {visibleCategories.map((item) => (
            <Pressable
              key={item}
              onPress={() => setCategory(item)}
              style={[
                styles.chip,
                { backgroundColor: colors.surfaceRaised, borderColor: colors.border },
                category === item && { backgroundColor: colors.surfaceMuted, borderColor: colors.accent },
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: category === item }}>
              <ThemedText style={{ color: category === item ? colors.accentStrong : colors.textSecondary }}>
                {item}
              </ThemedText>
            </Pressable>
          ))}
        </View>
      </View>

      {error ? <ThemedText style={[styles.error, { color: colors.danger }]}>{error}</ThemedText> : null}

      <View style={styles.actions}>
        <Pressable onPress={handleClose} style={[styles.actionButton, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
          <ThemedText style={[styles.secondaryButtonText, { color: colors.textPrimary }]}>Cancel</ThemedText>
        </Pressable>
        <Pressable
          onPress={handleSave}
          disabled={isSaving}
          style={[styles.actionButton, { backgroundColor: colors.accent }, isSaving && styles.buttonDisabled]}>
          <ThemedText style={styles.primaryButtonText}>{isSaving ? 'Saving...' : 'Save entry'}</ThemedText>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: { gap: 4, marginBottom: 14 },
  title: { fontFamily: Fonts.serif, fontSize: 30, lineHeight: 34 },
  subtitle: { lineHeight: 22 },
  fieldBlock: { gap: 8, marginBottom: 14 },
  compactRow: { flexDirection: 'row', gap: 12 },
  noteField: { flex: 1.3 },
  dateField: { flex: 1 },
  label: { fontSize: 13, fontWeight: '600', letterSpacing: 0.3 },
  amountInput: {
    borderRadius: 18,
    borderWidth: 1,
    fontSize: 30,
    fontWeight: '700',
    minHeight: 62,
    paddingHorizontal: 16,
  },
  helper: { fontSize: 12 },
  textInput: {
    borderRadius: 16,
    borderWidth: 1,
    fontSize: 15,
    minHeight: 48,
    paddingHorizontal: 14,
  },
  dateOptions: { flexDirection: 'row', gap: 8 },
  dateOption: {
    borderRadius: 999,
    borderWidth: 1,
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  categoryHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  categoryHint: { alignItems: 'center', flexDirection: 'row', gap: 4 },
  hintText: { fontSize: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  error: { marginBottom: 12 },
  actions: { flexDirection: 'row', gap: 12, paddingTop: 2 },
  actionButton: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 14,
  },
  primaryButtonText: { color: '#FFFFFF', fontWeight: '700' },
  secondaryButtonText: { fontWeight: '600' },
  buttonDisabled: { opacity: 0.55 },
});
