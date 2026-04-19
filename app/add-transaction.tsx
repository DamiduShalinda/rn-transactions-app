import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { TransactionForm } from '@/components/transaction-form';
import { defaultExpenseCategories } from '@/constants/budget';
import { createTransactionV2, customCategoriesQuery, peopleQuery } from '@/db';
import { useBudgetTheme } from '@/hooks/use-budget-theme';

export default function AddTransactionScreen() {
  const { colors } = useBudgetTheme();
  const { data: customCategories = [] } = useLiveQuery(customCategoriesQuery());
  const { data: people = [] } = useLiveQuery(peopleQuery());

  const categories = useMemo(
    () => [...defaultExpenseCategories, ...customCategories.map((item) => item.name)],
    [customCategories],
  );

  async function handleSubmit(input: Parameters<typeof createTransactionV2>[0]) {
    await createTransactionV2(input);
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.keyboardArea}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 6 : 0}>
        <View style={[styles.screen, { backgroundColor: colors.background }]}>
          <View style={styles.header}>
            <Pressable
              onPress={() => router.back()}
              style={[styles.backButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <MaterialIcons name="arrow-back" size={20} color={colors.textPrimary} />
            </Pressable>

            <View style={styles.headerCopy}>
              <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Add transaction</ThemedText>
            </View>
          </View>
          <TransactionForm categories={categories} people={people} onCancel={() => router.back()} onSubmit={handleSubmit} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  keyboardArea: { flex: 1 },
  screen: {
    flex: 1,
    gap: 10,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
  backButton: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  headerCopy: {
    flex: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
});
