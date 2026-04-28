import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { z } from 'zod';

import { ThemedText } from '@/components/themed-text';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { BottomSheetInput } from '@/components/ui/bottom-sheet-text-input';
import { Button } from '@/components/ui/button';
import { createBudget, spacesQuery } from '@/db';
import { useSpacesStore } from '@/features/spaces/store';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { parseCurrencyInput } from '@/lib/budget';

const schema = z.object({
  name: z.string().min(2, 'Enter budget name'),
  limit: z.string().min(1, 'Enter limit'),
  spaceId: z.string().min(1),
});

type FormData = z.infer<typeof schema>;

type AddBudgetSheetProps = {
  isVisible: boolean;
  onClose: () => void;
};

export function AddBudgetSheet({ isVisible, onClose }: AddBudgetSheetProps) {
  const [isSelectSpaceOpen, setIsSelectSpaceOpen] = useState(false);
  const { colors } = useBudgetTheme();
  const { selectedSpaceId } = useSpacesStore();
  const { data: spaces = [] } = useLiveQuery(spacesQuery());

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      limit: '',
      spaceId: '',
    },
  });

  useEffect(() => {
    if (!isVisible) {
      return;
    }

    if (!form.getValues('spaceId')) {
      form.setValue('spaceId', selectedSpaceId ?? spaces[0]?.id ?? '');
    }
  }, [form, isVisible, selectedSpaceId, spaces]);

  useEffect(() => {
    if (!isVisible) {
      setIsSelectSpaceOpen(false);
    }
  }, [isVisible]);

  const selectedSpaceIdValue = form.watch('spaceId');

  const selectedSpaceName = useMemo(
    () => spaces.find((space) => space.id === selectedSpaceIdValue)?.name ?? 'Select space',
    [selectedSpaceIdValue, spaces],
  );

  async function submit(values: FormData) {
    const limitCents = parseCurrencyInput(values.limit);
    if (!limitCents) {
      form.setError('limit', { message: 'Enter valid limit' });
      return;
    }

    await createBudget({
      name: values.name.trim(),
      limitCents,
      spaceId: values.spaceId,
    });

    form.reset({
      name: '',
      limit: '',
      spaceId: selectedSpaceId ?? spaces[0]?.id ?? '',
    });
    onClose();
  }

  return (
    <BottomSheet isVisible={isVisible} onClose={onClose} fitToContent keyboardBehavior="fillParent">
      <View style={styles.container}>
        <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Add Budget</ThemedText>

        {isSelectSpaceOpen ? (
          <View style={[styles.inlineSectionCard, { backgroundColor: colors.surfaceRaised }]}>
            <View style={styles.inlineSectionHeader}>
              <ThemedText style={[styles.inlineSectionTitle, { color: colors.textPrimary }]}>Select Space</ThemedText>
              <Pressable onPress={() => setIsSelectSpaceOpen(false)}>
                <MaterialIcons name="close" size={18} color={colors.textMuted} />
              </Pressable>
            </View>
            <Controller
              control={form.control}
              name="spaceId"
              render={({ field: { value, onChange } }) => (
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.spaceList}>
                  {spaces.map((space) => {
                    const isActive = value === space.id;
                    return (
                      <Pressable
                        key={space.id}
                        onPress={() => {
                          onChange(space.id);
                          setIsSelectSpaceOpen(false);
                        }}
                        style={[styles.spaceRow, { backgroundColor: isActive ? colors.mint : colors.surface }]}
                      >
                        <ThemedText style={[styles.spaceName, { color: colors.textPrimary }]}>{space.name}</ThemedText>
                        {isActive ? <MaterialIcons name="check" size={18} color={colors.textPrimary} /> : null}
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
            />
          </View>
        ) : null}

        <ThemedText style={[styles.inputLabel, { color: colors.textSecondary }]}>Budget name</ThemedText>
        <Controller
          control={form.control}
          name="name"
          render={({ field: { value, onChange } }) => (
            <BottomSheetInput
              value={value}
              onChangeText={onChange}
              placeholder="Budget name"
              placeholderTextColor={colors.textMuted}
              style={[styles.nameInput, { color: colors.textPrimary, backgroundColor: colors.surfaceRaised }]}
            />
          )}
        />

        <ThemedText style={[styles.inputLabel, { color: colors.textSecondary }]}>Limit</ThemedText>
        <Controller
          control={form.control}
          name="limit"
          render={({ field: { value, onChange } }) => (
            <BottomSheetInput
              value={value}
              onChangeText={onChange}
              placeholder="Rs. 25,000"
              keyboardType="decimal-pad"
              placeholderTextColor={colors.textMuted}
              style={[styles.limitInput, { color: colors.textPrimary, backgroundColor: colors.surfaceRaised }]}
            />
          )}
        />
        {form.formState.errors.limit?.message ? (
          <ThemedText style={[styles.errorText, { color: colors.textSecondary }]}>
            {form.formState.errors.limit.message}
          </ThemedText>
        ) : null}

        <View style={styles.belongsSection}>
          <ThemedText style={[styles.inputLabel, { color: colors.textSecondary }]}>Belongs to</ThemedText>
          <Pressable onPress={() => setIsSelectSpaceOpen((open) => !open)} style={styles.belongsRow}>
            <ThemedText style={[styles.belongsValue, { color: colors.textPrimary }]}>{selectedSpaceName}</ThemedText>
            <MaterialIcons
              name={isSelectSpaceOpen ? 'expand-less' : 'chevron-right'}
              size={18}
              color={colors.textMuted}
            />
          </Pressable>
        </View>

        <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.surface }]}>
          <Button label="Create Budget" onPress={form.handleSubmit(submit)} />
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
    paddingBottom: 12,
    paddingTop: 4,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  nameInput: {
    borderRadius: 14,
    fontSize: 17,
    minHeight: 52,
    paddingHorizontal: 12,
  },
  limitInput: {
    borderRadius: 16,
    fontSize: 28,
    fontWeight: '700',
    minHeight: 64,
    paddingHorizontal: 14,
  },
  belongsSection: {
    gap: 8,
    marginTop: 8,
  },
  belongsRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  belongsValue: {
    fontSize: 16,
    fontWeight: '600',
  },
  errorText: {
    fontSize: 13,
    marginTop: -4,
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 20,
    paddingTop: 14,
  },
  inlineSectionCard: {
    borderRadius: 14,
    gap: 10,
    padding: 12,
  },
  inlineSectionHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  inlineSectionTitle: {
    fontSize: 22,
    fontWeight: '700',
  },
  spaceList: {
    gap: 8,
  },
  spaceRow: {
    alignItems: 'center',
    borderRadius: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: 12,
  },
  spaceName: {
    fontSize: 16,
    fontWeight: '600',
  },
});
