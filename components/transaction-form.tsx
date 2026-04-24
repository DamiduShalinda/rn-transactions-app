import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useMemo, useRef, useState, type ComponentProps } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppPreferences } from '@/components/app-preferences-provider';
import { ThemedText } from '@/components/themed-text';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { scaleValue } from '@/constants/theme';
import { PARTNER_PERSON_ID, SELF_PERSON_ID, type CreateTransactionInput } from '@/db';
import type { Person, PaymentStatus, ShareMode, TransactionScope, TransactionType } from '@/db/schema';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { formatInputFromCents, formatShortDate, parseCurrencyInput } from '@/lib/budget';
import { getCategoryColor, withAlpha } from '@/lib/category-colors';

type TransactionFormProps = {
  categories: string[];
  people: Person[];
  onCancel?: () => void;
  onSubmit: (input: CreateTransactionInput) => Promise<void>;
};

type DatePreset = 'today' | 'yesterday' | 'custom';
type PickerMode = 'date' | 'time';
type PayerMode = 'me' | 'partner' | 'both';
type MaterialIconName = ComponentProps<typeof MaterialIcons>['name'];

function formatCustomDateLabel(date: Date) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function getPersonName(people: Person[], id: string, fallback: string) {
  return people.find((person) => person.id === id)?.name ?? fallback;
}

function OptionButton({
  colors,
  icon,
  isSelected,
  label,
  onPress,
}: {
  colors: ReturnType<typeof useBudgetTheme>['colors'];
  icon?: MaterialIconName;
  isSelected: boolean;
  label: string;
  onPress: () => void;
}) {
  const isIOS = Platform.OS === 'ios';
  const iosName =
    icon === 'person' ? 'person.2.fill'
      : icon === 'favorite-border' ? 'person.2.fill'
      : icon === 'people-outline' ? 'person.2.fill'
      : icon === 'receipt-long' ? 'tray.fill'
      : icon === 'payments' ? 'creditcard.fill'
      : null;

  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.optionButton,
        {
          backgroundColor: isSelected ? withAlpha(colors.accentStrong, 0.12) : colors.surface,
          borderColor: isSelected ? withAlpha(colors.accentStrong, 0.28) : withAlpha(colors.textMuted, 0.12),
        },
      ]}>
      {icon
        ? (isIOS && iosName
          ? <IconSymbol name={iosName} size={14} color={isSelected ? colors.accentStrong : colors.textMuted} />
          : <MaterialIcons name={icon} size={16} color={isSelected ? colors.accentStrong : colors.textMuted} />)
        : null}
      <ThemedText style={[styles.optionButtonText, { color: isSelected ? colors.textPrimary : colors.textSecondary }]}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

export function TransactionForm({ categories, people, onSubmit }: TransactionFormProps) {
  const { colors } = useBudgetTheme();
  const isIOS = Platform.OS === 'ios';
  const { textScale } = useAppPreferences();
  const insets = useSafeAreaInsets();
  const [amount, setAmount] = useState('');
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState('Food');
  const [scope, setScope] = useState<TransactionScope>('mine');
  const [transactionType, setTransactionType] = useState<TransactionType>('expense');
  const [createdByPersonId, setCreatedByPersonId] = useState(SELF_PERSON_ID);
  const [recordedForPersonId, setRecordedForPersonId] = useState<string | undefined>(undefined);
  const [ownerPersonId, setOwnerPersonId] = useState(SELF_PERSON_ID);
  const [datePreset, setDatePreset] = useState<DatePreset>('today');
  const [customDate, setCustomDate] = useState<Date | null>(null);
  const [isPickerVisible, setIsPickerVisible] = useState(false);
  const [pickerMode, setPickerMode] = useState<PickerMode>('date');
  const [payerMode, setPayerMode] = useState<PayerMode>('me');
  const [shareMode, setShareMode] = useState<ShareMode>('equal');
  const [myContribution, setMyContribution] = useState('');
  const [partnerContribution, setPartnerContribution] = useState('');
  const [myShare, setMyShare] = useState('');
  const [partnerShare, setPartnerShare] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);

  const visibleCategories = useMemo(() => categories.slice(0, 8), [categories]);
  const selectedCategory = visibleCategories.includes(category) ? category : (visibleCategories[0] ?? 'Other');
  const myName = getPersonName(people, SELF_PERSON_ID, 'Me');
  const partnerName = getPersonName(people, PARTNER_PERSON_ID, 'Partner');
  const amountInputStyle = {
    fontSize: scaleValue(58, textScale),
    lineHeight: scaleValue(64, textScale),
    minHeight: scaleValue(82, textScale),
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

  const totalAmountCents = parseCurrencyInput(amount);
  const computedOwner = scope === 'hers' ? PARTNER_PERSON_ID : scope === 'shared' ? (ownerPersonId || SELF_PERSON_ID) : SELF_PERSON_ID;
  const paymentStatus: PaymentStatus = transactionType === 'loan' ? 'unpaid' : 'paid';
  const dateHelperText =
    datePreset === 'custom'
      ? customDate
        ? formatCustomDateLabel(customDate)
        : 'Choose a date and time'
      : formatShortDate(selectedDate ?? new Date());
  const customLabel = customDate ? formatCustomDateLabel(customDate) : 'Custom';

  function resetSharedDefaults(nextScope: TransactionScope) {
    if (nextScope !== 'shared') {
      setPayerMode('me');
      setShareMode('equal');
      setMyContribution('');
      setPartnerContribution('');
      setMyShare('');
      setPartnerShare('');
    }
  }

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

  function buildSharedContributions() {
    if (scope !== 'shared' || totalAmountCents <= 0) {
      return undefined;
    }

    if (payerMode === 'me') {
      return [{ personId: SELF_PERSON_ID, amountCents: totalAmountCents }];
    }

    if (payerMode === 'partner') {
      return [{ personId: PARTNER_PERSON_ID, amountCents: totalAmountCents }];
    }

    const myAmount = parseCurrencyInput(myContribution);
    const partnerAmount = parseCurrencyInput(partnerContribution);
    return [
      { personId: SELF_PERSON_ID, amountCents: myAmount },
      { personId: PARTNER_PERSON_ID, amountCents: partnerAmount },
    ];
  }

  function buildSharedShares() {
    if (scope !== 'shared' || totalAmountCents <= 0) {
      return undefined;
    }

    if (shareMode === 'equal') {
      const selfShare = Math.floor(totalAmountCents / 2);
      return [
        { personId: SELF_PERSON_ID, amountCents: selfShare, shareMode: 'equal' as const },
        { personId: PARTNER_PERSON_ID, amountCents: totalAmountCents - selfShare, shareMode: 'equal' as const },
      ];
    }

    return [
      { personId: SELF_PERSON_ID, amountCents: parseCurrencyInput(myShare), shareMode: 'custom' as const },
      { personId: PARTNER_PERSON_ID, amountCents: parseCurrencyInput(partnerShare), shareMode: 'custom' as const },
    ];
  }

  async function handleSave() {
    const trimmedTitle = title.trim() || selectedCategory;

    if (!totalAmountCents) {
      setError('Enter an amount.');
      return;
    }

    if (datePreset === 'custom' && !customDate) {
      setError('Choose a date and time.');
      return;
    }

    const contributions = buildSharedContributions();
    const shares = buildSharedShares();

    if (scope === 'shared' && payerMode === 'both') {
      const contributionsTotal = contributions?.reduce((sum, row) => sum + row.amountCents, 0) ?? 0;
      if (contributionsTotal !== totalAmountCents) {
        setError('Shared contributions must add up to the full amount.');
        return;
      }
    }

    if (scope === 'shared' && shareMode === 'custom') {
      const sharesTotal = shares?.reduce((sum, row) => sum + row.amountCents, 0) ?? 0;
      if (sharesTotal !== totalAmountCents) {
        setError('Custom shares must add up to the full amount.');
        return;
      }
    }

    setIsSaving(true);
    setError(null);

    let spentAt = new Date();
    if (datePreset === 'custom' && customDate) {
      spentAt = customDate;
    } else if (datePreset === 'yesterday') {
      spentAt.setDate(spentAt.getDate() - 1);
    }

    const payload: CreateTransactionInput = {
      title: trimmedTitle,
      category: selectedCategory,
      totalAmountCents,
      spentAt: spentAt.getTime(),
      scope,
      ownerPersonId: computedOwner,
      createdByPersonId,
      recordedForPersonId,
      paymentStatus,
      contributions,
      shares,
      notes: notes.trim() || undefined,
    };

    try {
      await onSubmit(payload);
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
        showsVerticalScrollIndicator={false}>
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
            accessibilityLabel="Transaction amount"
            textAlign="center"
          />
          <ThemedText style={[styles.currencyLabel, { color: colors.textSecondary }]}>
            {amount ? formatInputFromCents(totalAmountCents) : 'LKR'}
          </ThemedText>
        </View>

        <View style={styles.section}>
          <ThemedText style={[styles.sectionLabel, { color: colors.textMuted }]}>Who is this for?</ThemedText>
          <View style={styles.optionGrid}>
            {([
              { label: 'Mine', value: 'mine' as const, icon: 'person' as MaterialIconName },
              { label: 'Hers', value: 'hers' as const, icon: 'favorite-border' as MaterialIconName },
              { label: 'Shared', value: 'shared' as const, icon: 'people-outline' as MaterialIconName },
            ]).map((option) => (
              <OptionButton
                key={option.value}
                colors={colors}
                icon={option.icon}
                isSelected={scope === option.value}
                label={option.label}
                onPress={() => {
                  setScope(option.value);
                  setOwnerPersonId(option.value === 'hers' ? PARTNER_PERSON_ID : SELF_PERSON_ID);
                  setRecordedForPersonId(option.value === 'hers' ? PARTNER_PERSON_ID : undefined);
                  resetSharedDefaults(option.value);
                }}
              />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText style={[styles.sectionLabel, { color: colors.textMuted }]}>Transaction kind</ThemedText>
          <View style={styles.optionGrid}>
            {([
              { label: 'Expense', value: 'expense' as const, icon: 'receipt-long' as MaterialIconName },
              { label: 'Loan', value: 'loan' as const, icon: 'payments' as MaterialIconName },
            ]).map((option) => (
              <OptionButton
                key={option.value}
                colors={colors}
                icon={option.icon}
                isSelected={transactionType === option.value}
                label={option.label}
                onPress={() => setTransactionType(option.value)}
              />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText style={[styles.sectionLabel, { color: colors.textMuted }]}>Who entered this?</ThemedText>
          <View style={styles.optionGrid}>
            <OptionButton colors={colors} isSelected={createdByPersonId === SELF_PERSON_ID} label={myName} onPress={() => setCreatedByPersonId(SELF_PERSON_ID)} />
            <OptionButton colors={colors} isSelected={createdByPersonId === PARTNER_PERSON_ID} label={partnerName} onPress={() => setCreatedByPersonId(PARTNER_PERSON_ID)} />
          </View>
          <ThemedText style={[styles.sectionLabel, styles.subLabel, { color: colors.textMuted }]}>Recorded on behalf of</ThemedText>
          <View style={styles.optionGrid}>
            <OptionButton colors={colors} isSelected={!recordedForPersonId} label="No one" onPress={() => setRecordedForPersonId(undefined)} />
            <OptionButton colors={colors} isSelected={recordedForPersonId === SELF_PERSON_ID} label={myName} onPress={() => setRecordedForPersonId(SELF_PERSON_ID)} />
            <OptionButton colors={colors} isSelected={recordedForPersonId === PARTNER_PERSON_ID} label={partnerName} onPress={() => setRecordedForPersonId(PARTNER_PERSON_ID)} />
          </View>
        </View>

        {scope === 'shared' ? (
          <View style={styles.section}>
            <ThemedText style={[styles.sectionLabel, { color: colors.textMuted }]}>Who paid?</ThemedText>
            <View style={styles.optionGrid}>
              <OptionButton colors={colors} isSelected={payerMode === 'me'} label={myName} onPress={() => setPayerMode('me')} />
              <OptionButton colors={colors} isSelected={payerMode === 'partner'} label={partnerName} onPress={() => setPayerMode('partner')} />
              <OptionButton colors={colors} isSelected={payerMode === 'both'} label="Both" onPress={() => setPayerMode('both')} />
            </View>

            {payerMode === 'both' ? (
              <View style={styles.splitInputs}>
                <View style={styles.splitField}>
                  <ThemedText style={[styles.fieldLabel, { color: colors.textSecondary }]}>{myName} paid</ThemedText>
                  <TextInput
                    value={myContribution}
                    onChangeText={setMyContribution}
                    placeholder="0.00"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="decimal-pad"
                    style={[styles.inlineInput, { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.surface }]}
                  />
                </View>
                <View style={styles.splitField}>
                  <ThemedText style={[styles.fieldLabel, { color: colors.textSecondary }]}>{partnerName} paid</ThemedText>
                  <TextInput
                    value={partnerContribution}
                    onChangeText={setPartnerContribution}
                    placeholder="0.00"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="decimal-pad"
                    style={[styles.inlineInput, { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.surface }]}
                  />
                </View>
              </View>
            ) : null}

            <ThemedText style={[styles.sectionLabel, styles.subLabel, { color: colors.textMuted }]}>How should this be split?</ThemedText>
            <View style={styles.optionGrid}>
              <OptionButton colors={colors} isSelected={shareMode === 'equal'} label="Equal" onPress={() => setShareMode('equal')} />
              <OptionButton colors={colors} isSelected={shareMode === 'custom'} label="Custom" onPress={() => setShareMode('custom')} />
            </View>

            {shareMode === 'custom' ? (
              <View style={styles.splitInputs}>
                <View style={styles.splitField}>
                  <ThemedText style={[styles.fieldLabel, { color: colors.textSecondary }]}>{myName} share</ThemedText>
                  <TextInput
                    value={myShare}
                    onChangeText={setMyShare}
                    placeholder="0.00"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="decimal-pad"
                    style={[styles.inlineInput, { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.surface }]}
                  />
                </View>
                <View style={styles.splitField}>
                  <ThemedText style={[styles.fieldLabel, { color: colors.textSecondary }]}>{partnerName} share</ThemedText>
                  <TextInput
                    value={partnerShare}
                    onChangeText={setPartnerShare}
                    placeholder="0.00"
                    placeholderTextColor={colors.textMuted}
                    keyboardType="decimal-pad"
                    style={[styles.inlineInput, { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.surface }]}
                  />
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

        <View style={styles.section}>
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
                      borderColor: withAlpha(colors.textMuted, 0.12),
                    },
                  ]}>
                  <ThemedText style={[styles.dateChipText, { color: isSelected ? colors.textPrimary : colors.textSecondary }]}>
                    {option === 'today' ? 'Today' : option === 'yesterday' ? 'Yesterday' : customLabel}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        </View>

        {datePreset === 'custom' && Platform.OS !== 'android' && isPickerVisible ? (
          <View style={[styles.pickerCard, { backgroundColor: colors.surface, borderColor: withAlpha(colors.textMuted, 0.12) }]}>
            <DateTimePicker mode={pickerMode} value={customDate ?? new Date()} display="spinner" onChange={handleIosPickerChange} />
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
                  ]}>
                  <View style={[styles.categoryDot, { backgroundColor: isSelected ? categoryColor : withAlpha(colors.textMuted, 0.4) }]} />
                  <ThemedText style={[styles.chipText, { color: isSelected ? colors.textPrimary : colors.textSecondary }]}>{item}</ThemedText>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText style={[styles.sectionLabel, { color: colors.textMuted }]}>Title</ThemedText>
          <TextInput
            value={title}
            onChangeText={(value) => {
              setTitle(value);
              if (error) setError(null);
            }}
            placeholder="Transaction title"
            placeholderTextColor={colors.textMuted}
            style={[styles.textInput, { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.surface }]}
            accessibilityLabel="Transaction title"
          />
        </View>

        <View style={styles.section}>
          <ThemedText style={[styles.sectionLabel, { color: colors.textMuted }]}>Notes</ThemedText>
          <TextInput
            value={notes}
            onChangeText={(value) => {
              setNotes(value);
              if (error) setError(null);
            }}
            onFocus={() => {
              requestAnimationFrame(() => {
                scrollViewRef.current?.scrollToEnd({ animated: true });
              });
            }}
            placeholder="Optional notes"
            placeholderTextColor={colors.textMuted}
            style={[styles.notesInput, { color: colors.textPrimary, borderColor: colors.border, backgroundColor: colors.surface }]}
            multiline
            textAlignVertical="top"
            accessibilityLabel="Transaction notes"
          />
        </View>

        {error ? <ThemedText style={[styles.error, { color: colors.danger }]}>{error}</ThemedText> : null}
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            backgroundColor: colors.background,
            borderTopColor: withAlpha(colors.textMuted, 0.08),
            paddingBottom: Math.max(insets.bottom, 2),
          },
        ]}>
        <Pressable
          onPress={handleSave}
          disabled={isSaving}
          style={[
            styles.saveButton,
            { backgroundColor: colors.accent, borderColor: colors.accent },
            isSaving && styles.buttonDisabled,
          ]}>
          {isIOS
            ? <IconSymbol name={isSaving ? 'hourglass' : 'checkmark.circle.fill'} size={16} color="#FFFFFF" />
            : <MaterialIcons name={isSaving ? 'hourglass-top' : 'check'} size={20} color="#FFFFFF" />}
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
  subLabel: {
    marginTop: 6,
  },
  optionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  optionButton: {
    alignItems: 'center',
    borderRadius: Platform.OS === 'ios' ? 10 : 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    minHeight: Platform.OS === 'ios' ? 38 : 42,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  optionButtonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  splitInputs: {
    flexDirection: 'row',
    gap: 10,
  },
  splitField: {
    flex: 1,
    gap: 6,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  inlineInput: {
    borderRadius: Platform.OS === 'ios' ? 10 : 12,
    borderWidth: 1,
    fontSize: 16,
    minHeight: 46,
    paddingHorizontal: 12,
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
    borderRadius: Platform.OS === 'ios' ? 10 : 8,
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
    borderRadius: Platform.OS === 'ios' ? 14 : 18,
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
    borderRadius: Platform.OS === 'ios' ? 12 : 10,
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
    height: 8,
    width: 8,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '600',
  },
  textInput: {
    borderRadius: Platform.OS === 'ios' ? 12 : 14,
    borderWidth: 1,
    fontSize: 16,
    minHeight: 48,
    paddingHorizontal: 14,
  },
  notesInput: {
    borderRadius: Platform.OS === 'ios' ? 12 : 14,
    borderWidth: 1,
    fontSize: 16,
    minHeight: 96,
    paddingHorizontal: 14,
    paddingTop: 14,
  },
  error: {
    fontSize: 14,
    fontWeight: '600',
  },
  footer: {
    borderTopWidth: 1,
    marginTop: 0,
    paddingTop: 8,
  },
  saveButton: {
    alignItems: 'center',
    borderRadius: Platform.OS === 'ios' ? 14 : 16,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minHeight: Platform.OS === 'ios' ? 48 : 54,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  buttonDisabled: {
    opacity: 0.7,
  },
});
