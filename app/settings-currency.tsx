import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Haptics from 'expo-haptics';
import { Stack, useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppPreferences } from '@/components/app-preferences-provider';
import { ThemedText } from '@/components/themed-text';
import { currencyLabels } from '@/constants/theme';
import type { CurrencyCode } from '@/db/schema';
import { useBudgetTheme } from '@/hooks/use-budget-theme';
import { useCurrencyFormatter } from '@/hooks/use-currency-formatter';

const currencyOptions: CurrencyCode[] = ['LKR', 'USD', 'EUR', 'GBP', 'INR'];

export default function SettingsCurrencyScreen() {
  const router = useRouter();
  const { colors } = useBudgetTheme();
  const { currencyCode, setCurrencyCode } = useAppPreferences();
  const { formatMoney } = useCurrencyFormatter();

  async function handleCurrencyChange(value: CurrencyCode) {
    await setCurrencyCode(value);
    await Haptics.selectionAsync();
  }

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        style={[styles.screen, { backgroundColor: colors.background }]}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={[styles.backButton, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <MaterialIcons name="west" size={20} color={colors.textPrimary} />
          </Pressable>
          <View style={styles.headerCopy}>
            <ThemedText style={[styles.title, { color: colors.textPrimary }]}>Currency</ThemedText>
            <ThemedText style={[styles.subtitle, { color: colors.textSecondary }]}>
              Pick the default money format used in totals, history, and reports.
            </ThemedText>
          </View>
        </View>

        <View style={[styles.optionGroup, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {currencyOptions.map((option, index) => {
            const isSelected = currencyCode === option;

            return (
              <Pressable
                key={option}
                onPress={() => handleCurrencyChange(option)}
                style={[styles.optionRow, index < currencyOptions.length - 1 && { borderBottomColor: colors.border, borderBottomWidth: 1 }]}>
                <View style={styles.optionCopy}>
                  <ThemedText style={[styles.optionTitle, { color: colors.textPrimary }]}>{currencyLabels[option]}</ThemedText>
                  <ThemedText style={[styles.optionMeta, { color: colors.textSecondary }]}>
                    {new Intl.DisplayNames(['en'], { type: 'currency' }).of(option)}
                  </ThemedText>
                </View>
                <View style={styles.optionRight}>
                  <ThemedText style={[styles.optionExample, { color: colors.textSecondary }]}>{formatMoney(125000)}</ThemedText>
                  <MaterialIcons
                    name={isSelected ? 'radio-button-checked' : 'radio-button-unchecked'}
                    size={20}
                    color={isSelected ? colors.textPrimary : colors.textMuted}
                  />
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  screen: { flex: 1 },
  content: { gap: 20, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 40 },
  header: { alignItems: 'flex-start', flexDirection: 'row', gap: 12 },
  backButton: { alignItems: 'center', borderRadius: 12, borderWidth: 1, height: 42, justifyContent: 'center', width: 42 },
  headerCopy: { flex: 1, gap: 4 },
  title: { fontSize: 30, fontWeight: '800', letterSpacing: -0.7 },
  subtitle: { fontSize: 15, lineHeight: 22, maxWidth: 330 },
  optionGroup: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
  },
  optionRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    minHeight: 72,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  optionCopy: { flex: 1, gap: 3 },
  optionTitle: { fontSize: 16, fontWeight: '600' },
  optionMeta: { fontSize: 14 },
  optionRight: { alignItems: 'flex-end', gap: 6, marginLeft: 12 },
  optionExample: { fontSize: 14 },
});
