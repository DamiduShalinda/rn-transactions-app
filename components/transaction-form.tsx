import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useMemo, useRef, useState, type ComponentProps } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppPreferences } from '@/components/app-preferences-provider';
import { ThemedText } from '@/components/themed-text';
import { scaleValue } from '@/constants/theme';
import type { ExpenseInput } from '@/db';
import type { PaymentStatus, TransactionType } from '@/db/schema';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { formatInputFromCents, formatShortDate, parseCurrencyInput } from '@/lib/budget';
import { getCategoryColor, withAlpha } from '@/lib/category-colors';

type TransactionFormProps = {
  categories: string[];
  onCancel?: () => void;
  onSubmit: (input: Required<Pick<ExpenseInput, 'title' | 'amountCents' | 'category' | 'spentAt'>> & {
    type: TransactionType;
    paymentStatus: PaymentStatus;
  }) => Promise<void>;
};

type DatePreset = 'today' | 'yesterday' | 'custom';
type PickerMode = 'date' | 'time';
type MaterialIconName = ComponentProps<typeof MaterialIcons>['name'];

function formatCustomDateLabel(date: Date) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function TransactionForm({ categories, onSubmit }: TransactionFormProps) {
  const { colors } = useBudgetTheme();
  const { textScale } = useAppPreferences();
  const insets = useSafeAreaInsets();
  const [amount, setAmount] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Food');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('paid');
  const [datePreset, setDatePreset] = useState<DatePreset>('today');
  const [customDate, setCustomDate] = useState<Date | null>(null);
  const [isPickerVisible, setIsPickerVisible] = useState(false);
  const [pickerMode, setPickerMode] = useState<PickerMode>('date');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);

  const visibleCategories = useMemo(() => categories.slice(0, 8), [categories]);
  const selectedCategory = visibleCategories.includes(category) ? category : (visibleCategories[0] ?? 'Other');
  const amountInputStyle = {
    fontSize: scaleValue(58, textScale),
    lineHeight: scaleValue(64, textScale),
    minHeight: scaleValue(82, textScale),
  };
  const noteInputStyle = {
    fontSize: scaleValue(16, textScale),
    minHeight: scaleValue(48, textScale),
  };

  const selectedDate = useMemo(() => {
    if (datePreset === 'custom') {
      return customDate;
    }

    const nextDate = new Date();
    if (datePreset === 'yesterday') {
      nextDate.setDate(nextDate.getDate() - 1);
    }

    return nextDate;
  }, [customDate, datePreset]);

  const dateHelperText =
    datePreset === 'custom'
      ? customDate
        ? formatCustomDateLabel(customDate)
        : 'Choose a date and time'
      : formatShortDate(selectedDate ?? new Date());
  const customLabel = customDate ? formatCustomDateLabel(customDate) : 'Custom';
  const paymentOptions: { value: PaymentStatus; icon: MaterialIconName; label: string }[] = [
    { value: 'paid', icon: 'task-alt', label: 'Paid' },
    { value: 'unpaid', icon: 'hourglass-empty', label: 'Unpaid' },
  ];

  function openAndroidDateTimePicker(value: Date) {
    DateTimePickerAndroid.open({
      mode: 'date',
      value,
      onChange: (event, pickedDate) => {
        if (event.type !== 'set' || !pickedDate) {
          return;
        }

        const dateWithTime = new Date(pickedDate);
        dateWithTime.setHours(value.getHours(), value.getMinutes(), value.getSeconds(), value.getMilliseconds());

        DateTimePickerAndroid.open({
          mode: 'time',
          value: dateWithTime,
          is24Hour: false,
          onChange: (timeEvent, pickedTime) => {
            if (timeEvent.type !== 'set' || !pickedTime) {
              return;
            }

            const nextDate = new Date(dateWithTime);
            nextDate.setHours(
              pickedTime.getHours(),
              pickedTime.getMinutes(),
              pickedTime.getSeconds(),
              pickedTime.getMilliseconds(),
            );
            setCustomDate(nextDate);
          },
        });
      },
    });
  }

  function handleCustomPress() {
    setDatePreset('custom');
    if (error) {
      setError(null);
    }

    const initialDate = customDate ?? new Date();
    if (Platform.OS === 'android') {
      openAndroidDateTimePicker(initialDate);
      return;
    }

    setPickerMode('date');
    setIsPickerVisible(true);
  }

  function handleIosPickerChange(event: DateTimePickerEvent, pickedDate?: Date) {
    if (event.type === 'dismissed') {
      setIsPickerVisible(false);
      setPickerMode('date');
      return;
    }

    if (!pickedDate) {
      return;
    }

    if (pickerMode === 'date') {
      const baseTime = customDate ?? new Date();
      const nextDate = new Date(pickedDate);
      nextDate.setHours(baseTime.getHours(), baseTime.getMinutes(), baseTime.getSeconds(), baseTime.getMilliseconds());
      setCustomDate(nextDate);
      setPickerMode('time');
      return;
    }

    const baseDate = customDate ?? new Date();
    const nextDate = new Date(baseDate);
    nextDate.setHours(
      pickedDate.getHours(),
      pickedDate.getMinutes(),
      pickedDate.getSeconds(),
      pickedDate.getMilliseconds(),
    );
    setCustomDate(nextDate);
    setIsPickerVisible(false);
    setPickerMode('date');
  }

  async function handleSave() {
    const amountCents = parseCurrencyInput(amount);
    const trimmedTitle = title.trim();

    if (!amountCents) {
      setError('Enter an amount.');
      return;
    }

    if (datePreset === 'custom' && !customDate) {
      setError('Choose a date and time.');
      return;
    }

    setIsSaving(true);
    setError(null);

    let spentAt = new Date();
    if (datePreset === 'custom' && customDate) {
      spentAt = customDate;
    } else if (datePreset === 'yesterday') {
      spentAt.setDate(spentAt.getDate() - 1);
    }

    try {
      const transactionType: TransactionType = paymentStatus === 'unpaid' ? 'loan' : 'expense';

      await onSubmit({
        title: trimmedTitle || selectedCategory,
        amountCents,
        category: selectedCategory,
        spentAt,
        type: transactionType,
        paymentStatus,
      });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to save transaction.');
      setIsSaving(false);
    }
  }

  return (
    <View style={styles.container}>
      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={[styles.content, { paddingBottom: 24 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.amountBlock}>
          <TextInput
            value={amount}
            onChangeText={(value) => {
              setAmount(value);
              if (error) setError(null);
            }}
            autoFocus
            placeholder="0.00"
            placeholderTextColor={colors.textMuted}
            keyboardType="decimal-pad"
            style={[styles.amountInput, amountInputStyle, { color: colors.textPrimary }]}
            accessibilityLabel="Expense amount"
            textAlign="center"
          />
          <ThemedText style={[styles.currencyLabel, { color: colors.textSecondary }]}>
            {amount ? formatInputFromCents(parseCurrencyInput(amount)) : 'LKR'}
          </ThemedText>
        </View>

        <View style={styles.controlRow}>
          <View style={[styles.controlPanel, { borderBottomColor: withAlpha(colors.textMuted, 0.12) }]}>
            <ThemedText style={[styles.sectionLabel, { color: colors.textMuted }]}>Status</ThemedText>
            <View style={styles.inlineOptions}>
              {paymentOptions.map((option) => {
                const isSelected = paymentStatus === option.value;

                return (
                  <Pressable
                    key={option.value}
                    onPress={() => setPaymentStatus(option.value)}
                    style={styles.inlineOption}
                    accessibilityRole="button"
                    accessibilityLabel={option.label}
                    accessibilityState={{ selected: isSelected }}
                  >
                    <ThemedText style={[styles.inlineOptionText, { color: isSelected ? colors.accentStrong : colors.textSecondary }]}>
                      {option.label}
                    </ThemedText>
                    <View
                      style={[
                        styles.inlineUnderline,
                        { backgroundColor: isSelected ? colors.accentStrong : 'transparent' },
                      ]}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.controlPanel, { borderBottomColor: withAlpha(colors.textMuted, 0.12) }]}>
            <View style={styles.dateHeader}>
              <ThemedText style={[styles.sectionLabel, { color: colors.textMuted }]}>Date</ThemedText>
              <ThemedText style={[styles.dateSummary, { color: colors.textSecondary }]}>{dateHelperText}</ThemedText>
            </View>
            <View style={styles.dateChips}>
              {(['today', 'yesterday', 'custom'] as const).map((option) => {
                const isSelected = datePreset === option;

                return (
                  <Pressable
                    key={option}
                    onPress={() => {
                      if (option === 'custom') {
                        handleCustomPress();
                        return;
                      }

                      setDatePreset(option);
                      setIsPickerVisible(false);
                      setPickerMode('date');
                      if (error) setError(null);
                    }}
                    style={[
                      styles.dateChip,
                      {
                        backgroundColor: isSelected ? withAlpha(colors.textPrimary, 0.06) : 'transparent',
                        borderColor: 'transparent',
                      },
                    ]}
                  >
                    <ThemedText style={[styles.dateChipText, { color: isSelected ? colors.textPrimary : colors.textSecondary }]}>
                      {option === 'today' ? 'Today' : option === 'yesterday' ? 'Yesterday' : customLabel}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {datePreset === 'custom' && Platform.OS !== 'android' && isPickerVisible ? (
          <View style={[styles.pickerCard, { backgroundColor: colors.surface, borderColor: withAlpha(colors.textMuted, 0.12) }]}>
            <DateTimePicker
              mode={pickerMode}
              value={customDate ?? new Date()}
              display="spinner"
              onChange={handleIosPickerChange}
            />
          </View>
        ) : null}

        <View style={styles.section}>
          <ThemedText style={[styles.sectionLabel, { color: colors.textMuted }]}>Category</ThemedText>
          <View style={styles.chips}>
            {visibleCategories.map((item) => {
              const categoryColor = getCategoryColor(item);
              const isSelected = selectedCategory === item;

              return (
                <Pressable
                  key={item}
                  onPress={() => setCategory(item)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: isSelected ? withAlpha(categoryColor, 0.1) : colors.surface,
                      borderColor: isSelected ? withAlpha(categoryColor, 0.18) : withAlpha(colors.textMuted, 0.08),
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                >
                  <View
                    style={[
                      styles.categoryDot,
                      { backgroundColor: isSelected ? categoryColor : withAlpha(colors.textMuted, 0.4) },
                    ]}
                  />
                  <ThemedText style={[styles.chipText, { color: isSelected ? colors.textPrimary : colors.textSecondary }]}>
                    {item}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText style={[styles.sectionLabel, { color: colors.textMuted }]}>Note</ThemedText>
          <View style={[styles.noteRow, { borderBottomColor: withAlpha(colors.textMuted, 0.12) }]}>
            <MaterialIcons name="edit-note" size={18} color={colors.textMuted} />
            <TextInput
              value={title}
              onChangeText={(value) => {
                setTitle(value);
                if (error) setError(null);
              }}
              onFocus={() => {
                requestAnimationFrame(() => {
                  scrollViewRef.current?.scrollToEnd({ animated: true });
                });
              }}
              placeholder="Add note"
              placeholderTextColor={colors.textMuted}
              style={[styles.noteInput, noteInputStyle, { color: colors.textPrimary }]}
              maxLength={48}
              accessibilityLabel="Expense note"
            />
          </View>
        </View>

        {error ? <ThemedText style={[styles.error, { color: colors.danger }]}>{error}</ThemedText> : null}
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            backgroundColor: colors.background,
            borderTopColor: withAlpha(colors.textMuted, 0.08),
            paddingBottom: Math.max(insets.bottom, 10),
          },
        ]}
      >
        <Pressable
          onPress={handleSave}
          disabled={isSaving}
          style={[
            styles.saveButton,
            { backgroundColor: colors.accent, borderColor: colors.accent },
            isSaving && styles.buttonDisabled,
          ]}
        >
          <MaterialIcons name={isSaving ? 'hourglass-top' : 'check'} size={20} color="#FFFFFF" />
          <ThemedText style={styles.primaryButtonText}>{isSaving ? 'Saving...' : 'Save transaction'}</ThemedText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    gap: 18,
  },
  amountBlock: {
    alignItems: 'center',
    gap: 2,
    paddingTop: 2,
  },
  amountInput: {
    fontWeight: '800',
    minWidth: '100%',
    paddingHorizontal: 8,
  },
  currencyLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  section: {
    gap: 8,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  controlRow: {
    gap: 14,
  },
  controlPanel: {
    gap: 8,
    borderBottomWidth: 1,
    paddingBottom: 10,
  },
  inlineOptions: {
    flexDirection: 'row',
    gap: 18,
  },
  inlineOption: {
    gap: 6,
  },
  inlineOptionText: {
    fontSize: 14,
    fontWeight: '700',
  },
  inlineUnderline: {
    borderRadius: 999,
    height: 2,
    width: '100%',
  },
  dateHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  dateSummary: {
    flexShrink: 1,
    fontSize: 13,
    textAlign: 'right',
  },
  dateChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  dateChip: {
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 30,
    paddingHorizontal: 10,
  },
  dateChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  pickerCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    paddingTop: 8,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
  },
  chip: {
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minHeight: 38,
    width: '48%',
    paddingHorizontal: 12,
  },
  categoryDot: {
    borderRadius: 999,
    height: 7,
    width: 7,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '600',
  },
  noteRow: {
    alignItems: 'center',
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: 10,
    minHeight: 44,
  },
  noteInput: {
    flex: 1,
    paddingHorizontal: 0,
  },
  error: {
    fontSize: 14,
  },
  footer: {
    borderTopWidth: 1,
    paddingTop: 10,
  },
  saveButton: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minHeight: 46,
  },
  primaryButtonText: { color: '#FFFFFF', fontWeight: '700' },
  buttonDisabled: { opacity: 0.55 },
});
