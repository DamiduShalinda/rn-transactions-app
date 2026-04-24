import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { Stack, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppPreferences } from '@/components/app-preferences-provider';
import { ThemedText } from '@/components/themed-text';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { defaultExpenseCategories } from '@/constants/budget';
import { scaleValue } from '@/constants/theme';
import { createCustomCategory, customCategoriesQuery, deleteCustomCategory } from '@/db';
import { useBudgetTheme } from '@/hooks/use-budget-theme';

export default function CategoriesScreen() {
  const router = useRouter();
  const { colors } = useBudgetTheme();
  const isIOS = Platform.OS === 'ios';
  const { textScale } = useAppPreferences();
  const { data: customCategories = [] } = useLiveQuery(customCategoriesQuery());
  const [newCategory, setNewCategory] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [isComposerVisible, setIsComposerVisible] = useState(false);

  async function runAction(action: () => Promise<void>, successMessage: string) {
    try {
      setIsBusy(true);
      setActionError(null);
      setMessage(null);
      await action();
      setMessage(successMessage);
      await Haptics.selectionAsync();
    } catch (actionFailure) {
      setActionError(actionFailure instanceof Error ? actionFailure.message : 'The action could not be completed.');
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        style={[styles.screen, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View style={styles.headerMain}>
            <Pressable onPress={() => router.back()} style={[styles.backButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {isIOS
                ? <IconSymbol name="arrow.left" size={16} color={colors.textPrimary} />
                : <MaterialIcons name="west" size={20} color={colors.textPrimary} />}
            </Pressable>
            <View style={styles.headerCopy}>
              <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Categories</ThemedText>
              <ThemedText style={[styles.subtitle, { color: colors.textSecondary }]}>
                Built-in categories stay locked. Custom ones can be added or removed here.
              </ThemedText>
            </View>
          </View>
          <Pressable
            onPress={() => setIsComposerVisible((value) => !value)}
            style={[styles.addToggle, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {isIOS
              ? <IconSymbol name={isComposerVisible ? 'xmark' : 'plus'} size={16} color={colors.textPrimary} />
              : <MaterialIcons name={isComposerVisible ? 'close' : 'add'} size={18} color={colors.textPrimary} />}
            <ThemedText style={[styles.addToggleText, { color: colors.textPrimary }]}>Add</ThemedText>
          </Pressable>
        </View>

        {isComposerVisible ? (
          <View style={[styles.composer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <TextInput
              value={newCategory}
              onChangeText={setNewCategory}
              placeholder="Category name"
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                {
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                  fontSize: scaleValue(16, textScale),
                },
              ]}
            />
            <View style={styles.composerActions}>
              <Pressable
                onPress={() => {
                  setNewCategory('');
                  setIsComposerVisible(false);
                }}
                disabled={isBusy}
                style={[styles.secondaryButton, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <ThemedText style={{ color: colors.textPrimary }}>Cancel</ThemedText>
              </Pressable>
              <Pressable
                onPress={() =>
                  runAction(async () => {
                    await createCustomCategory(newCategory);
                    setNewCategory('');
                    setIsComposerVisible(false);
                  }, 'Category saved.')
                }
                disabled={isBusy}
                style={[styles.primaryButton, { backgroundColor: colors.textPrimary }, isBusy && styles.disabled]}>
                <ThemedText style={styles.primaryButtonText}>Save</ThemedText>
              </Pressable>
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <ThemedText style={[styles.sectionLabel, { color: colors.textMuted }]}>Built-in</ThemedText>
          <View style={[styles.listGroup, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {defaultExpenseCategories.map((category, index) => (
              <CategoryRow
                key={category}
                category={category}
                colors={colors}
                editable={false}
                onDelete={undefined}
                withDivider={index < defaultExpenseCategories.length - 1}
              />
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <ThemedText style={[styles.sectionLabel, { color: colors.textMuted }]}>Custom</ThemedText>
          <View style={[styles.listGroup, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {customCategories.length === 0 ? (
              <View style={styles.emptyState}>
                <ThemedText style={[styles.emptyTitle, { color: colors.textPrimary }]}>No custom categories yet</ThemedText>
                <ThemedText style={[styles.emptyCopy, { color: colors.textSecondary }]}>
                  Add one when you need a category that does not fit the defaults.
                </ThemedText>
              </View>
            ) : (
              customCategories.map((item, index) => (
                <CategoryRow
                  key={item.id}
                  category={item.name}
                  colors={colors}
                  editable
                  onDelete={() =>
                    Alert.alert('Delete category', `Delete "${item.name}"? Matching items will move to Other.`, [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Delete',
                        style: 'destructive',
                        onPress: () => {
                          runAction(async () => {
                            await deleteCustomCategory(item.id);
                          }, 'Category deleted.');
                        },
                      },
                    ])
                  }
                  withDivider={index < customCategories.length - 1}
                />
              ))
            )}
          </View>
        </View>

        {message ? <ThemedText style={{ color: colors.success }}>{message}</ThemedText> : null}
        {actionError ? <ThemedText style={{ color: colors.danger }}>{actionError}</ThemedText> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function CategoryRow({
  category,
  colors,
  editable,
  onDelete,
  withDivider,
}: {
  category: string;
  colors: ReturnType<typeof useBudgetTheme>['colors'];
  editable: boolean;
  onDelete?: () => void;
  withDivider: boolean;
}) {
  const isIOS = Platform.OS === 'ios';

  return (
    <View style={[styles.categoryRow, withDivider && { borderBottomColor: colors.border, borderBottomWidth: 1 }]}>
      <View style={styles.categoryCopy}>
        <ThemedText style={[styles.categoryName, { color: colors.textPrimary }]}>{category}</ThemedText>
      </View>
      <View style={styles.categoryMeta}>
        <View style={[styles.badge, { backgroundColor: colors.background, borderColor: colors.border }]}>
          {isIOS
            ? <IconSymbol name={editable ? 'tag.fill' : 'lock.fill'} size={12} color={colors.textMuted} />
            : <MaterialIcons name={editable ? 'label-outline' : 'lock-outline'} size={14} color={colors.textMuted} />}
          <ThemedText style={[styles.badgeText, { color: colors.textSecondary }]}>{editable ? 'Custom' : 'Locked'}</ThemedText>
        </View>
        {editable && onDelete ? (
          <Pressable onPress={onDelete} style={styles.iconButton}>
            {isIOS
              ? <IconSymbol name="trash" size={16} color={colors.danger} />
              : <MaterialIcons name="delete-outline" size={18} color={colors.danger} />}
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  screen: { flex: 1 },
  content: {
    gap: 20,
    paddingHorizontal: Platform.OS === 'ios' ? 16 : 20,
    paddingTop: Platform.OS === 'ios' ? 10 : 18,
    paddingBottom: 40,
  },
  header: { gap: 14 },
  headerMain: { alignItems: 'flex-start', flexDirection: 'row', gap: 12 },
  backButton: {
    alignItems: 'center',
    borderRadius: Platform.OS === 'ios' ? 10 : 12,
    borderWidth: 1,
    height: Platform.OS === 'ios' ? 34 : 42,
    justifyContent: 'center',
    width: Platform.OS === 'ios' ? 34 : 42,
  },
  headerCopy: { flex: 1, gap: 4 },
  title: {
    fontSize: Platform.OS === 'ios' ? 34 : 30,
    fontWeight: Platform.OS === 'ios' ? '700' : '800',
    letterSpacing: Platform.OS === 'ios' ? -0.35 : -0.7,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    maxWidth: 320,
  },
  addToggle: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: Platform.OS === 'ios' ? 10 : 12,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    minHeight: 40,
    paddingHorizontal: 12,
  },
  addToggleText: { fontSize: 15, fontWeight: '600' },
  composer: {
    borderRadius: Platform.OS === 'ios' ? 14 : 18,
    borderWidth: 1,
    gap: 12,
    padding: 14,
  },
  input: {
    borderRadius: Platform.OS === 'ios' ? 10 : 12,
    borderWidth: 1,
    minHeight: 46,
    paddingHorizontal: 12,
  },
  composerActions: {
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'flex-end',
  },
  secondaryButton: {
    alignItems: 'center',
    borderRadius: Platform.OS === 'ios' ? 10 : 12,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: 14,
  },
  primaryButton: {
    alignItems: 'center',
    borderRadius: Platform.OS === 'ios' ? 10 : 12,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: 14,
  },
  primaryButtonText: { color: '#FFFFFF', fontWeight: '700' },
  disabled: { opacity: 0.45 },
  section: { gap: 10 },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  listGroup: {
    borderRadius: Platform.OS === 'ios' ? 14 : 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  categoryRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    minHeight: Platform.OS === 'ios' ? 52 : 58,
    paddingHorizontal: 14,
  },
  categoryCopy: { flex: 1 },
  categoryName: { fontSize: 16, fontWeight: '600' },
  categoryMeta: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  badge: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 6,
    minHeight: 28,
    paddingHorizontal: 10,
  },
  badgeText: { fontSize: 12, fontWeight: '600' },
  iconButton: {
    alignItems: 'center',
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  emptyState: { gap: 6, padding: 14 },
  emptyTitle: { fontSize: 16, fontWeight: '600' },
  emptyCopy: { fontSize: 14, lineHeight: 20, maxWidth: 280 },
});
