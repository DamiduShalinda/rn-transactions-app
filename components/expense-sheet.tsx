import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useMemo, useState, type ComponentProps } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { BottomSheet } from '@/components/bottom-sheet';
import { ThemedText } from '@/components/themed-text';
import { Fonts } from '@/constants/theme';
import type { PaymentStatus, TransactionType } from '@/db/schema';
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

export function ExpenseSheet({ isVisible, categories, onClose, onSubmit }: ExpenseSheetProps) {
  const { colors } = useBudgetTheme();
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

  const visibleCategories = useMemo(() => categories.slice(0, 8), [categories]);
  const selectedCategory = visibleCategories.includes(category) ? category : (visibleCategories[0] ?? 'Other');

  function resetForm() {
    setAmount('');
    setTitle('');
    setCategory(visibleCategories[0] ?? 'Other');
    setPaymentStatus('paid');
    setDatePreset('today');
    setCustomDate(null);
    setIsPickerVisible(false);
    setPickerMode('date');
    setError(null);
  }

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
        : 'Choose a date and time.'
      : formatShortDate(selectedDate ?? new Date());
  const customLabel = customDate ? formatCustomDateLabel(customDate) : 'Custom';
  const paymentOptions: { value: PaymentStatus; icon: MaterialIconName; label: string }[] = [
    { value: 'paid', icon: 'task-alt', label: 'Paid' },
    { value: 'unpaid', icon: 'hourglass-empty', label: 'Pending' },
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
              pickedTime.getMilliseconds()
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
      pickedDate.getMilliseconds()
    );
    setCustomDate(nextDate);
    setIsPickerVisible(false);
    setPickerMode('date');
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

    if (datePreset === 'custom' && !customDate) {
      setError('Choose a custom date and time.');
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

      console.log('[expense-sheet] submit start', {
        title: trimmedTitle,
        amountCents,
        type: transactionType,
        paymentStatus,
        category: selectedCategory,
        spentAt: spentAt.toISOString(),
      });
      await onSubmit({
        title: trimmedTitle,
        amountCents,
        category: selectedCategory,
        spentAt,
        type: transactionType,
        paymentStatus,
      });
      console.log('[expense-sheet] submit resolved, closing sheet');
      resetForm();
      setIsSaving(false);
      onClose();
    } catch (submitError) {
      console.log('[expense-sheet] submit failed', submitError);
      setError(submitError instanceof Error ? submitError.message : 'Unable to save this expense.');
      setIsSaving(false);
    }
  }

  function handleClose() {
    console.log('[expense-sheet] close requested');
    resetForm();
    onClose();
  }

  return (
    <BottomSheet isVisible={isVisible} onClose={handleClose} snapPoints={['88%']}>
      <View style={styles.header}>
        <ThemedText type="title" style={[styles.title, { color: colors.textPrimary }]}>
          New entry
        </ThemedText>
        <ThemedText style={[styles.subtitle, { color: colors.textSecondary }]}>
          Capture the spend, add a short memory, and let the day stay legible.
        </ThemedText>
      </View>

      <View style={styles.fieldBlock}>
        <View style={styles.inlineHeader}>
          <ThemedText style={[styles.label, { color: colors.textSecondary }]}>Status</ThemedText>
        </View>
        <View style={styles.iconOptions}>
          {paymentOptions.map((option) => {
            const isSelected = paymentStatus === option.value;

            return (
              <Pressable
                key={option.value}
                onPress={() => setPaymentStatus(option.value)}
                style={[
                  styles.iconOption,
                  { backgroundColor: colors.surfaceRaised, borderColor: colors.border },
                  isSelected && { backgroundColor: colors.surfaceMuted, borderColor: colors.accent },
                ]}
                accessibilityRole="button"
                accessibilityLabel={option.label}
                accessibilityState={{ selected: isSelected }}>
                <MaterialIcons
                  name={option.icon}
                  size={18}
                  color={isSelected ? colors.accentStrong : colors.textSecondary}
                />
                <ThemedText
                  style={[
                    styles.iconOptionLabel,
                    { color: isSelected ? colors.accentStrong : colors.textSecondary },
                  ]}>
                  {option.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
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

      <View style={styles.fieldBlock}>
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

      <View style={styles.fieldBlock}>
        <ThemedText style={[styles.label, { color: colors.textSecondary }]}>Date</ThemedText>
        <View style={styles.dateOptions}>
          {(['today', 'yesterday', 'custom'] as const).map((option) => (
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
                if (error) {
                  setError(null);
                }
              }}
              style={[
                styles.dateOption,
                {
                  backgroundColor: colors.surfaceRaised,
                  borderColor: colors.border,
                },
                datePreset === option && { backgroundColor: colors.surfaceMuted, borderColor: colors.accent },
              ]}>
              <ThemedText style={[styles.dateOptionLabel, { color: datePreset === option ? colors.accentStrong : colors.textSecondary }]}>
                {option === 'today' ? 'Today' : option === 'yesterday' ? 'Yesterday' : customLabel}
              </ThemedText>
            </Pressable>
          ))}
        </View>
        {datePreset === 'custom' && Platform.OS !== 'android' && isPickerVisible ? (
          <View style={[styles.pickerCard, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
            <DateTimePicker
              mode={pickerMode}
              value={customDate ?? new Date()}
              display="spinner"
              onChange={handleIosPickerChange}
            />
            <ThemedText style={[styles.pickerHint, { color: colors.textMuted }]}>
              {pickerMode === 'date' ? 'Choose a day first, then set the time.' : 'Adjust the time to finish the custom entry.'}
            </ThemedText>
          </View>
        ) : null}
        <ThemedText style={[styles.helper, { color: colors.textMuted }]}>{dateHelperText}</ThemedText>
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
                selectedCategory === item && { backgroundColor: colors.surfaceMuted, borderColor: colors.accent },
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: selectedCategory === item }}>
              <ThemedText style={[styles.chipLabel, { color: selectedCategory === item ? colors.accentStrong : colors.textSecondary }]}>
                {item}
              </ThemedText>
            </Pressable>
          ))}
        </View>
      </View>

      {error ? <ThemedText style={[styles.error, { color: colors.danger }]}>{error}</ThemedText> : null}

      <View style={styles.actions}>
        <Pressable
          onPress={handleClose}
          style={[styles.actionButton, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
          <MaterialIcons name="close" size={18} color={colors.textPrimary} />
          <ThemedText style={[styles.secondaryButtonText, { color: colors.textPrimary }]}>Cancel</ThemedText>
        </Pressable>
        <Pressable
          onPress={handleSave}
          disabled={isSaving}
          style={[styles.actionButton, { backgroundColor: colors.accent }, isSaving && styles.buttonDisabled]}>
          <MaterialIcons name={isSaving ? 'hourglass-top' : 'check'} size={18} color="#FFFFFF" />
          <ThemedText style={styles.primaryButtonText}>{isSaving ? 'Saving...' : 'Save entry'}</ThemedText>
        </Pressable>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: { gap: 4, marginBottom: 14 },
  title: { fontFamily: Fonts.serif, fontSize: 30, lineHeight: 34 },
  subtitle: { lineHeight: 22, fontSize: 14 },
  fieldBlock: { gap: 4, marginBottom: 14 },
  inlineHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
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
  dateOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  dateOption: {
    borderRadius: 999,
    borderWidth: 1,
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  dateOptionLabel: { fontSize: 13, fontWeight: '600' },
  pickerCard: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    paddingTop: 8,
  },
  pickerHint: { fontSize: 12, paddingHorizontal: 12, paddingBottom: 12 },
  categoryHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  categoryHint: { alignItems: 'center', flexDirection: 'row', gap: 4 },
  hintText: { fontSize: 12 },
  iconOptions: { flexDirection: 'row', gap: 10 },
  iconOption: {
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    height: 56,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  iconOptionLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipLabel: { fontSize: 13, fontWeight: '600' },
  error: { marginBottom: 12 },
  actions: { flexDirection: 'row', gap: 12, paddingTop: 2 },
  actionButton: {
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 14,
  },
  primaryButtonText: { color: '#FFFFFF', fontWeight: '700' },
  secondaryButtonText: { fontWeight: '600' },
  buttonDisabled: { opacity: 0.55 },
});
