import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppPreferences } from '@/components/app-preferences-provider';
import { ThemedText } from '@/components/themed-text';
import { themeModeLabels } from '@/constants/theme';
import { customCategoriesQuery, monthlyBudgetQuery, peopleQuery } from '@/db';
import type { ThemeMode } from '@/db/schema';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { useCurrencyFormatter } from '@/hooks/use-currency-formatter';

const themeOptions: ThemeMode[] = ['system', 'light', 'dark'];

export default function SettingsScreen() {
  const router = useRouter();
  const { colors } = useBudgetTheme();
  const { formatMoney, currencyCode } = useCurrencyFormatter();
  const { data: budgetRows = [] } = useLiveQuery(monthlyBudgetQuery());
  const { data: customCategories = [] } = useLiveQuery(customCategoriesQuery());
  const { data: people = [] } = useLiveQuery(peopleQuery());
  const { themeMode, textScale, setThemeMode } = useAppPreferences();

  const monthlyBudget = budgetRows[0]?.monthlyBudgetCents ?? null;
  const categoryCount = customCategories.length + 6;
  const coupleSummary = people.length >= 2 ? `${people[0]?.name ?? 'Me'} and ${people[1]?.name ?? 'Partner'}` : 'Set up couple mode';

  async function handleThemeChange(value: ThemeMode) {
    await setThemeMode(value);
    await Haptics.selectionAsync();
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView
        style={[styles.screen, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Settings</ThemedText>
          <ThemedText style={[styles.subtitle, { color: colors.textSecondary }]}>
            Adjust the app, manage your data, and keep backup controls close.
          </ThemedText>
        </View>

        <Section title="Appearance" tint={colors.accentStrong}>
          <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.groupBlock}>
              <View style={styles.rowHeader}>
                <MaterialIcons name="dark-mode" size={18} color={colors.textMuted} />
                <ThemedText style={[styles.rowTitle, { color: colors.textPrimary }]}>Theme</ThemedText>
              </View>
              <View style={styles.segmentedRow}>
                {themeOptions.map((option) => {
                  const isSelected = themeMode === option;

                  return (
                    <Pressable
                      key={option}
                      onPress={() => handleThemeChange(option)}
                      style={[
                        styles.segmentButton,
                        { backgroundColor: colors.background, borderColor: colors.border },
                        isSelected && { backgroundColor: colors.surfaceRaised, borderColor: colors.textPrimary },
                      ]}>
                      <ThemedText style={[styles.segmentText, { color: colors.textSecondary }, isSelected && { color: colors.textPrimary }]}>
                        {themeModeLabels[option]}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <PreferenceRow
              label="Text size"
              value={textScale}
              icon="text-fields"
              colors={colors}
              withDivider
              onPress={() => router.push('/settings-text-size')}
            />
          </View>
        </Section>

        <Section title="Preferences" tint={colors.textMuted}>
          <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <PreferenceRow
              label="People"
              value={coupleSummary}
              icon="people-outline"
              colors={colors}
              withDivider
              onPress={() => router.push('/settings-people' as never)}
            />
            <PreferenceRow
              label="Currency"
              value={currencyCode}
              icon="currency-exchange"
              colors={colors}
              withDivider
              onPress={() => router.push('/settings-currency')}
            />
            <PreferenceRow
              label="Monthly budget"
              value={monthlyBudget === null ? 'Not set' : formatMoney(monthlyBudget)}
              icon="savings"
              colors={colors}
            />
          </View>
        </Section>

        <Section title="Library" tint={colors.textMuted}>
          <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <PreferenceRow
              label="Categories"
              value={`${categoryCount} total`}
              icon="category"
              colors={colors}
              withDivider
              onPress={() => router.push('/library-categories')}
            />
            <PreferenceRow
              label="Backups"
              value="Export, import, and reset"
              icon="backup"
              colors={colors}
              onPress={() => router.push('/library-backups')}
            />
          </View>
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({
  children,
  title,
  tint,
}: {
  children: ReactNode;
  title: string;
  tint: string;
}) {
  return (
    <View style={styles.section}>
      <ThemedText style={[styles.sectionTitle, { color: tint }]}>{title}</ThemedText>
      {children}
    </View>
  );
}

function PreferenceRow({
  colors,
  icon,
  label,
  onPress,
  value,
  withDivider = false,
}: {
  colors: ReturnType<typeof useBudgetTheme>['colors'];
  icon: ComponentProps<typeof MaterialIcons>['name'];
  label: string;
  onPress?: () => void;
  value: string;
  withDivider?: boolean;
}) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={[styles.row, withDivider && { borderBottomColor: colors.border, borderBottomWidth: 1 }]}>
      <View style={styles.rowLeft}>
        <MaterialIcons name={icon} size={18} color={colors.textMuted} />
        <ThemedText style={[styles.rowTitle, { color: colors.textPrimary }]}>{label}</ThemedText>
      </View>
      <View style={styles.rowRight}>
        <ThemedText numberOfLines={1} style={[styles.rowValue, { color: colors.textSecondary }]}>
          {value}
        </ThemedText>
        {onPress ? <MaterialIcons name="chevron-right" size={18} color={colors.textMuted} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  screen: { flex: 1 },
  content: { gap: 24, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 40 },
  header: { gap: 8 },
  title: {
    fontSize: 31,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    maxWidth: 320,
  },
  section: { gap: 10 },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  group: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  groupBlock: {
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  rowHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    minHeight: 58,
    paddingHorizontal: 14,
  },
  rowLeft: {
    alignItems: 'center',
    flexDirection: 'row',
    flex: 1,
    gap: 10,
  },
  rowRight: {
    alignItems: 'center',
    flexDirection: 'row',
    flexShrink: 1,
    gap: 6,
    marginLeft: 12,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  rowValue: {
    fontSize: 15,
    textAlign: 'right',
  },
  segmentedRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentButton: {
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: 40,
    paddingHorizontal: 10,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
