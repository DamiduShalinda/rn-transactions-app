import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { z } from 'zod';

import { ThemedText } from '@/components/themed-text';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { BottomSheetInput } from '@/components/ui/bottom-sheet-text-input';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { availableCategoryIcons, CategoryIcon } from '@/components/ui/category-icon';
import { createCategory } from '@/db';
import { useBudgetTheme } from '@/hooks/use-budget-theme';

const colorsList = ['#7D9A7D', '#6D8DA3', '#8A8E7A', '#9B8A7A', '#8F7F7F', '#7D858F', '#A27171', '#6F8E74'];

const schema = z.object({
  name: z.string().min(2, 'Enter category name'),
  icon: z.string().min(1),
  color: z.string().min(1),
});

type FormData = z.infer<typeof schema>;

type CategoryManagerSheetProps = {
  isVisible: boolean;
  onClose: () => void;
};

export function CategoryManagerSheet({ isVisible, onClose }: CategoryManagerSheetProps) {
  const { colors } = useBudgetTheme();
  const iconOptions = useMemo(() => availableCategoryIcons, []);

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      icon: 'circle-help',
      color: colorsList[0],
    },
  });

  async function submit(values: FormData) {
    await createCategory(values);
    form.reset({
      name: '',
      icon: 'circle-help',
      color: colorsList[0],
    });
    onClose();
  }

  return (
    <BottomSheet isVisible={isVisible} onClose={onClose} snapPoints={['86%']}>
      <View style={styles.container}>
        <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Create Category</ThemedText>

        <Controller
          control={form.control}
          name="name"
          render={({ field: { value, onChange } }) => (
            <BottomSheetInput
              value={value}
              onChangeText={onChange}
              placeholder="Category name"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { backgroundColor: colors.surfaceRaised, borderColor: colors.border, color: colors.textPrimary }]}
            />
          )}
        />

        <Card>
          <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Icon</ThemedText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            <Controller
              control={form.control}
              name="icon"
              render={({ field: { value, onChange } }) => (
                <>
                  {iconOptions.map((icon) => {
                    const selected = value === icon;
                    return (
                      <Pressable
                        key={icon}
                        onPress={() => onChange(icon)}
                        style={[styles.iconBtn, { borderColor: selected ? colors.accentStrong : colors.border, backgroundColor: selected ? colors.mint : colors.surfaceRaised }]}
                      >
                        <CategoryIcon icon={icon} color={form.watch('color')} />
                      </Pressable>
                    );
                  })}
                </>
              )}
            />
          </ScrollView>
        </Card>

        <Card>
          <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Color</ThemedText>
          <View style={styles.colors}>
            <Controller
              control={form.control}
              name="color"
              render={({ field: { value, onChange } }) => (
                <>
                  {colorsList.map((color) => (
                    <Pressable
                      key={color}
                      onPress={() => onChange(color)}
                      style={[styles.colorBtn, { backgroundColor: color, borderColor: value === color ? colors.textPrimary : 'transparent' }]}
                    />
                  ))}
                </>
              )}
            />
          </View>
        </Card>

        <Button label="Save Category" onPress={form.handleSubmit(submit)} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12, paddingBottom: 20 },
  title: { fontSize: 28, fontWeight: '700' },
  input: {
    borderRadius: 14,
    borderWidth: 1,
    fontSize: 17,
    minHeight: 52,
    paddingHorizontal: 12,
  },
  sectionTitle: { fontSize: 17, fontWeight: '700' },
  row: { gap: 8 },
  iconBtn: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 8,
  },
  colors: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  colorBtn: {
    borderRadius: 999,
    borderWidth: 2,
    height: 30,
    width: 30,
  },
});
