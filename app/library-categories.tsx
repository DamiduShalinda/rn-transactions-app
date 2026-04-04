import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { Stack, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { defaultExpenseCategories } from '@/constants/budget';
import { Fonts } from '@/constants/theme';
import { createCustomCategory, customCategoriesQuery, db, deleteCustomCategory } from '@/db';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import migrations from '@/drizzle/migrations';

export default function LibraryCategoriesScreen() {
  const router = useRouter();
  const { colors, isDark } = useBudgetTheme();
  const { success, error } = useMigrations(db, migrations);
  const { data: customCategories = [] } = useLiveQuery(customCategoriesQuery());
  const [newCategory, setNewCategory] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const allCategories = useMemo(
    () => [...defaultExpenseCategories, ...customCategories.map((item) => item.name)],
    [customCategories],
  );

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
      <ScrollView style={[styles.screen, { backgroundColor: colors.background }]} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={[styles.backButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <MaterialIcons name="west" size={18} color={colors.textPrimary} />
          </Pressable>
          <View style={styles.headerCopy}>
            <ThemedText style={[styles.eyebrow, { color: colors.accentStrong }]}>Library</ThemedText>
            <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Categories</ThemedText>
          </View>
        </View>

        <View style={[styles.featureCard, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
          <ThemedText style={[styles.cardEyebrow, { color: colors.textMuted }]}>Vocabulary</ThemedText>
          <ThemedText style={[styles.featureTitle, { color: colors.textPrimary }]}>
            Keep the category list tight so the ledger stays readable.
          </ThemedText>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              shadowColor: colors.shadow,
              shadowOpacity: isDark ? 0.18 : 0.08,
            },
          ]}>
          <View style={styles.addRow}>
            <TextInput
              value={newCategory}
              onChangeText={setNewCategory}
              placeholder="Add a custom category"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { backgroundColor: colors.surfaceRaised, borderColor: colors.border, color: colors.textPrimary }]}
            />
            <Pressable
              onPress={() =>
                runAction(async () => {
                  await createCustomCategory(newCategory);
                  setNewCategory('');
                }, 'Category saved.')
              }
              disabled={!success || isBusy}
              style={[styles.iconButton, { backgroundColor: colors.accent }, (!success || isBusy) && styles.disabled]}>
              <MaterialIcons name="add" size={18} color="#FFFFFF" />
            </Pressable>
          </View>

          <View style={styles.categoryStack}>
            {allCategories.map((category) => {
              const custom = customCategories.find((item) => item.name === category);

              return (
                <View
                  key={category}
                  style={[styles.categoryRow, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
                  <View style={[styles.categoryBar, { backgroundColor: custom ? colors.accent : colors.textMuted }]} />
                  <View style={styles.categoryCopy}>
                    <ThemedText style={[styles.categoryName, { color: colors.textPrimary }]}>{category}</ThemedText>
                    <ThemedText style={[styles.categoryMeta, { color: colors.textMuted }]}>{custom ? 'Custom' : 'Built in'}</ThemedText>
                  </View>
                  {custom ? (
                    <Pressable
                      onPress={() =>
                        Alert.alert('Delete category', `Delete "${category}" and move matching expenses to Other?`, [
                          { text: 'Cancel', style: 'cancel' },
                          {
                            text: 'Delete',
                            style: 'destructive',
                            onPress: () => {
                              runAction(async () => {
                                await deleteCustomCategory(custom.id);
                              }, 'Category deleted.');
                            },
                          },
                        ])
                      }>
                      <ThemedText style={{ color: colors.danger, fontWeight: '600' }}>Delete</ThemedText>
                    </Pressable>
                  ) : (
                    <ThemedText style={{ color: colors.textMuted }}>Default</ThemedText>
                  )}
                </View>
              );
            })}
          </View>
        </View>

        {message ? <ThemedText style={{ color: colors.success }}>{message}</ThemedText> : null}
        {actionError ? <ThemedText style={{ color: colors.danger }}>{actionError}</ThemedText> : null}
        {error ? <ThemedText style={{ color: colors.danger }}>Migration error: {error.message}</ThemedText> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  screen: { flex: 1 },
  content: { gap: 16, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 40 },
  header: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  backButton: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  headerCopy: { gap: 2 },
  eyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  title: {
    fontFamily: Fonts.serif,
    fontSize: 34,
    lineHeight: 38,
  },
  cardEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  featureCard: {
    borderRadius: 26,
    borderWidth: 1,
    gap: 8,
    padding: 18,
  },
  featureTitle: {
    fontFamily: Fonts.serif,
    fontSize: 26,
    lineHeight: 31,
  },
  card: {
    borderRadius: 26,
    borderWidth: 1,
    gap: 14,
    padding: 18,
  },
  addRow: { flexDirection: 'row', gap: 10 },
  input: {
    borderRadius: 18,
    borderWidth: 1,
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 14,
  },
  iconButton: {
    alignItems: 'center',
    borderRadius: 18,
    height: 48,
    justifyContent: 'center',
    width: 48,
  },
  disabled: { opacity: 0.45 },
  categoryStack: { gap: 8 },
  categoryRow: {
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'space-between',
    minHeight: 56,
    paddingHorizontal: 14,
  },
  categoryBar: {
    alignSelf: 'stretch',
    borderRadius: 999,
    width: 4,
  },
  categoryCopy: { flex: 1, gap: 2 },
  categoryName: {
    fontSize: 17,
    fontWeight: '700',
  },
  categoryMeta: {
    fontSize: 12,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
});
