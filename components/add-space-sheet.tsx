import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, StyleSheet, View } from 'react-native';
import { z } from 'zod';

import { ThemedText } from '@/components/themed-text';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { BottomSheetInput } from '@/components/ui/bottom-sheet-text-input';
import { Button } from '@/components/ui/button';
import { createSpace } from '@/db';
import type { SpaceType } from '@/db/schema';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { parseCurrencyInput } from '@/lib/budget';

const spaceTypes: { type: SpaceType; label: string; icon: keyof typeof MaterialIcons.glyphMap }[] = [
  { type: 'trip', label: 'Trip', icon: 'flight' },
  { type: 'home', label: 'Home', icon: 'home' },
  { type: 'event', label: 'Event', icon: 'celebration' },
  { type: 'personal', label: 'Personal', icon: 'person' },
];

const schema = z.object({
  name: z.string().min(2, 'Enter space name'),
  type: z.enum(['trip', 'home', 'event', 'personal']),
  membersRaw: z.string().optional(),
  budgetLimitRaw: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

type AddSpaceSheetProps = {
  isVisible: boolean;
  onClose: () => void;
};

type StepSheet = 'none' | 'members' | 'budget';

export function AddSpaceSheet({ isVisible, onClose }: AddSpaceSheetProps) {
  const { colors } = useBudgetTheme();
  const [stepSheet, setStepSheet] = useState<StepSheet>('none');

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      type: 'trip',
      membersRaw: '',
      budgetLimitRaw: '',
    },
  });

  const membersRaw = form.watch('membersRaw') ?? '';
  const budgetLimitRaw = form.watch('budgetLimitRaw') ?? '';

  const membersCount = membersRaw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean).length;

  const hasBudget = parseCurrencyInput(budgetLimitRaw) > 0;

  async function submit(values: FormData) {
    const members = (values.membersRaw ?? '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    const parsedBudget = parseCurrencyInput(values.budgetLimitRaw ?? '');

    await createSpace({
      name: values.name,
      type: values.type,
      members,
      budgetLimitCents: parsedBudget > 0 ? parsedBudget : undefined,
    });

    form.reset({
      name: '',
      type: 'trip',
      membersRaw: '',
      budgetLimitRaw: '',
    });
    setStepSheet('none');
    onClose();
  }

  return (
    <>
      <BottomSheet isVisible={isVisible} onClose={onClose} snapPoints={['40%', '75%']}>
        <View style={styles.container}>
          <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Create Space</ThemedText>

          <View style={styles.blockGap16}>
            <ThemedText style={[styles.inputLabel, { color: colors.textSecondary }]}>Space name</ThemedText>
            <Controller
              control={form.control}
              name="name"
              render={({ field: { value, onChange } }) => (
                <BottomSheetInput
                  value={value}
                  onChangeText={onChange}
                  placeholder="Enter space name"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { color: colors.textPrimary, backgroundColor: colors.surfaceRaised }]}
                />
              )}
            />
          </View>

          <View style={styles.blockGap12}>
            <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Type</ThemedText>
            <Controller
              control={form.control}
              name="type"
              render={({ field: { value, onChange } }) => (
                <View style={styles.pillsWrap}>
                  {spaceTypes.map((item) => {
                    const selected = value === item.type;
                    return (
                      <Pressable
                        key={item.type}
                        onPress={() => onChange(item.type)}
                        style={[
                          styles.typePill,
                          {
                            backgroundColor: selected ? colors.accentStrong : colors.surfaceRaised,
                            borderColor: selected ? colors.accentStrong : colors.border,
                          },
                        ]}>
                        <MaterialIcons
                          name={item.icon}
                          size={16}
                          color={selected ? colors.white : colors.textSecondary}
                        />
                        <ThemedText style={[styles.typePillText, { color: selected ? colors.white : colors.textPrimary }]}>
                          {item.label}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            />
          </View>

          <View style={styles.blockGap12}>
            <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Optional Settings</ThemedText>

            <Pressable onPress={() => setStepSheet('members')} style={[styles.optionRow, { backgroundColor: colors.surfaceRaised }]}>
              <View>
                <ThemedText style={[styles.optionLabel, { color: colors.textPrimary }]}>Add members</ThemedText>
                <ThemedText style={[styles.optionMeta, { color: colors.textSecondary }]}> 
                  {membersCount > 0 ? `${membersCount} added` : 'Not set'}
                </ThemedText>
              </View>
              <MaterialIcons name="chevron-right" size={20} color={colors.textMuted} />
            </Pressable>

            <Pressable onPress={() => setStepSheet('budget')} style={[styles.optionRow, { backgroundColor: colors.surfaceRaised }]}>
              <View>
                <ThemedText style={[styles.optionLabel, { color: colors.textPrimary }]}>Set budget limit</ThemedText>
                <ThemedText style={[styles.optionMeta, { color: colors.textSecondary }]}> 
                  {hasBudget ? 'Configured' : 'Not set'}
                </ThemedText>
              </View>
              <MaterialIcons name="chevron-right" size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          <View style={styles.footerSpace}>
            <Button label="Save" onPress={form.handleSubmit(submit)} />
          </View>
        </View>
      </BottomSheet>

      <BottomSheet isVisible={stepSheet === 'members'} onClose={() => setStepSheet('none')} snapPoints={['45%']}>
        <View style={styles.stepContainer}>
          <ThemedText style={[styles.stepTitle, { color: colors.textPrimary }]}>Add members</ThemedText>
          <ThemedText style={[styles.stepHint, { color: colors.textSecondary }]}>Comma separated names</ThemedText>
          <Controller
            control={form.control}
            name="membersRaw"
            render={({ field: { value, onChange } }) => (
              <BottomSheetInput
                value={value}
                onChangeText={onChange}
                placeholder="Alex, Maya, Chris"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.textPrimary, backgroundColor: colors.surfaceRaised }]}
              />
            )}
          />
          <Button label="Done" onPress={() => setStepSheet('none')} />
        </View>
      </BottomSheet>

      <BottomSheet isVisible={stepSheet === 'budget'} onClose={() => setStepSheet('none')} snapPoints={['45%']}>
        <View style={styles.stepContainer}>
          <ThemedText style={[styles.stepTitle, { color: colors.textPrimary }]}>Set budget limit</ThemedText>
          <ThemedText style={[styles.stepHint, { color: colors.textSecondary }]}>Enter monthly limit</ThemedText>
          <Controller
            control={form.control}
            name="budgetLimitRaw"
            render={({ field: { value, onChange } }) => (
              <BottomSheetInput
                value={value}
                onChangeText={onChange}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.textPrimary, backgroundColor: colors.surfaceRaised }]}
              />
            )}
          />
          <Button label="Done" onPress={() => setStepSheet('none')} />
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
    paddingBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  input: {
    borderRadius: 14,
    fontSize: 17,
    minHeight: 52,
    paddingHorizontal: 12,
  },
  blockGap16: {
    gap: 8,
  },
  blockGap12: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  pillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  typePill: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 12,
  },
  typePillText: {
    fontSize: 14,
    fontWeight: '600',
  },
  optionRow: {
    alignItems: 'center',
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 54,
    paddingHorizontal: 12,
  },
  optionLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  optionMeta: {
    fontSize: 13,
    fontWeight: '500',
  },
  footerSpace: {
    marginTop: 4,
  },
  stepContainer: {
    gap: 12,
    paddingBottom: 14,
  },
  stepTitle: {
    fontSize: 23,
    fontWeight: '700',
  },
  stepHint: {
    fontSize: 14,
    fontWeight: '500',
  },
});
