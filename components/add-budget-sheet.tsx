import { zodResolver } from '@hookform/resolvers/zod';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { z } from 'zod';

import { ThemedText } from '@/components/themed-text';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { createBudget, spacesQuery } from '@/db';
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
  const { colors } = useBudgetTheme();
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
    if (!form.getValues('spaceId') && spaces[0]?.id) {
      form.setValue('spaceId', spaces[0].id);
    }
  }, [form, isVisible, spaces]);

  async function submit(values: FormData) {
    const limitCents = parseCurrencyInput(values.limit);
    if (!limitCents) {
      form.setError('limit', { message: 'Enter valid limit' });
      return;
    }

    await createBudget({
      name: values.name,
      limitCents,
      spaceId: values.spaceId,
    });

    form.reset({ name: '', limit: '', spaceId: spaces[0]?.id ?? '' });
    onClose();
  }

  return (
    <BottomSheet isVisible={isVisible} onClose={onClose} snapPoints={['72%']}>
      <View style={styles.container}>
        <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Add Budget</ThemedText>

        <Controller
          control={form.control}
          name="name"
          render={({ field: { value, onChange } }) => (
            <TextInput
              value={value}
              onChangeText={onChange}
              placeholder="Budget name"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { color: colors.textPrimary, backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}
            />
          )}
        />

        <Controller
          control={form.control}
          name="limit"
          render={({ field: { value, onChange } }) => (
            <TextInput
              value={value}
              onChangeText={onChange}
              placeholder="Limit amount"
              keyboardType="decimal-pad"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { color: colors.textPrimary, backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}
            />
          )}
        />

        <Card>
          <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Space</ThemedText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.spaceRow}>
            <Controller
              control={form.control}
              name="spaceId"
              render={({ field: { value, onChange } }) => (
                <>
                  {spaces.map((space) => (
                    <Button
                      key={space.id}
                      label={space.name}
                      onPress={() => onChange(space.id)}
                      variant={value === space.id ? 'primary' : 'secondary'}
                    />
                  ))}
                </>
              )}
            />
          </ScrollView>
        </Card>

        <Button label="Create Budget" onPress={form.handleSubmit(submit)} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12, paddingBottom: 16 },
  title: { fontSize: 28, fontWeight: '700' },
  input: {
    borderRadius: 14,
    borderWidth: 1,
    fontSize: 17,
    minHeight: 52,
    paddingHorizontal: 12,
  },
  sectionTitle: { fontSize: 17, fontWeight: '700' },
  spaceRow: { gap: 8 },
});
