import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { defaultExpenseCategories } from '@/constants/budget';
import { Fonts } from '@/constants/theme';
import { customCategoriesQuery, db, monthlyBudgetQuery, setMonthlyBudget } from '@/db';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import migrations from '@/drizzle/migrations';
import { formatCurrency } from '@/lib/budget';

export default function LibraryScreen() {
  const router = useRouter();
  const { colors, isDark } = useBudgetTheme();
  const { success, error } = useMigrations(db, migrations);
  const { data: customCategories = [] } = useLiveQuery(customCategoriesQuery());
  const { data: budgetRows = [] } = useLiveQuery(monthlyBudgetQuery());
  const [message, setMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  const monthlyBudget = budgetRows[0]?.monthlyBudgetCents ?? null;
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
      <ScrollView
        style={[styles.screen, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <ThemedText style={[styles.eyebrow, { color: colors.accentStrong }]}>Library</ThemedText>
          <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Library</ThemedText>
        </View>

        <View style={styles.introCluster}>
          <View
            style={[
              styles.featureCard,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.border,
              },
            ]}>
            <ThemedText style={[styles.cardEyebrow, { color: colors.textMuted }]}>System</ThemedText>
            <ThemedText style={[styles.featureTitle, { color: colors.textPrimary }]}>
              Keep budgets here. Move deeper for categories and backups.
            </ThemedText>
          </View>

          <View
            style={[
              styles.miniFeatureCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                shadowColor: colors.shadow,
                shadowOpacity: isDark ? 0.18 : 0.08,
              },
            ]}>
            <ThemedText style={[styles.cardEyebrow, { color: colors.textMuted }]}>Categories</ThemedText>
            <ThemedText style={[styles.miniFeatureValue, { color: colors.textPrimary }]}>{allCategories.length}</ThemedText>
          </View>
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
          <View style={[styles.cardAccent, { backgroundColor: colors.accentStrong }]} />
          <View style={styles.cardIntro}>
            <ThemedText style={[styles.sectionTitle, { color: colors.textPrimary }]}>Monthly target</ThemedText>
            <ThemedText style={[styles.sectionText, { color: colors.textSecondary }]}>
              {monthlyBudget === null
                ? 'No target saved yet. Add one so Today can frame the month against it.'
                : `Current monthly target: ${formatCurrency(monthlyBudget)}.`}
            </ThemedText>
          </View>

          <Pressable
            onPress={() =>
              runAction(
                async () => {
                  await setMonthlyBudget(monthlyBudget ?? 150000);
                },
                monthlyBudget === null ? 'Starter target saved.' : 'Target confirmed.',
              )
            }
            disabled={!success || isBusy}
            style={[
              styles.secondaryButton,
              { backgroundColor: colors.surfaceRaised, borderColor: colors.border },
              (!success || isBusy) && styles.disabled,
            ]}>
            <MaterialIcons name="savings" size={16} color={colors.textPrimary} />
            <ThemedText style={[styles.secondaryButtonText, { color: colors.textPrimary }]}>
              {monthlyBudget === null ? 'Set starter target' : 'Keep current target'}
            </ThemedText>
          </Pressable>
        </View>

        <Pressable
          onPress={() => router.push('/library-categories')}
          style={[
            styles.menuCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              shadowColor: colors.shadow,
              shadowOpacity: isDark ? 0.18 : 0.08,
            },
          ]}>
          <View style={[styles.menuAccent, { backgroundColor: colors.accent }]} />
          <View style={styles.menuCopy}>
            <ThemedText style={[styles.cardEyebrow, { color: colors.textMuted }]}>Categories</ThemedText>
            <ThemedText style={[styles.menuTitle, { color: colors.textPrimary }]}>Open category manager</ThemedText>
            <ThemedText style={[styles.sectionText, { color: colors.textSecondary }]}>
              Edit the list in its own page so the system stays compact and easier to scan.
            </ThemedText>
          </View>
          <View style={styles.menuMeta}>
            <ThemedText style={[styles.menuCount, { color: colors.textPrimary }]}>{allCategories.length}</ThemedText>
            <MaterialIcons name="north-east" size={18} color={colors.accentStrong} />
          </View>
        </Pressable>

        <Pressable
          onPress={() => router.push('/library-backups')}
          style={[
            styles.menuCard,
            {
              backgroundColor: colors.surfaceRaised,
              borderColor: colors.border,
            },
          ]}>
          <View style={[styles.menuAccent, { backgroundColor: colors.warning }]} />
          <View style={styles.menuCopy}>
            <ThemedText style={[styles.cardEyebrow, { color: colors.textMuted }]}>Backups</ThemedText>
            <ThemedText style={[styles.menuTitle, { color: colors.textPrimary }]}>Open backup tools</ThemedText>
            <ThemedText style={[styles.sectionText, { color: colors.textSecondary }]}>
              Export the ledger, import a saved file, or prepare a clean template from a dedicated page.
            </ThemedText>
          </View>
          <View style={styles.menuMeta}>
            <ThemedText style={[styles.menuCount, { color: colors.textPrimary }]}>
              {success ? 'Ready' : 'Wait'}
            </ThemedText>
            <MaterialIcons name="north-east" size={18} color={colors.accentStrong} />
          </View>
        </Pressable>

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
  content: { gap: 16, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 120 },
  header: { gap: 4 },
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
  introCluster: {
    flexDirection: 'row',
    gap: 10,
  },
  featureCard: {
    borderRadius: 26,
    borderWidth: 1,
    gap: 8,
    flex: 1,
    padding: 18,
  },
  miniFeatureCard: {
    borderRadius: 22,
    borderWidth: 1,
    gap: 4,
    justifyContent: 'center',
    padding: 14,
    width: 118,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
  },
  cardEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  featureTitle: {
    fontFamily: Fonts.serif,
    fontSize: 26,
    lineHeight: 31,
  },
  miniFeatureValue: {
    fontFamily: Fonts.serif,
    fontSize: 34,
    lineHeight: 38,
  },
  card: {
    borderRadius: 26,
    borderWidth: 1,
    gap: 14,
    padding: 18,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
    overflow: 'hidden',
  },
  cardAccent: {
    borderBottomLeftRadius: 16,
    height: 22,
    position: 'absolute',
    right: 0,
    top: 0,
    width: 56,
  },
  cardIntro: { gap: 6 },
  sectionTitle: {
    fontFamily: Fonts.serif,
    fontSize: 28,
    lineHeight: 32,
  },
  sectionText: {
    fontSize: 14,
    lineHeight: 22,
  },
  secondaryButton: {
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minHeight: 48,
    paddingHorizontal: 14,
  },
  secondaryButtonText: { fontWeight: '600' },
  menuCard: {
    borderRadius: 24,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 18,
  },
  menuAccent: {
    alignSelf: 'stretch',
    borderRadius: 999,
    width: 4,
  },
  menuCopy: {
    flex: 1,
    gap: 4,
  },
  menuTitle: {
    fontFamily: Fonts.serif,
    fontSize: 24,
    lineHeight: 28,
  },
  menuMeta: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  menuCount: {
    fontFamily: Fonts.serif,
    fontSize: 20,
    lineHeight: 24,
  },
  disabled: { opacity: 0.45 },
});
