import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { StyleSheet, TextInput, View } from 'react-native';
import { z } from 'zod';

import { ThemedText } from '@/components/themed-text';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { createSpace } from '@/db';
import { useBudgetTheme } from '@/hooks/use-budget-theme';

const schema = z.object({
  name: z.string().min(2, 'Enter group name'),
  type: z.enum(['household', 'trip', 'event']),
});

type FormData = z.infer<typeof schema>;

type AddGroupSheetProps = {
  isVisible: boolean;
  onClose: () => void;
};

export function AddGroupSheet({ isVisible, onClose }: AddGroupSheetProps) {
  const { colors } = useBudgetTheme();
  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      type: 'trip',
    },
  });

  async function submit(values: FormData) {
    await createSpace({
      name: values.name,
      type: values.type,
    });
    form.reset({ name: '', type: 'trip' });
    onClose();
  }

  return (
    <BottomSheet isVisible={isVisible} onClose={onClose} snapPoints={['58%']}>
      <View style={styles.container}>
        <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Add Group</ThemedText>

        <Controller
          control={form.control}
          name="name"
          render={({ field: { value, onChange } }) => (
            <TextInput
              value={value}
              onChangeText={onChange}
              placeholder="Group name"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { color: colors.textPrimary, backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}
            />
          )}
        />

        <Card>
          <ThemedText style={[styles.typeTitle, { color: colors.textPrimary }]}>Type</ThemedText>
          <View style={styles.types}>
            <Controller
              control={form.control}
              name="type"
              render={({ field: { value, onChange } }) => (
                <>
                  {(['household', 'trip', 'event'] as const).map((type) => (
                    <Button
                      key={type}
                      label={type[0].toUpperCase() + type.slice(1)}
                      variant={value === type ? 'primary' : 'secondary'}
                      onPress={() => onChange(type)}
                      style={styles.typeButton}
                    />
                  ))}
                </>
              )}
            />
          </View>
        </Card>

        <Button label="Create Group" onPress={form.handleSubmit(submit)} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12, paddingBottom: 14 },
  title: { fontSize: 28, fontWeight: '700' },
  input: {
    borderRadius: 14,
    borderWidth: 1,
    fontSize: 17,
    minHeight: 52,
    paddingHorizontal: 12,
  },
  typeTitle: { fontSize: 16, fontWeight: '700' },
  types: { flexDirection: 'row', gap: 8 },
  typeButton: { flex: 1 },
});
