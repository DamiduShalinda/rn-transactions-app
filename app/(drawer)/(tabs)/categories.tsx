import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { z } from 'zod';

import { ThemedText } from '@/components/themed-text';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { BottomSheetInput } from '@/components/ui/bottom-sheet-text-input';
import { Button } from '@/components/ui/button';
import { availableCategoryEmojis, CategoryIcon } from '@/components/ui/category-icon';
import { DrawerMenuButton } from '@/components/ui/drawer-menu-button';
import { categoriesQuery, createCategory, deleteCategory, getCategoryUsageMap, updateCategory } from '@/db';
import { useBudgetTheme } from '@/hooks/use-budget-theme';

const colorOptions = ['#7D9A7D', '#6D8DA3', '#8A8E7A', '#9B8A7A', '#8F7F7F', '#7D858F', '#A27171', '#6F8E74'];

const schema = z.object({
  name: z.string().min(2, 'Enter category name'),
  icon: z.string().min(1),
  color: z.string().min(1),
});

type FormData = z.infer<typeof schema>;

export default function CategoriesScreen() {
  const { colors } = useBudgetTheme();
  const { data: categories = [] } = useLiveQuery(categoriesQuery());

  const [usageMap, setUsageMap] = useState<Map<string, number>>(new Map());
  const [isSheetVisible, setSheetVisible] = useState(false);
  const [isEmojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      icon: '🧩',
      color: colorOptions[0],
    },
  });

  useEffect(() => {
    let cancelled = false;

    getCategoryUsageMap().then((map) => {
      if (!cancelled) {
        setUsageMap(map);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [categories.length]);

  function openCreate() {
    setEditingCategoryId(null);
    form.reset({
      name: '',
      icon: '🧩',
      color: colorOptions[0],
    });
    setEmojiPickerOpen(false);
    setSheetVisible(true);
  }

  function openEdit(category: (typeof categories)[number]) {
    setEditingCategoryId(category.id);
    form.reset({
      name: category.name,
      icon: category.icon,
      color: category.color,
    });
    setEmojiPickerOpen(false);
    setSheetVisible(true);
  }

  async function handleDelete(categoryId: string) {
    try {
      await deleteCategory(categoryId);
    } catch (error) {
      Alert.alert('Unable to delete category', error instanceof Error ? error.message : 'Try again.');
    }
  }

  async function submit(values: FormData) {
    if (editingCategoryId) {
      await updateCategory({
        id: editingCategoryId,
        name: values.name,
        icon: values.icon,
        color: values.color,
      });
    } else {
      await createCategory(values);
    }

    setSheetVisible(false);
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <DrawerMenuButton />
          <View>
            <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Categories</ThemedText>
            <ThemedText style={[styles.subtitle, { color: colors.textSecondary }]}>Add, edit, and delete categories with emojis</ThemedText>
          </View>
        </View>

        <View style={[styles.listGroup, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Pressable onPress={openCreate} style={[styles.listRow, styles.rowPadding]}>
            <View style={styles.left}>
              <View style={[styles.plusIconWrap, { backgroundColor: colors.mint }]}>
                <MaterialIcons name="add" size={20} color={colors.accentStrong} />
              </View>
              <ThemedText style={[styles.addLabel, { color: colors.accentStrong }]}>Add Category</ThemedText>
            </View>
            <MaterialIcons name="chevron-right" size={20} color={colors.textMuted} />
          </Pressable>

          <View style={[styles.separator, { backgroundColor: colors.border }]} />

          {categories.map((category, index) => (
            <View key={category.id}>
              <View style={[styles.listRow, styles.rowPadding]}>
                <View style={styles.left}>
                  <CategoryIcon icon={category.icon} color={category.color} />
                  <View>
                    <ThemedText style={[styles.categoryTitle, { color: colors.textPrimary }]}>{category.name}</ThemedText>
                    <ThemedText style={[styles.meta, { color: colors.textSecondary }]}>Used in {usageMap.get(category.id) ?? 0} expenses</ThemedText>
                  </View>
                </View>

                <View style={styles.actions}>
                  <Pressable onPress={() => openEdit(category)} style={[styles.iconButton, { borderColor: colors.border, backgroundColor: colors.surfaceRaised }]}>
                    <MaterialIcons name="edit" size={18} color={colors.textPrimary} />
                  </Pressable>
                  <Pressable
                    onPress={() => Alert.alert('Delete Category', `Delete ${category.name}?`, [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Delete', style: 'destructive', onPress: () => handleDelete(category.id) },
                    ])}
                    style={[styles.iconButton, { borderColor: colors.border, backgroundColor: colors.surfaceRaised }]}
                    disabled={category.id === 'cat_other'}>
                    <MaterialIcons name="delete-outline" size={18} color={category.id === 'cat_other' ? colors.textMuted : colors.danger} />
                  </Pressable>
                </View>
              </View>

              {index < categories.length - 1 ? <View style={[styles.separator, { backgroundColor: colors.border }]} /> : null}
            </View>
          ))}
        </View>
      </ScrollView>

      <BottomSheet isVisible={isSheetVisible} onClose={() => setSheetVisible(false)} snapPoints={['85%']}>
        <View style={styles.sheetContent}>
          <ThemedText style={[styles.sheetTitle, { color: colors.textPrimary }]}>{editingCategoryId ? 'Edit Category' : 'Add Category'}</ThemedText>

          <Controller
            control={form.control}
            name="name"
            render={({ field: { value, onChange } }) => (
              <BottomSheetInput
                value={value}
                onChangeText={onChange}
                placeholder="Category name"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { borderColor: colors.border, backgroundColor: colors.surfaceRaised, color: colors.textPrimary }]}
              />
            )}
          />

          <View style={[styles.sheetGroup, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Emoji</ThemedText>
            <Controller
              control={form.control}
              name="icon"
              render={({ field: { value, onChange } }) => (
                <Pressable
                  onPress={() => setEmojiPickerOpen((open) => !open)}
                  style={[styles.emojiSelector, { borderColor: colors.border, backgroundColor: colors.surfaceRaised }]}>
                  <CategoryIcon icon={value} color={form.watch('color')} />
                  <View style={styles.emojiCopy}>
                    <ThemedText style={[styles.emojiValue, { color: colors.textPrimary }]}>{value}</ThemedText>
                    <ThemedText style={[styles.emojiHint, { color: colors.textSecondary }]}>
                      Tap to choose emoji
                    </ThemedText>
                  </View>
                  <MaterialIcons name={isEmojiPickerOpen ? 'expand-less' : 'expand-more'} size={20} color={colors.textMuted} />
                </Pressable>
              )}
            />

            {isEmojiPickerOpen ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.iconRow}>
                <Controller
                  control={form.control}
                  name="icon"
                  render={({ field: { value, onChange } }) => (
                    <>
                      {availableCategoryEmojis.map((emoji) => {
                        const selected = value === emoji;
                        return (
                          <Pressable
                            key={emoji}
                            onPress={() => {
                              onChange(emoji);
                              setEmojiPickerOpen(false);
                            }}
                            style={[styles.iconPick, { borderColor: selected ? colors.accentStrong : colors.border, backgroundColor: selected ? colors.mint : colors.surfaceRaised }]}
                          >
                            <ThemedText style={styles.emojiOption}>{emoji}</ThemedText>
                          </Pressable>
                        );
                      })}
                    </>
                  )}
                />
              </ScrollView>
            ) : null}
          </View>

          <View style={[styles.sheetGroup, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Color</ThemedText>
            <View style={styles.colorGrid}>
              <Controller
                control={form.control}
                name="color"
                render={({ field: { value, onChange } }) => (
                  <>
                    {colorOptions.map((color) => (
                      <Pressable
                        key={color}
                        onPress={() => onChange(color)}
                        style={[styles.colorPick, { backgroundColor: color, borderColor: value === color ? colors.textPrimary : 'transparent' }]}
                      />
                    ))}
                  </>
                )}
              />
            </View>
          </View>

          <Button label={editingCategoryId ? 'Save Changes' : 'Create Category'} onPress={form.handleSubmit(submit)} />
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  content: {
    gap: 12,
    padding: 16,
    paddingBottom: 34,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  title: {
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 15,
    fontWeight: '500',
  },
  listGroup: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  listRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 62,
  },
  rowPadding: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 62,
  },
  left: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  plusIconWrap: {
    alignItems: 'center',
    borderRadius: 12,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  addLabel: {
    fontSize: 17,
    fontWeight: '700',
  },
  categoryTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  meta: {
    fontSize: 13,
    fontWeight: '500',
  },
  actions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconButton: {
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  sheetContent: {
    gap: 12,
    paddingBottom: 16,
  },
  sheetGroup: {
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
    padding: 12,
  },
  sheetTitle: {
    fontSize: 28,
    fontWeight: '700',
  },
  input: {
    borderRadius: 14,
    borderWidth: 1,
    fontSize: 17,
    minHeight: 52,
    paddingHorizontal: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  iconRow: {
    gap: 8,
  },
  emojiSelector: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  emojiCopy: {
    flex: 1,
  },
  emojiValue: {
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 24,
  },
  emojiHint: {
    fontSize: 13,
    marginTop: 2,
  },
  iconPick: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    minWidth: 44,
    paddingHorizontal: 10,
    paddingVertical: 9,
  },
  emojiOption: {
    fontSize: 22,
    lineHeight: 26,
  },
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  colorPick: {
    borderRadius: 999,
    borderWidth: 2,
    height: 30,
    width: 30,
  },
});
